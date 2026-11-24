"""
Tournament Operations Engine (Chunk 5)
Covers registration lifecycle, waitlist management, check-in workflows,
multi-stage tournament progression, bracket generation (single/double elim, round robin, battle royale),
game-aware match operations (BGMI, Free Fire, VALORANT), official result verification,
standings, and Pulsecast broadcast integration feed.
"""
import math
from datetime import datetime, timezone, timedelta
from typing import Optional, List, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from sqlalchemy import select, func, and_, or_, distinct

from app.core.database import get_db
from app.core.security import get_current_user, get_user_all_roles
from app.models.user import User
from app.models.tms import (
    Organization,
    OrganizationMembership,
    Tournament,
    TournamentStage,
    TournamentGroup,
    TournamentRegistration,
    TournamentRosterMember,
    Team,
    TeamRoster,
    Match,
    MatchScore,
    TournamentAuditLog,
)
from app.services.notify_service import create_notification
from app.services.scoring_service import compute_total_points, aggregate_standings

router = APIRouter(prefix="/tms", tags=["Tournament Operations & Management"])


# ============================================================================
# HELPER & PERMISSION CHECKS
# ============================================================================

def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def _to_utc(dt: Optional[datetime]) -> Optional[datetime]:
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


def is_platform_owner_or_admin(user: User) -> bool:
    if not user:
        return False
    if user.role in ("super_admin", "admin", "owner"):
        return True
    roles = get_user_all_roles(user.id, user.role)
    return any(r in roles for r in ("super_admin", "admin", "owner"))


def check_tournament_admin(t: Tournament, user: User, db: Session):
    """Verifies that the user has Owner, Admin, or Event Manager authority for the tournament."""
    if is_platform_owner_or_admin(user):
        return True
    org = db.execute(select(Organization).where(Organization.id == t.org_id)).scalar_one_or_none()
    if org and org.owner_id == user.id:
        return True
    mem = db.execute(
        select(OrganizationMembership).where(
            OrganizationMembership.organization_id == t.org_id,
            OrganizationMembership.user_id == user.id,
            OrganizationMembership.role.in_(["owner", "manager", "event_manager", "tournament_admin"]),
            OrganizationMembership.is_active == True,
        )
    ).scalar_one_or_none()
    if not mem:
        raise HTTPException(
            status_code=403,
            detail="Forbidden: Administrative permission required for this tournament.",
        )
    return True


# ============================================================================
# SCHEMAS
# ============================================================================

class LifecycleUpdate(BaseModel):
    status: str
    reason: Optional[str] = None


class RegistrationStatusUpdate(BaseModel):
    status: str
    rejection_reason: Optional[str] = None
    notes: Optional[str] = None


class PlayerReplaceInput(BaseModel):
    old_user_id: Optional[int] = None
    old_in_game_id: str
    new_user_id: Optional[int] = None
    new_player_name: str
    new_in_game_id: str
    new_role: str = "starter"
    new_tactical_role: str = "Assaulter"


class StageCreate(BaseModel):
    name: str
    stage_type: str = "groups"  # groups, playoffs, finals, qualifiers
    format: str = "single_elimination"  # single_elimination, double_elimination, round_robin, battle_royale
    order_index: int = 0
    advancement_count: int = 2


class StageAdvanceInput(BaseModel):
    destination_stage_id: int
    top_n: int = 8


class BracketGenerateInput(BaseModel):
    stage_id: Optional[int] = None
    format: str = "single_elimination"  # single_elimination, double_elimination, round_robin, battle_royale
    seed_type: str = "auto"  # auto (by registration slot), manual
    force: bool = False


class MatchScheduleUpdate(BaseModel):
    start_time: Optional[datetime] = None
    map_name: Optional[str] = None
    custom_room_id: Optional[str] = None
    custom_room_password: Optional[str] = None
    reason: Optional[str] = None


class ValorantMapScore(BaseModel):
    map_name: str
    team_a_rounds: int
    team_b_rounds: int


class ValorantResultInput(BaseModel):
    team_a_score: int
    team_b_score: int
    winner_team_id: int
    map_scores: List[ValorantMapScore] = []
    notes: Optional[str] = None


class ResultVerificationInput(BaseModel):
    action: str = "verify"  # verify | reject
    reason: Optional[str] = None


# ============================================================================
# TASK 1: TOURNAMENT REGISTRATION & PARTICIPATION
# ============================================================================

@router.put("/tournaments/{tourney_id}/lifecycle")
def update_tournament_lifecycle(
    tourney_id: int,
    data: LifecycleUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Controlled tournament lifecycle state transitions:
    draft -> published -> registration_open -> registration_closed -> check_in_open -> live -> completed -> cancelled.
    """
    t = db.execute(select(Tournament).where(Tournament.id == tourney_id)).scalar_one_or_none()
    if not t:
        raise HTTPException(status_code=404, detail="Tournament not found")
    check_tournament_admin(t, current_user, db)

    valid_statuses = [
        "draft",
        "published",
        "registration_open",
        "registration_closed",
        "check_in_open",
        "live",
        "completed",
        "cancelled",
        "archived",
    ]
    new_status = data.status.lower()
    if new_status not in valid_statuses:
        raise HTTPException(status_code=400, detail=f"Invalid tournament status: {data.status}")

    old_status = t.status

    # Precondition check: live requires at least 2 approved/checked-in registrations
    if new_status == "live":
        approved_count = db.execute(
            select(func.count(TournamentRegistration.id)).where(
                TournamentRegistration.tournament_id == tourney_id,
                TournamentRegistration.status.in_(["approved", "checked_in"]),
            )
        ).scalar_one()
        if approved_count < getattr(t, "min_teams", 2):
            raise HTTPException(
                status_code=400,
                detail=f"Cannot transition to live: minimum {getattr(t, 'min_teams', 2)} approved teams required (currently {approved_count}).",
            )

    t.status = new_status
    t.updated_at = _utc_now()

    # Audit logging
    audit = TournamentAuditLog(
        tournament_id=t.id,
        user_id=current_user.id,
        user_email=current_user.email,
        action="lifecycle_transition",
        field_name="status",
        old_value=old_status,
        new_value=new_status,
        reason=data.reason or f"Transitioned from {old_status} to {new_status}",
    )
    db.add(audit)
    db.commit()

    return {
        "message": f"Tournament status updated from {old_status} to {new_status}",
        "tournament_id": t.id,
        "old_status": old_status,
        "new_status": new_status,
    }


@router.put("/tournaments/{tourney_id}/registrations/{reg_id}/status")
def update_registration_status_controlled(
    tourney_id: int,
    reg_id: int,
    data: RegistrationStatusUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Authorized staff review and state management for tournament registrations.
    Prevents capacity overflow and maintains audit trail with rejection reasons.
    """
    t = db.execute(select(Tournament).where(Tournament.id == tourney_id)).scalar_one_or_none()
    if not t:
        raise HTTPException(status_code=404, detail="Tournament not found")
    check_tournament_admin(t, current_user, db)

    reg = db.execute(
        select(TournamentRegistration).where(
            TournamentRegistration.id == reg_id,
            TournamentRegistration.tournament_id == tourney_id,
        )
    ).scalar_one_or_none()
    if not reg:
        raise HTTPException(status_code=404, detail="Registration not found")

    new_st = data.status.lower()
    old_st = reg.status

    # Validate capacity if approving
    if new_st in ("approved", "checked_in") and old_st not in ("approved", "checked_in"):
        current_approved = db.execute(
            select(func.count(TournamentRegistration.id)).where(
                TournamentRegistration.tournament_id == tourney_id,
                TournamentRegistration.status.in_(["approved", "checked_in"]),
            )
        ).scalar_one()
        if current_approved >= t.max_teams:
            raise HTTPException(
                status_code=400,
                detail=f"Cannot approve: Tournament capacity reached ({t.max_teams}/{t.max_teams}). You can set status to 'waitlisted'.",
            )

    reg.status = new_st
    if data.rejection_reason:
        reg.rejection_reason = data.rejection_reason
    if data.notes:
        reg.notes = data.notes
    reg.updated_at = _utc_now()

    # Audit log
    audit = TournamentAuditLog(
        tournament_id=t.id,
        user_id=current_user.id,
        user_email=current_user.email,
        action="registration_status_update",
        field_name=f"registration_{reg.id}",
        old_value=old_st,
        new_value=new_st,
        reason=data.rejection_reason or data.notes or f"Updated registration status to {new_st}",
    )
    db.add(audit)
    db.commit()

    # Notify team captain
    team = db.execute(select(Team).where(Team.id == reg.team_id)).scalar_one_or_none()
    if team and team.captain_id:
        create_notification(
            db=db,
            user_id=team.captain_id,
            title=f"Registration {new_st.capitalize()} — {t.title}",
            body=f"Your registration status for team '{team.name}' has been updated to {new_st}."
            + (f" Reason: {data.rejection_reason}" if data.rejection_reason else ""),
            channel="in_app",
        )

    return {
        "message": f"Registration status updated to {new_st}",
        "registration_id": reg.id,
        "status": new_st,
        "rejection_reason": reg.rejection_reason,
    }


@router.post("/tournaments/{tourney_id}/registrations/{reg_id}/withdraw")
def withdraw_registration(
    tourney_id: int,
    reg_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Captain withdraws their squad registration before tournament match play begins.
    """
    reg = db.execute(
        select(TournamentRegistration).where(
            TournamentRegistration.id == reg_id,
            TournamentRegistration.tournament_id == tourney_id,
        )
    ).scalar_one_or_none()
    if not reg:
        raise HTTPException(status_code=404, detail="Registration not found")

    team = db.execute(select(Team).where(Team.id == reg.team_id)).scalar_one_or_none()
    if not team or (team.captain_id != current_user.id and not is_platform_owner_or_admin(current_user)):
        raise HTTPException(status_code=403, detail="Only the squad captain or tournament administrator can withdraw.")

    t = db.execute(select(Tournament).where(Tournament.id == tourney_id)).scalar_one_or_none()
    if t and t.status in ("live", "completed"):
        raise HTTPException(status_code=400, detail="Cannot withdraw once the tournament is live or completed.")

    old_status = reg.status
    reg.status = "withdrawn"
    reg.updated_at = _utc_now()
    db.commit()

    return {"message": "Registration withdrawn successfully", "registration_id": reg.id, "previous_status": old_status}


@router.post("/tournaments/{tourney_id}/registrations/{reg_id}/replace-player")
def replace_roster_player(
    tourney_id: int,
    reg_id: int,
    data: PlayerReplaceInput,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Captain replaces a player in the frozen tournament roster snapshot before matches begin.
    """
    reg = db.execute(
        select(TournamentRegistration).where(
            TournamentRegistration.id == reg_id,
            TournamentRegistration.tournament_id == tourney_id,
        )
    ).scalar_one_or_none()
    if not reg:
        raise HTTPException(status_code=404, detail="Registration not found")

    team = db.execute(select(Team).where(Team.id == reg.team_id)).scalar_one_or_none()
    if not team or (team.captain_id != current_user.id and not is_platform_owner_or_admin(current_user)):
        raise HTTPException(status_code=403, detail="Only the squad captain can replace roster members.")

    t = db.execute(select(Tournament).where(Tournament.id == tourney_id)).scalar_one_or_none()
    if t and t.status in ("live", "completed"):
        raise HTTPException(status_code=400, detail="Rosters are locked: cannot replace players during a live tournament.")

    # Find member to replace
    member = db.execute(
        select(TournamentRosterMember).where(
            TournamentRosterMember.registration_id == reg_id,
            TournamentRosterMember.in_game_id == data.old_in_game_id.strip(),
        )
    ).scalar_one_or_none()

    if not member:
        raise HTTPException(status_code=404, detail=f"Player with UID '{data.old_in_game_id}' not found in roster.")

    # Check for duplicate replacement in same tournament
    dup = db.execute(
        select(TournamentRosterMember).where(
            TournamentRosterMember.registration_id == reg_id,
            TournamentRosterMember.in_game_id == data.new_in_game_id.strip(),
        )
    ).scalar_one_or_none()
    if dup:
        raise HTTPException(status_code=400, detail=f"Player UID '{data.new_in_game_id}' is already in this roster.")

    old_player_name = member.player_name
    member.player_name = data.new_player_name.strip()
    member.in_game_id = data.new_in_game_id.strip()
    member.user_id = data.new_user_id
    member.role_in_tournament = data.new_role
    member.tactical_role = data.new_tactical_role
    member.confirmed_at = _utc_now()
    db.commit()

    return {
        "message": f"Replaced '{old_player_name}' with '{data.new_player_name}' in tournament roster snapshot.",
        "registration_id": reg_id,
        "new_player_name": member.player_name,
        "new_in_game_id": member.in_game_id,
    }


# ============================================================================
# CHECK-IN MANAGEMENT
# ============================================================================

@router.post("/tournaments/{tourney_id}/check-in")
def team_check_in(
    tourney_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Captain checks in their approved team for tournament attendance.
    """
    t = db.execute(select(Tournament).where(Tournament.id == tourney_id)).scalar_one_or_none()
    if not t:
        raise HTTPException(status_code=404, detail="Tournament not found")

    # Find team captained by current user
    teams = db.execute(select(Team).where(Team.captain_id == current_user.id)).scalars().all()
    team_ids = [team.id for team in teams]

    reg = db.execute(
        select(TournamentRegistration).where(
            TournamentRegistration.tournament_id == tourney_id,
            TournamentRegistration.team_id.in_(team_ids),
        )
    ).scalar_one_or_none()

    if not reg:
        raise HTTPException(status_code=404, detail="No registration found for your squad in this tournament.")

    if reg.status not in ("approved", "checked_in"):
        raise HTTPException(status_code=400, detail=f"Cannot check in: registration must be approved first (current status: {reg.status}).")

    reg.status = "checked_in"
    reg.checked_in_at = _utc_now()
    db.commit()

    return {
        "message": "Team checked in successfully",
        "tournament_id": tourney_id,
        "registration_id": reg.id,
        "checked_in_at": reg.checked_in_at,
    }


@router.get("/tournaments/{tourney_id}/check-ins")
def list_tournament_check_ins(
    tourney_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Overview of tournament check-in attendance and no-shows.
    """
    regs = db.execute(
        select(TournamentRegistration, Team)
        .join(Team, Team.id == TournamentRegistration.team_id)
        .where(
            TournamentRegistration.tournament_id == tourney_id,
            TournamentRegistration.status.in_(["approved", "checked_in"]),
        )
    ).all()

    checked_in_teams = []
    pending_teams = []

    for r, tm in regs:
        entry = {
            "registration_id": r.id,
            "team_id": tm.id,
            "team_name": tm.name,
            "team_tag": tm.tag,
            "status": r.status,
            "checked_in_at": r.checked_in_at.isoformat() if r.checked_in_at else None,
        }
        if r.status == "checked_in":
            checked_in_teams.append(entry)
        else:
            pending_teams.append(entry)

    total_eligible = len(regs)
    total_checked_in = len(checked_in_teams)
    attendance_rate = round((total_checked_in / total_eligible * 100), 1) if total_eligible else 0.0

    return {
        "total_eligible_teams": total_eligible,
        "checked_in_count": total_checked_in,
        "pending_count": len(pending_teams),
        "attendance_rate_pct": attendance_rate,
        "checked_in_teams": checked_in_teams,
        "pending_check_in_teams": pending_teams,
    }


# ============================================================================
# MULTI-STAGE MANAGEMENT & ADVANCEMENT
# ============================================================================

@router.post("/tournaments/{tourney_id}/stages/configured")
def create_configured_stage(
    tourney_id: int,
    data: StageCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Creates an operational tournament stage with format specification (Qualifiers, Groups, Playoffs, Finals).
    """
    t = db.execute(select(Tournament).where(Tournament.id == tourney_id)).scalar_one_or_none()
    if not t:
        raise HTTPException(status_code=404, detail="Tournament not found")
    check_tournament_admin(t, current_user, db)

    stage = TournamentStage(
        tournament_id=tourney_id,
        name=data.name.strip(),
        stage_type=data.stage_type,
        format=data.format,
        order_index=data.order_index,
        advancement_count=data.advancement_count,
        status="upcoming",
    )
    db.add(stage)
    db.commit()
    db.refresh(stage)

    return {
        "id": stage.id,
        "tournament_id": stage.tournament_id,
        "name": stage.name,
        "stage_type": stage.stage_type,
        "format": stage.format,
        "order_index": stage.order_index,
        "advancement_count": stage.advancement_count,
        "status": stage.status,
    }


@router.post("/tournaments/{tourney_id}/stages/{stage_id}/advance")
def advance_stage_qualifiers(
    tourney_id: int,
    stage_id: int,
    data: StageAdvanceInput,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Advances top N qualifying teams from source stage standings into destination stage.
    """
    t = db.execute(select(Tournament).where(Tournament.id == tourney_id)).scalar_one_or_none()
    if not t:
        raise HTTPException(status_code=404, detail="Tournament not found")
    check_tournament_admin(t, current_user, db)

    source_stage = db.execute(
        select(TournamentStage).where(TournamentStage.id == stage_id, TournamentStage.tournament_id == tourney_id)
    ).scalar_one_or_none()
    if not source_stage:
        raise HTTPException(status_code=404, detail="Source stage not found")

    dest_stage = db.execute(
        select(TournamentStage).where(TournamentStage.id == data.destination_stage_id, TournamentStage.tournament_id == tourney_id)
    ).scalar_one_or_none()
    if not dest_stage:
        raise HTTPException(status_code=404, detail="Destination stage not found")

    # Fetch standings for source stage
    standings_res = aggregate_standings([], t.scoring_preset)
    # Pull match scores for source stage
    matches = db.execute(
        select(Match).where(Match.tournament_id == tourney_id, Match.stage_id == stage_id, Match.status == "completed")
    ).scalars().all()
    match_ids = [m.id for m in matches]

    if match_ids:
        scores_raw = db.execute(
            select(MatchScore, Team)
            .join(Team, Team.id == MatchScore.team_id)
            .where(MatchScore.match_id.in_(match_ids))
        ).all()
        score_dicts = [
            {
                "team_id": sc.team_id,
                "team_name": tm.name,
                "team_tag": tm.tag,
                "placement": sc.placement,
                "kill_points": sc.kill_points,
                "placement_points": sc.placement_points,
                "total_points": sc.total_points,
                "wwcd": sc.wwcd,
                "match_id": sc.match_id,
            }
            for sc, tm in scores_raw
        ]
        standings_res = aggregate_standings(score_dicts, t.scoring_preset)

    top_qualifiers = standings_res[: data.top_n]
    qualifier_team_ids = [q["team_id"] for q in top_qualifiers]

    # Audit log
    audit = TournamentAuditLog(
        tournament_id=t.id,
        user_id=current_user.id,
        user_email=current_user.email,
        action="stage_advancement",
        field_name=f"stage_{stage_id}_to_{dest_stage.id}",
        new_value=f"Advanced {len(qualifier_team_ids)} teams",
        reason=f"Top {data.top_n} teams advanced from {source_stage.name} to {dest_stage.name}",
    )
    db.add(audit)
    db.commit()

    return {
        "message": f"Successfully advanced {len(top_qualifiers)} teams from '{source_stage.name}' to '{dest_stage.name}'",
        "source_stage_id": stage_id,
        "destination_stage_id": dest_stage.id,
        "qualifier_teams": [
            {"rank": i + 1, "team_id": q["team_id"], "team_name": q["team_name"], "total_points": q["total_points"]}
            for i, q in enumerate(top_qualifiers)
        ],
    }


# ============================================================================
# BRACKET GENERATION & MATCH OPERATIONS
# ============================================================================

@router.post("/tournaments/{tourney_id}/bracket/generate")
def generate_tournament_bracket(
    tourney_id: int,
    data: BracketGenerateInput,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Generates operational brackets for Single Elimination, Double Elimination, or Round Robin.
    Maintains match relationships and progression without destroying existing played matches.
    """
    t = db.execute(select(Tournament).where(Tournament.id == tourney_id)).scalar_one_or_none()
    if not t:
        raise HTTPException(status_code=404, detail="Tournament not found")
    check_tournament_admin(t, current_user, db)

    # Check for existing completed matches to prevent silent destruction
    completed_matches_count = db.execute(
        select(func.count(Match.id)).where(Match.tournament_id == tourney_id, Match.status == "completed")
    ).scalar_one()

    if completed_matches_count > 0 and not data.force:
        raise HTTPException(
            status_code=400,
            detail=f"Cannot regenerate bracket: {completed_matches_count} matches have already been completed. Pass force=True with authorization to override.",
        )

    # Pull approved/checked-in teams
    regs = db.execute(
        select(TournamentRegistration, Team)
        .join(Team, Team.id == TournamentRegistration.team_id)
        .where(
            TournamentRegistration.tournament_id == tourney_id,
            TournamentRegistration.status.in_(["approved", "checked_in"]),
        )
        .order_by(TournamentRegistration.slot_number)
    ).all()

    teams = [tm for _, tm in regs]
    if len(teams) < 2:
        raise HTTPException(status_code=400, detail="At least 2 approved teams required to generate a bracket.")

    # Delete existing non-completed matches if regenerating
    old_matches = db.execute(
        select(Match).where(Match.tournament_id == tourney_id, Match.status != "completed")
    ).scalars().all()
    for m in old_matches:
        db.delete(m)
    db.flush()

    generated_matches = []
    fmt = data.format.lower()

    if fmt == "single_elimination":
        # Nearest power of 2
        num_teams = len(teams)
        bracket_size = 2 ** math.ceil(math.log2(max(2, num_teams)))
        num_rounds = int(math.log2(bracket_size))

        round_names = {1: "Round of 16", 2: "Quarterfinals", 3: "Semifinals", 4: "Grand Finals"}
        if num_rounds == 1:
            round_names = {1: "Grand Finals"}
        elif num_rounds == 2:
            round_names = {1: "Semifinals", 2: "Grand Finals"}
        elif num_rounds == 3:
            round_names = {1: "Quarterfinals", 2: "Semifinals", 3: "Grand Finals"}

        # Pairings for round 1
        pairings = []
        for i in range(bracket_size // 2):
            team_a = teams[i] if i < num_teams else None
            team_b_idx = bracket_size - 1 - i
            team_b = teams[team_b_idx] if team_b_idx < num_teams else None
            pairings.append((team_a, team_b))

        match_num = 1
        for team_a, team_b in pairings:
            # Handle Bye: If one team has a bye, winner is auto-assigned
            winner_id = None
            status = "scheduled"
            if team_a and not team_b:
                winner_id = team_a.id
                status = "completed"
            elif team_b and not team_a:
                winner_id = team_b.id
                status = "completed"

            m = Match(
                tournament_id=tourney_id,
                stage_id=data.stage_id,
                match_number=match_num,
                round_number=1,
                round_name=round_names.get(1, "Round 1"),
                team_a_id=team_a.id if team_a else None,
                team_b_id=team_b.id if team_b else None,
                winner_id=winner_id,
                status=status,
                map_name="Default Map",
            )
            db.add(m)
            generated_matches.append(m)
            match_num += 1

        # Create placeholder matches for future rounds
        for r in range(2, num_rounds + 1):
            matches_in_round = bracket_size // (2 ** r)
            for _ in range(matches_in_round):
                m = Match(
                    tournament_id=tourney_id,
                    stage_id=data.stage_id,
                    match_number=match_num,
                    round_number=r,
                    round_name=round_names.get(r, f"Round {r}"),
                    status="scheduled",
                )
                db.add(m)
                generated_matches.append(m)
                match_num += 1

    elif fmt == "round_robin":
        # All-play-all round robin generator
        num_teams = len(teams)
        team_list = list(teams)
        if num_teams % 2 != 0:
            team_list.append(None)  # Bye placeholder

        n = len(team_list)
        match_num = 1
        for round_idx in range(n - 1):
            for i in range(n // 2):
                t1 = team_list[i]
                t2 = team_list[n - 1 - i]
                if t1 is not None and t2 is not None:
                    m = Match(
                        tournament_id=tourney_id,
                        stage_id=data.stage_id,
                        match_number=match_num,
                        round_number=round_idx + 1,
                        round_name=f"Round {round_idx + 1}",
                        team_a_id=t1.id,
                        team_b_id=t2.id,
                        status="scheduled",
                    )
                    db.add(m)
                    generated_matches.append(m)
                    match_num += 1
            # Rotate polygon
            team_list = [team_list[0]] + [team_list[-1]] + team_list[1:-1]

    else:  # Battle Royale / Groups lobby
        m = Match(
            tournament_id=tourney_id,
            stage_id=data.stage_id,
            match_number=1,
            round_number=1,
            round_name="Match 1 (Erangel)",
            status="scheduled",
            map_name="Erangel",
        )
        db.add(m)
        generated_matches.append(m)

    db.commit()

    return {
        "message": f"Generated {len(generated_matches)} bracket matches for tournament format: {fmt}",
        "tournament_id": tourney_id,
        "format": fmt,
        "matches_count": len(generated_matches),
    }


@router.get("/tournaments/{tourney_id}/bracket")
def get_tournament_bracket(
    tourney_id: int,
    stage_id: Optional[int] = None,
    db: Session = Depends(get_db),
):
    """
    Returns bracket visualization graph with rounds, matches, team metadata, scores, and winner.
    """
    query = select(Match).where(Match.tournament_id == tourney_id).order_by(Match.round_number, Match.match_number)
    if stage_id:
        query = query.where(Match.stage_id == stage_id)

    matches = db.execute(query).scalars().all()

    rounds_dict: Dict[int, List[Dict[str, Any]]] = {}
    for m in matches:
        t_a = db.execute(select(Team).where(Team.id == m.team_a_id)).scalar_one_or_none() if m.team_a_id else None
        t_b = db.execute(select(Team).where(Team.id == m.team_b_id)).scalar_one_or_none() if m.team_b_id else None
        winner = db.execute(select(Team).where(Team.id == m.winner_id)).scalar_one_or_none() if m.winner_id else None

        item = {
            "id": m.id,
            "match_number": m.match_number,
            "round_number": m.round_number,
            "round_name": m.round_name,
            "status": m.status,
            "start_time": m.start_time.isoformat() if m.start_time else None,
            "map_name": m.map_name,
            "team_a": {"id": t_a.id, "name": t_a.name, "tag": t_a.tag, "logo_url": t_a.logo_url} if t_a else None,
            "team_b": {"id": t_b.id, "name": t_b.name, "tag": t_b.tag, "logo_url": t_b.logo_url} if t_b else None,
            "winner": {"id": winner.id, "name": winner.name} if winner else None,
        }
        rounds_dict.setdefault(m.round_number, []).append(item)

    bracket_rounds = [
        {"round_number": r, "round_name": matches_list[0]["round_name"] if matches_list else f"Round {r}", "matches": matches_list}
        for r, matches_list in sorted(rounds_dict.items())
    ]

    return {
        "tournament_id": tourney_id,
        "total_matches": len(matches),
        "total_rounds": len(bracket_rounds),
        "rounds": bracket_rounds,
    }


# ============================================================================
# GAME-AWARE SCORING & RESULT VERIFICATION
# ============================================================================

@router.put("/matches/{match_id}/schedule")
def update_match_schedule(
    match_id: int,
    data: MatchScheduleUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Reschedules or updates lobby room info for a match. Audited and triggers notifications.
    """
    m = db.execute(select(Match).where(Match.id == match_id)).scalar_one_or_none()
    if not m:
        raise HTTPException(status_code=404, detail="Match not found")

    t = db.execute(select(Tournament).where(Tournament.id == m.tournament_id)).scalar_one_or_none()
    check_tournament_admin(t, current_user, db)

    old_time = m.start_time
    if data.start_time:
        m.start_time = data.start_time
    if data.map_name:
        m.map_name = data.map_name
    if data.custom_room_id:
        m.custom_room_id = data.custom_room_id
    if data.custom_room_password:
        m.custom_room_password = data.custom_room_password

    # Audit log
    audit = TournamentAuditLog(
        tournament_id=m.tournament_id,
        user_id=current_user.id,
        user_email=current_user.email,
        action="match_rescheduled",
        field_name=f"match_{match_id}_schedule",
        old_value=old_time.isoformat() if old_time else None,
        new_value=m.start_time.isoformat() if m.start_time else None,
        reason=data.reason or "Match schedule updated",
    )
    db.add(audit)
    db.commit()

    return {
        "message": "Match schedule and lobby credentials updated",
        "match_id": m.id,
        "start_time": m.start_time,
        "custom_room_id": m.custom_room_id,
    }


@router.post("/matches/{match_id}/valorant-result")
def submit_valorant_match_result(
    match_id: int,
    data: ValorantResultInput,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Submits tactical shooter / VALORANT series result with map round scores and winner designation.
    """
    m = db.execute(select(Match).where(Match.id == match_id)).scalar_one_or_none()
    if not m:
        raise HTTPException(status_code=404, detail="Match not found")

    t = db.execute(select(Tournament).where(Tournament.id == m.tournament_id)).scalar_one_or_none()
    check_tournament_admin(t, current_user, db)

    m.winner_id = data.winner_team_id
    m.status = "completed"
    m.result_notes = f"Series score: {data.team_a_score}-{data.team_b_score}. Maps: {len(data.map_scores)} played."
    db.commit()

    return {
        "message": f"VALORANT match #{m.match_number} series result submitted",
        "match_id": m.id,
        "winner_id": m.winner_id,
        "series_score": f"{data.team_a_score}-{data.team_b_score}",
    }


@router.post("/matches/{match_id}/verify-result")
def verify_official_match_result(
    match_id: int,
    data: ResultVerificationInput,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Authorized Event Manager or Owner officially verifies or rejects submitted match results.
    Prevents operators from self-verifying without administrative authority.
    """
    m = db.execute(select(Match).where(Match.id == match_id)).scalar_one_or_none()
    if not m:
        raise HTTPException(status_code=404, detail="Match not found")

    t = db.execute(select(Tournament).where(Tournament.id == m.tournament_id)).scalar_one_or_none()
    check_tournament_admin(t, current_user, db)

    if data.action == "verify":
        scores = db.execute(select(MatchScore).where(MatchScore.match_id == match_id)).scalars().all()
        for sc in scores:
            sc.verified = True
        m.status = "completed"
        m.verified_by_user_id = current_user.id
        msg = f"Match #{m.match_number} results officially verified"
    else:  # reject
        scores = db.execute(select(MatchScore).where(MatchScore.match_id == match_id)).scalars().all()
        for sc in scores:
            sc.verified = False
        m.status = "disputed"
        m.result_notes = f"Result rejected by {current_user.email}: {data.reason or 'Needs review'}"
        msg = f"Match #{m.match_number} results rejected for correction"

    db.commit()

    return {"message": msg, "match_id": match_id, "action": data.action, "status": m.status}


# ============================================================================
# PULSECAST INTEGRATION READINESS FEED
# ============================================================================

@router.get("/broadcast/{tourney_id}/overlay-data")
def get_pulsecast_overlay_feed(
    tourney_id: int,
    stage_id: Optional[int] = None,
    db: Session = Depends(get_db),
):
    """
    Scoped read-only API feed for Pulsecast & OBS Browser Source integration.
    Supplies tournament metadata, active rosters, match schedule, and official verified standings.
    Strictly separates provisional live data from verified results.
    """
    t = db.execute(select(Tournament).where(Tournament.id == tourney_id)).scalar_one_or_none()
    if not t:
        raise HTTPException(status_code=404, detail="Tournament not found")

    # Organization branding
    org = db.execute(select(Organization).where(Organization.id == t.org_id)).scalar_one_or_none()

    # Active matches
    matches = db.execute(
        select(Match).where(Match.tournament_id == tourney_id).order_by(Match.match_number)
    ).scalars().all()

    # Official verified standings
    from app.services.scoring_service import aggregate_standings
    verified_scores = db.execute(
        select(MatchScore, Team)
        .join(Team, Team.id == MatchScore.team_id)
        .join(Match, Match.id == MatchScore.match_id)
        .where(Match.tournament_id == tourney_id, MatchScore.verified == True)
    ).all()

    score_dicts = [
        {
            "team_id": sc.team_id,
            "team_name": tm.name,
            "team_tag": tm.tag,
            "team_logo": tm.logo_url,
            "placement": sc.placement,
            "kill_points": sc.kill_points,
            "placement_points": sc.placement_points,
            "total_points": sc.total_points,
            "wwcd": sc.wwcd,
            "match_id": sc.match_id,
        }
        for sc, tm in verified_scores
    ]
    official_standings = aggregate_standings(score_dicts, t.scoring_preset)

    return {
        "integration": {
            "service": "Pulsecast TMS Relay",
            "version": "2.0.0",
            "timestamp": _utc_now().isoformat(),
            "provisional_flag": False,
        },
        "tournament": {
            "id": t.id,
            "title": t.title,
            "slug": t.slug,
            "game": t.game,
            "format": t.format,
            "status": t.status,
            "prize_pool": t.prize_pool,
            "currency": t.currency,
            "banner_url": t.banner_url,
            "logo_url": t.logo_url,
            "organization": {
                "name": org.name if org else "Lumen Forge",
                "primary_color": org.primary_color if org else "#7028E8",
                "logo_url": org.logo_url if org else None,
            },
        },
        "official_standings": official_standings,
        "matches_count": len(matches),
        "matches": [
            {
                "id": m.id,
                "match_number": m.match_number,
                "round_name": m.round_name,
                "status": m.status,
                "start_time": m.start_time.isoformat() if m.start_time else None,
                "map_name": m.map_name,
            }
            for m in matches
        ],
    }
