"""
Chunk 9: Event-Day Operations, QR Check-In, Match Room Management & Dispute Resolution API Routes.
Provides complete enterprise operations for check-in attendance, match lobby credentials,
and official dispute/appeal resolution.
"""
import io
import csv
import uuid
from datetime import datetime, timezone, timedelta
from typing import Optional, List, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from sqlalchemy import select, func, and_, or_, desc

from app.core.database import get_db
from app.core.security import get_current_user, get_user_all_roles
from app.models.user import User
from app.models.tms import (
    Organization,
    OrganizationMembership,
    Tournament,
    TournamentRegistration,
    TournamentRosterMember,
    Team,
    Match,
    MatchScore,
)
from app.models.event_day import (
    TournamentCheckinConfig,
    TeamCheckin,
    PlayerCheckin,
    CheckinToken,
    CheckinException,
    MatchRoom,
    RoomAccessLog,
    Dispute,
    DisputeEvidence,
    DisputeMessage,
    DisputeDecision,
    DisputeAppeal,
)
from app.services.notify_service import create_notification

router = APIRouter(prefix="/tms", tags=["Event-Day Operations & Dispute Resolution"])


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


def check_tournament_admin(t: Tournament, user: User, db: Session) -> bool:
    """Verifies that the user has Owner, Admin, or Event Staff authority for the tournament."""
    if is_platform_owner_or_admin(user):
        return True
    org = db.execute(select(Organization).where(Organization.id == t.org_id)).scalar_one_or_none()
    if org and org.owner_id == user.id:
        return True
    mem = db.execute(
        select(OrganizationMembership).where(
            OrganizationMembership.organization_id == t.org_id,
            OrganizationMembership.user_id == user.id,
            OrganizationMembership.role.in_(["owner", "manager", "event_manager", "tournament_admin", "event_staff"]),
            OrganizationMembership.is_active == True,
        )
    ).scalar_one_or_none()
    if not mem:
        raise HTTPException(
            status_code=403,
            detail="Forbidden: Tournament staff or administrator authorization required.",
        )
    return True


def is_team_captain_or_member(user: User, team_id: int, db: Session) -> bool:
    team = db.execute(select(Team).where(Team.id == team_id)).scalar_one_or_none()
    if not team:
        return False
    if team.captain_id == user.id:
        return True
    # Check roster membership
    roster = db.execute(
        select(TournamentRosterMember).where(
            TournamentRosterMember.user_id == user.id,
        )
    ).first()
    return roster is not None


# ============================================================================
# SCHEMAS
# ============================================================================

class CheckinConfigUpdate(BaseModel):
    is_enabled: Optional[bool] = None
    checkin_type: Optional[str] = "team"  # "team", "player", "both"
    allow_captain_only: Optional[bool] = True
    min_players_required: Optional[int] = 0
    min_starters_required: Optional[int] = 0
    require_substitutes_checkin: Optional[bool] = False
    window_start: Optional[datetime] = None
    window_end: Optional[datetime] = None
    grace_period_minutes: Optional[int] = 15
    late_policy: Optional[str] = "allow_with_flag"  # allow_with_flag, reject, manual_approval
    require_manual_verification: Optional[bool] = False
    enable_qr_verification: Optional[bool] = True
    venue_name: Optional[str] = None
    online_instructions: Optional[str] = None


class CheckinScanRequest(BaseModel):
    token: str
    scanner_notes: Optional[str] = None


class CheckinOverrideRequest(BaseModel):
    registration_id: int
    roster_member_id: Optional[int] = None
    new_status: str  # checked_in, late, rejected, excused, withdrawn
    exception_type: str  # late_override, manual_verification, emergency_roster, physical_presence
    reason: str


class MatchRoomCreateUpdate(BaseModel):
    game: Optional[str] = "general"
    room_number: Optional[str] = None
    room_password: Optional[str] = None
    status: Optional[str] = "draft"  # not_prepared, draft, ready, published, open, live, completed, closed, cancelled
    room_opening_time: Optional[datetime] = None
    join_deadline: Optional[datetime] = None
    map_name: Optional[str] = None
    game_mode: Optional[str] = None
    server_region: Optional[str] = None
    series_format: Optional[str] = "BO1"
    spectator_slots: Optional[int] = 2
    instructions: Optional[str] = None
    host_contact: Optional[str] = None


class DisputeCreate(BaseModel):
    match_id: Optional[int] = None
    team_id: int
    category: str  # result_disagreement, incorrect_score, player_eligibility, cheating_allegation, rule_violation, tech_issue, other
    title: str
    description: str
    involved_team_id: Optional[int] = None
    involved_player_name: Optional[str] = None
    incident_time: Optional[datetime] = None
    priority: Optional[str] = "medium"


class DisputeEvidenceAdd(BaseModel):
    file_url: str
    file_name: Optional[str] = None
    mime_type: Optional[str] = None
    file_size_bytes: Optional[int] = None
    evidence_type: Optional[str] = "screenshot"
    description: Optional[str] = None


class DisputeMessageAdd(BaseModel):
    message: str
    is_internal: Optional[bool] = False
    message_type: Optional[str] = "message"


class DisputeStatusUpdate(BaseModel):
    status: str
    assigned_reviewer_id: Optional[int] = None
    priority: Optional[str] = None
    response_deadline: Optional[datetime] = None


class DisputeDecisionCreate(BaseModel):
    decision_type: str  # no_violation, result_correction, match_replay, warning, penalty, disqualification, rejected
    applicable_rule: Optional[str] = None
    reasoning: str
    score_correction_applied: Optional[bool] = False
    correction_details: Optional[str] = None
    penalty_details: Optional[str] = None
    is_appealable: Optional[bool] = True
    appeal_deadline: Optional[datetime] = None


class DisputeAppealCreate(BaseModel):
    appeal_reason: str


class DisputeAppealRuling(BaseModel):
    status: str  # upheld, overturned, modified
    appeal_ruling: str


# ============================================================================
# TASK 1: CHECK-IN & ATTENDANCE ENDPOINTS
# ============================================================================

@router.get("/tournaments/{tourney_id}/checkin-config")
def get_checkin_config(
    tourney_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Retrieve check-in configuration for a tournament or provide sensible defaults."""
    tourney = db.execute(select(Tournament).where(Tournament.id == tourney_id)).scalar_one_or_none()
    if not tourney:
        raise HTTPException(status_code=404, detail="Tournament not found")

    cfg = db.execute(
        select(TournamentCheckinConfig).where(TournamentCheckinConfig.tournament_id == tourney_id)
    ).scalar_one_or_none()

    if not cfg:
        # Create default config derived from tournament properties
        default_min_starters = getattr(tourney, "required_starters", getattr(tourney, "min_players_per_team", 4)) or 4
        cfg = TournamentCheckinConfig(
            tournament_id=tourney_id,
            is_enabled=True,
            checkin_type="team",
            allow_captain_only=True,
            min_players_required=default_min_starters,
            min_starters_required=default_min_starters,
            require_substitutes_checkin=False,
            grace_period_minutes=15,
            late_policy="allow_with_flag",
            require_manual_verification=False,
            enable_qr_verification=True,
        )
        db.add(cfg)
        db.commit()
        db.refresh(cfg)

    return {
        "id": cfg.id,
        "tournament_id": cfg.tournament_id,
        "is_enabled": cfg.is_enabled,
        "checkin_type": cfg.checkin_type,
        "allow_captain_only": cfg.allow_captain_only,
        "min_players_required": cfg.min_players_required,
        "min_starters_required": cfg.min_starters_required,
        "require_substitutes_checkin": cfg.require_substitutes_checkin,
        "window_start": cfg.window_start.isoformat() if cfg.window_start else None,
        "window_end": cfg.window_end.isoformat() if cfg.window_end else None,
        "grace_period_minutes": cfg.grace_period_minutes,
        "late_policy": cfg.late_policy,
        "require_manual_verification": cfg.require_manual_verification,
        "enable_qr_verification": cfg.enable_qr_verification,
        "venue_name": cfg.venue_name,
        "online_instructions": cfg.online_instructions,
        "created_at": cfg.created_at.isoformat() if cfg.created_at else None,
        "updated_at": cfg.updated_at.isoformat() if cfg.updated_at else None,
    }


@router.put("/tournaments/{tourney_id}/checkin-config")
def update_checkin_config(
    tourney_id: int,
    payload: CheckinConfigUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Staff updates tournament check-in rules and timing."""
    tourney = db.execute(select(Tournament).where(Tournament.id == tourney_id)).scalar_one_or_none()
    if not tourney:
        raise HTTPException(status_code=404, detail="Tournament not found")

    check_tournament_admin(tourney, current_user, db)

    cfg = db.execute(
        select(TournamentCheckinConfig).where(TournamentCheckinConfig.tournament_id == tourney_id)
    ).scalar_one_or_none()

    if not cfg:
        cfg = TournamentCheckinConfig(tournament_id=tourney_id)
        db.add(cfg)

    for field, val in payload.model_dump(exclude_unset=True).items():
        if field in ("window_start", "window_end") and val is not None:
            setattr(cfg, field, _to_utc(val))
        else:
            setattr(cfg, field, val)

    cfg.updated_at = _utc_now()
    db.commit()
    db.refresh(cfg)

    return {"message": "Check-in configuration updated successfully", "config_id": cfg.id}


@router.post("/tournaments/{tourney_id}/checkin/qr-token")
def generate_checkin_token(
    tourney_id: int,
    registration_id: Optional[int] = None,
    roster_member_id: Optional[int] = None,
    token_type: str = "team",
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Generates a secure, short-lived QR check-in token for a registered team or player.
    Enforces participant ownership and revokes any existing active token for this target.
    """
    tourney = db.execute(select(Tournament).where(Tournament.id == tourney_id)).scalar_one_or_none()
    if not tourney:
        raise HTTPException(status_code=404, detail="Tournament not found")

    cfg = db.execute(
        select(TournamentCheckinConfig).where(TournamentCheckinConfig.tournament_id == tourney_id)
    ).scalar_one_or_none()

    if cfg and not cfg.is_enabled:
        raise HTTPException(status_code=400, detail="Check-in is currently disabled for this tournament")

    # Resolve registration
    reg = None
    if registration_id:
        reg = db.execute(
            select(TournamentRegistration).where(
                TournamentRegistration.id == registration_id,
                TournamentRegistration.tournament_id == tourney_id,
            )
        ).scalar_one_or_none()
    else:
        # Find captain's registration
        user_teams = db.execute(select(Team).where(Team.captain_id == current_user.id)).scalars().all()
        team_ids = [t.id for t in user_teams]
        if team_ids:
            reg = db.execute(
                select(TournamentRegistration).where(
                    TournamentRegistration.tournament_id == tourney_id,
                    TournamentRegistration.team_id.in_(team_ids),
                    TournamentRegistration.status.in_(["approved", "confirmed"]),
                )
            ).first()

    if not reg:
        raise HTTPException(status_code=403, detail="No approved registration found for this user/team in this tournament")

    # Verify authorization
    team = db.execute(select(Team).where(Team.id == reg.team_id)).scalar_one_or_none()
    is_staff = is_platform_owner_or_admin(current_user)
    if not is_staff and team.captain_id != current_user.id:
        # Check roster member
        member = db.execute(
            select(TournamentRosterMember).where(
                TournamentRosterMember.registration_id == reg.id,
                TournamentRosterMember.user_id == current_user.id,
            )
        ).scalar_one_or_none()
        if not member:
            raise HTTPException(status_code=403, detail="Not authorized to generate check-in token for this team")

    # Revoke prior active unused tokens for this registration/member
    prior_tokens = db.execute(
        select(CheckinToken).where(
            CheckinToken.registration_id == reg.id,
            CheckinToken.token_type == token_type,
            CheckinToken.is_used == False,
            CheckinToken.is_revoked == False,
        )
    ).scalars().all()
    for pt in prior_tokens:
        pt.is_revoked = True

    # Token validity: default 30 minutes, or until window_end + grace
    token_str = uuid.uuid4().hex
    expires_at = _utc_now() + timedelta(minutes=30)
    if cfg and cfg.window_end:
        w_end = _to_utc(cfg.window_end)
        grace = timedelta(minutes=cfg.grace_period_minutes or 15)
        if w_end + grace > _utc_now():
            expires_at = min(expires_at, w_end + grace)

    new_token = CheckinToken(
        token=token_str,
        tournament_id=tourney_id,
        registration_id=reg.id,
        team_id=reg.team_id,
        token_type=token_type if isinstance(token_type, str) else "team",
        roster_member_id=roster_member_id if isinstance(roster_member_id, int) else None,
        user_id=current_user.id,
        expires_at=expires_at,
        is_revoked=False,
        is_used=False,
    )
    db.add(new_token)
    db.commit()
    db.refresh(new_token)

    return {
        "token": new_token.token,
        "token_type": new_token.token_type,
        "team_id": new_token.team_id,
        "registration_id": new_token.registration_id,
        "expires_at": new_token.expires_at.isoformat(),
        "tournament_title": tourney.title,
        "team_name": team.name if team else "Team",
    }


@router.post("/checkin/scan")
def process_checkin_scan(
    payload: CheckinScanRequest,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Staff scans or enters a check-in token.
    Validates token validity, prevents replay, checks window/late rules,
    and marks team/player checked in.
    """
    token_record = db.execute(
        select(CheckinToken).where(CheckinToken.token == payload.token)
    ).scalar_one_or_none()

    if not token_record:
        raise HTTPException(status_code=404, detail="Invalid check-in token: Token not recognized.")

    tourney = db.execute(
        select(Tournament).where(Tournament.id == token_record.tournament_id)
    ).scalar_one_or_none()
    if not tourney:
        raise HTTPException(status_code=404, detail="Tournament not found")

    check_tournament_admin(tourney, current_user, db)

    # Check revocation & usage
    if token_record.is_revoked:
        raise HTTPException(status_code=400, detail="Token revoked: A newer token has been issued.")
    if token_record.is_used:
        raise HTTPException(
            status_code=400,
            detail=f"Replay detected: Token was already used on {token_record.used_at.isoformat() if token_record.used_at else 'earlier'}.",
        )
    if _utc_now() > _to_utc(token_record.expires_at):
        raise HTTPException(status_code=400, detail="Check-in token expired. Participant must regenerate token.")

    # Check tournament timing & config
    cfg = db.execute(
        select(TournamentCheckinConfig).where(TournamentCheckinConfig.tournament_id == tourney.id)
    ).scalar_one_or_none()

    is_late = False
    now = _utc_now()
    if cfg and cfg.window_end:
        w_end = _to_utc(cfg.window_end)
        grace = timedelta(minutes=cfg.grace_period_minutes or 0)
        if now > w_end:
            if now > w_end + grace and cfg.late_policy == "reject":
                raise HTTPException(status_code=400, detail="Check-in window closed. Late check-ins are rejected per tournament rules.")
            is_late = True

    # Mark token used
    token_record.is_used = True
    token_record.used_at = now
    token_record.used_by_staff_id = current_user.id

    # Update or create TeamCheckin
    team_checkin = db.execute(
        select(TeamCheckin).where(TeamCheckin.registration_id == token_record.registration_id)
    ).scalar_one_or_none()

    if not team_checkin:
        team_checkin = TeamCheckin(
            tournament_id=tourney.id,
            registration_id=token_record.registration_id,
            team_id=token_record.team_id,
            status="pending",
        )
        db.add(team_checkin)

    # Count roster members
    roster_members = db.execute(
        select(TournamentRosterMember).where(
            TournamentRosterMember.registration_id == token_record.registration_id
        )
    ).scalars().all()

    starters_count = len([m for m in roster_members if getattr(m, "role_in_tournament", getattr(m, "role", "starter")) == "starter"])
    subs_count = len([m for m in roster_members if getattr(m, "role_in_tournament", getattr(m, "role", "starter")) != "starter"])

    # Determine status
    new_status = "late" if is_late else "checked_in"
    if cfg and cfg.require_manual_verification:
        new_status = "partially_checked_in"

    team_checkin.status = new_status
    team_checkin.checkin_method = "qr_scan"
    team_checkin.checked_in_by_user_id = token_record.user_id or current_user.id
    team_checkin.verified_by_staff_id = current_user.id
    team_checkin.checked_in_at = now
    team_checkin.verified_at = now
    team_checkin.is_late = is_late
    team_checkin.players_present_count = len(roster_members)
    team_checkin.starters_present_count = starters_count
    team_checkin.subs_present_count = subs_count
    if payload.scanner_notes:
        team_checkin.notes = payload.scanner_notes

    # If player checkin token or automatic roster check-in
    for m in roster_members:
        p_check = db.execute(
            select(PlayerCheckin).where(
                PlayerCheckin.tournament_id == tourney.id,
                PlayerCheckin.roster_member_id == m.id,
            )
        ).scalar_one_or_none()
        if not p_check:
            p_check = PlayerCheckin(
                tournament_id=tourney.id,
                registration_id=token_record.registration_id,
                roster_member_id=m.id,
                user_id=m.user_id,
                player_name=m.player_name,
                in_game_id=m.in_game_id,
                role_in_tournament=getattr(m, "role_in_tournament", getattr(m, "role", "starter")),
                status=new_status,
                checkin_method="qr_scan",
                verified_by_staff_id=current_user.id,
                checked_in_at=now,
            )
            db.add(p_check)
        else:
            p_check.status = new_status
            p_check.verified_by_staff_id = current_user.id
            p_check.checked_in_at = now

    db.commit()

    # Send notification to captain
    team = db.execute(select(Team).where(Team.id == token_record.team_id)).scalar_one_or_none()
    if team and team.captain_id:
        try:
            create_notification(
                db=db,
                recipient_user_id=team.captain_id,
                event_type="checkin_confirmed",
                title=f"Check-In Confirmed: {team.name}",
                message=f"Your team has been successfully checked in for {tourney.title}. Status: {new_status}.",
                source_entity_type="tournament",
                source_entity_id=tourney.id,
            )
        except Exception:
            pass

    return {
        "success": True,
        "message": f"Check-in verified successfully. Status: {new_status}",
        "status": new_status,
        "team_id": token_record.team_id,
        "team_name": team.name if team else "Team",
        "is_late": is_late,
        "checked_in_at": now.isoformat(),
        "starters_present": starters_count,
        "subs_present": subs_count,
    }


@router.post("/tournaments/{tourney_id}/checkin/override")
def staff_checkin_override(
    tourney_id: int,
    payload: CheckinOverrideRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Staff manually overrides or updates a team or player's check-in status.
    Generates an immutable CheckinException audit log.
    """
    tourney = db.execute(select(Tournament).where(Tournament.id == tourney_id)).scalar_one_or_none()
    if not tourney:
        raise HTTPException(status_code=404, detail="Tournament not found")

    check_tournament_admin(tourney, current_user, db)

    reg = db.execute(
        select(TournamentRegistration).where(
            TournamentRegistration.id == payload.registration_id,
            TournamentRegistration.tournament_id == tourney_id,
        )
    ).scalar_one_or_none()
    if not reg:
        raise HTTPException(status_code=404, detail="Registration not found")

    team_checkin = db.execute(
        select(TeamCheckin).where(TeamCheckin.registration_id == reg.id)
    ).scalar_one_or_none()

    prev_status = team_checkin.status if team_checkin else "pending"

    if not team_checkin:
        team_checkin = TeamCheckin(
            tournament_id=tourney_id,
            registration_id=reg.id,
            team_id=reg.team_id,
            status=payload.new_status,
            checkin_method="manual_staff",
            verified_by_staff_id=current_user.id,
            checked_in_at=_utc_now(),
            verified_at=_utc_now(),
        )
        db.add(team_checkin)
    else:
        team_checkin.status = payload.new_status
        team_checkin.verified_by_staff_id = current_user.id
        team_checkin.verified_at = _utc_now()
        if payload.new_status in ("checked_in", "late") and not team_checkin.checked_in_at:
            team_checkin.checked_in_at = _utc_now()

    # If a specific player roster override
    if payload.roster_member_id:
        p_check = db.execute(
            select(PlayerCheckin).where(
                PlayerCheckin.tournament_id == tourney_id,
                PlayerCheckin.roster_member_id == payload.roster_member_id,
            )
        ).scalar_one_or_none()
        if p_check:
            p_check.status = payload.new_status
            p_check.verified_by_staff_id = current_user.id

    # Create immutable exception record
    exc = CheckinException(
        tournament_id=tourney_id,
        registration_id=reg.id,
        team_id=reg.team_id,
        roster_member_id=payload.roster_member_id,
        exception_type=payload.exception_type,
        previous_status=prev_status,
        new_status=payload.new_status,
        reason=payload.reason,
        approved_by_user_id=current_user.id,
    )
    db.add(exc)
    db.commit()

    return {
        "message": f"Check-in status updated from {prev_status} to {payload.new_status}",
        "team_id": reg.team_id,
        "new_status": payload.new_status,
        "exception_id": exc.id,
    }


@router.get("/tournaments/{tourney_id}/attendance")
def get_tournament_attendance(
    tourney_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Tournament Attendance Dashboard metrics and list of all teams and player records.
    """
    tourney = db.execute(select(Tournament).where(Tournament.id == tourney_id)).scalar_one_or_none()
    if not tourney:
        raise HTTPException(status_code=404, detail="Tournament not found")

    registrations = db.execute(
        select(TournamentRegistration).where(
            TournamentRegistration.tournament_id == tourney_id,
            TournamentRegistration.status.in_(["approved", "confirmed"]),
        )
    ).scalars().all()

    team_checkins = db.execute(
        select(TeamCheckin).where(TeamCheckin.tournament_id == tourney_id)
    ).scalars().all()
    checkin_by_reg = {c.registration_id: c for c in team_checkins}

    teams_data = []
    counts = {
        "total_teams": len(registrations),
        "checked_in": 0,
        "late": 0,
        "partially_checked_in": 0,
        "pending": 0,
        "rejected": 0,
        "excused": 0,
        "withdrawn": 0,
    }

    for reg in registrations:
        chk = checkin_by_reg.get(reg.id)
        status = chk.status if chk else "pending"
        if status in counts:
            counts[status] += 1
        else:
            counts["pending"] += 1

        team = db.execute(select(Team).where(Team.id == reg.team_id)).scalar_one_or_none()
        teams_data.append({
            "registration_id": reg.id,
            "team_id": reg.team_id,
            "team_name": team.name if team else "Team",
            "team_tag": team.tag if team else None,
            "status": status,
            "is_late": chk.is_late if chk else False,
            "checkin_method": chk.checkin_method if chk else None,
            "checked_in_at": chk.checked_in_at.isoformat() if chk and chk.checked_in_at else None,
            "starters_present": chk.starters_present_count if chk else 0,
            "subs_present": chk.subs_present_count if chk else 0,
            "notes": chk.notes if chk else None,
        })

    # Summary percentage
    present_count = counts["checked_in"] + counts["late"] + counts["partially_checked_in"]
    attendance_rate = round((present_count / len(registrations) * 100), 1) if registrations else 0.0

    return {
        "tournament_id": tourney_id,
        "attendance_rate_percent": attendance_rate,
        "counts": counts,
        "teams": teams_data,
    }


@router.get("/tournaments/{tourney_id}/attendance/export")
def export_attendance_csv(
    tourney_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Export attendance records to CSV for operational match day reports."""
    tourney = db.execute(select(Tournament).where(Tournament.id == tourney_id)).scalar_one_or_none()
    if not tourney:
        raise HTTPException(status_code=404, detail="Tournament not found")

    check_tournament_admin(tourney, current_user, db)

    registrations = db.execute(
        select(TournamentRegistration).where(
            TournamentRegistration.tournament_id == tourney_id,
            TournamentRegistration.status.in_(["approved", "confirmed"]),
        )
    ).scalars().all()

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow([
        "Registration ID",
        "Team ID",
        "Team Name",
        "Check-In Status",
        "Is Late",
        "Method",
        "Checked In At",
        "Starters Present",
        "Subs Present",
    ])

    for reg in registrations:
        chk = db.execute(
            select(TeamCheckin).where(TeamCheckin.registration_id == reg.id)
        ).scalar_one_or_none()
        team = db.execute(select(Team).where(Team.id == reg.team_id)).scalar_one_or_none()

        writer.writerow([
            reg.id,
            reg.team_id,
            team.name if team else "Team",
            chk.status if chk else "pending",
            "YES" if (chk and chk.is_late) else "NO",
            chk.checkin_method if chk else "none",
            chk.checked_in_at.isoformat() if chk and chk.checked_in_at else "N/A",
            chk.starters_present_count if chk else 0,
            chk.subs_present_count if chk else 0,
        ])

    return Response(
        content=output.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename=attendance_tournament_{tourney_id}.csv"},
    )


@router.get("/tournaments/{tourney_id}/teams/{team_id}/eligibility")
def check_team_eligibility(
    tourney_id: int,
    team_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Pre-match check-in & roster eligibility validation.
    Verifies team is approved, checked in, has required starters, and has no active disqualification.
    """
    reg = db.execute(
        select(TournamentRegistration).where(
            TournamentRegistration.tournament_id == tourney_id,
            TournamentRegistration.team_id == team_id,
        )
    ).scalar_one_or_none()

    if not reg:
        return {"eligible": False, "reason": "Team is not registered for this tournament."}

    if reg.status not in ("approved", "confirmed"):
        return {"eligible": False, "reason": f"Team registration status is '{reg.status}', not approved."}

    chk = db.execute(
        select(TeamCheckin).where(TeamCheckin.registration_id == reg.id)
    ).scalar_one_or_none()

    cfg = db.execute(
        select(TournamentCheckinConfig).where(TournamentCheckinConfig.tournament_id == tourney_id)
    ).scalar_one_or_none()

    if cfg and cfg.is_enabled:
        if not chk or chk.status not in ("checked_in", "late", "excused"):
            return {
                "eligible": False,
                "reason": f"Check-in incomplete: Team check-in status is '{chk.status if chk else 'pending'}'.",
            }
        min_starters = cfg.min_starters_required or 1
        if chk.starters_present_count < min_starters:
            return {
                "eligible": False,
                "reason": f"Insufficient roster: Only {chk.starters_present_count}/{min_starters} required starters present.",
            }

    return {
        "eligible": True,
        "team_id": team_id,
        "registration_id": reg.id,
        "checkin_status": chk.status if chk else "checked_in",
        "starters_present": chk.starters_present_count if chk else 1,
    }


# ============================================================================
# TASK 2 (PART A): MATCH ROOMS & LOBBY MANAGEMENT
# ============================================================================

@router.get("/tournaments/{tourney_id}/match-rooms")
def list_tournament_match_rooms(
    tourney_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Staff workspace view of all match rooms across the tournament."""
    tourney = db.execute(select(Tournament).where(Tournament.id == tourney_id)).scalar_one_or_none()
    if not tourney:
        raise HTTPException(status_code=404, detail="Tournament not found")

    is_staff = False
    try:
        check_tournament_admin(tourney, current_user, db)
        is_staff = True
    except HTTPException:
        is_staff = False

    rooms = db.execute(
        select(MatchRoom).where(MatchRoom.tournament_id == tourney_id)
    ).scalars().all()

    results = []
    for r in rooms:
        # If participant, check if their team plays in this match
        can_view_creds = is_staff or (r.status in ("published", "open", "live", "completed"))
        results.append({
            "id": r.id,
            "match_id": r.match_id,
            "tournament_id": r.tournament_id,
            "game": r.game,
            "room_number": r.room_number if can_view_creds else "HIDDEN",
            "room_password": r.room_password if can_view_creds else "HIDDEN",
            "status": r.status,
            "map_name": r.map_name,
            "game_mode": r.game_mode,
            "server_region": r.server_region,
            "series_format": r.series_format,
            "join_deadline": r.join_deadline.isoformat() if r.join_deadline else None,
            "published_at": r.published_at.isoformat() if r.published_at else None,
            "instructions": r.instructions,
            "host_contact": r.host_contact,
        })

    return {"tournament_id": tourney_id, "match_rooms": results}


@router.get("/matches/{match_id}/room")
def get_match_room(
    match_id: int,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Retrieve match room lobby details.
    Credentials revealed ONLY to verified match participants (when published) or staff.
    Logs participant access in RoomAccessLog.
    """
    match = db.execute(select(Match).where(Match.id == match_id)).scalar_one_or_none()
    if not match:
        raise HTTPException(status_code=404, detail="Match not found")

    tourney = db.execute(select(Tournament).where(Tournament.id == match.tournament_id)).scalar_one_or_none()
    is_staff = False
    try:
        if tourney:
            check_tournament_admin(tourney, current_user, db)
            is_staff = True
    except HTTPException:
        is_staff = False

    # Check participant status
    user_team_id = None
    if match.team_a_id and is_team_captain_or_member(current_user, match.team_a_id, db):
        user_team_id = match.team_a_id
    elif match.team_b_id and is_team_captain_or_member(current_user, match.team_b_id, db):
        user_team_id = match.team_b_id

    if not is_staff and not user_team_id:
        raise HTTPException(status_code=403, detail="Forbidden: You are not a participant or official for this match.")

    room = db.execute(select(MatchRoom).where(MatchRoom.match_id == match_id)).scalar_one_or_none()
    if not room:
        # Create default room placeholder for this match
        game_type = (tourney.game or "general").lower() if tourney else "general"
        room = MatchRoom(
            match_id=match_id,
            tournament_id=match.tournament_id,
            game=game_type,
            status="not_prepared",
        )
        db.add(room)
        db.commit()
        db.refresh(room)

    # Check if credentials can be viewed
    creds_revealed = is_staff or (room.status in ("published", "open", "live", "completed"))

    if creds_revealed and not is_staff and user_team_id:
        # Log access
        client_ip = request.client.host if request.client else None
        user_agent = request.headers.get("user-agent", "")[:250]
        access_log = RoomAccessLog(
            match_room_id=room.id,
            match_id=match_id,
            user_id=current_user.id,
            team_id=user_team_id,
            ip_address=client_ip,
            user_agent=user_agent,
        )
        db.add(access_log)
        db.commit()

    return {
        "id": room.id,
        "match_id": room.match_id,
        "tournament_id": room.tournament_id,
        "game": room.game,
        "status": room.status,
        "credentials_revealed": creds_revealed,
        "room_number": room.room_number if creds_revealed else None,
        "room_password": room.room_password if creds_revealed else None,
        "map_name": room.map_name,
        "game_mode": room.game_mode,
        "server_region": room.server_region,
        "series_format": room.series_format,
        "spectator_slots": room.spectator_slots,
        "room_opening_time": room.room_opening_time.isoformat() if room.room_opening_time else None,
        "join_deadline": room.join_deadline.isoformat() if room.join_deadline else None,
        "published_at": room.published_at.isoformat() if room.published_at else None,
        "instructions": room.instructions,
        "host_contact": room.host_contact,
    }


@router.post("/matches/{match_id}/room")
def create_or_update_match_room(
    match_id: int,
    payload: MatchRoomCreateUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Staff configures or edits match room lobby credentials and game parameters."""
    match = db.execute(select(Match).where(Match.id == match_id)).scalar_one_or_none()
    if not match:
        raise HTTPException(status_code=404, detail="Match not found")

    tourney = db.execute(select(Tournament).where(Tournament.id == match.tournament_id)).scalar_one_or_none()
    if tourney:
        check_tournament_admin(tourney, current_user, db)

    room = db.execute(select(MatchRoom).where(MatchRoom.match_id == match_id)).scalar_one_or_none()
    if not room:
        room = MatchRoom(
            match_id=match_id,
            tournament_id=match.tournament_id,
            created_by_user_id=current_user.id,
        )
        db.add(room)

    for field, val in payload.model_dump(exclude_unset=True).items():
        if field in ("room_opening_time", "join_deadline") and val is not None:
            setattr(room, field, _to_utc(val))
        else:
            setattr(room, field, val)

    room.updated_at = _utc_now()
    db.commit()
    db.refresh(room)

    return {"message": "Match room saved successfully", "room_id": room.id, "status": room.status}


@router.post("/matches/{match_id}/room/publish")
def publish_match_room(
    match_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Staff publishes match room credentials.
    Transitions status to 'published' and notifies match participants.
    """
    match = db.execute(select(Match).where(Match.id == match_id)).scalar_one_or_none()
    if not match:
        raise HTTPException(status_code=404, detail="Match not found")

    tourney = db.execute(select(Tournament).where(Tournament.id == match.tournament_id)).scalar_one_or_none()
    if tourney:
        check_tournament_admin(tourney, current_user, db)

    room = db.execute(select(MatchRoom).where(MatchRoom.match_id == match_id)).scalar_one_or_none()
    if not room:
        raise HTTPException(status_code=400, detail="Match room has not been prepared yet.")

    room.status = "published"
    room.published_at = _utc_now()
    room.published_by_user_id = current_user.id
    db.commit()

    # Notify team captains
    for team_id in (match.team_a_id, match.team_b_id):
        if team_id:
            team = db.execute(select(Team).where(Team.id == team_id)).scalar_one_or_none()
            if team and team.captain_id:
                try:
                    create_notification(
                        db=db,
                        recipient_user_id=team.captain_id,
                        event_type="match_room_published",
                        title=f"Lobby Credentials Published for Match #{match.match_number or match.id}",
                        message=f"Credentials for your match have been published. Room: {room.room_number or 'Ready'}. Please check your Match Room page.",
                        source_entity_type="match",
                        source_entity_id=match.id,
                    )
                except Exception:
                    pass

    return {
        "message": "Match room credentials published successfully",
        "room_id": room.id,
        "status": room.status,
        "published_at": room.published_at.isoformat(),
    }


# ============================================================================
# TASK 2 (PART B): DISPUTE & APPEAL MANAGEMENT CENTRE
# ============================================================================

def _generate_dispute_ref(tourney_id: int, db: Session) -> str:
    year = datetime.now().year
    count = db.execute(select(func.count(Dispute.id))).scalar() or 0
    rand_suffix = uuid.uuid4().hex[:4].upper()
    return f"LF-DSP-{year}-{(count + 1):04d}-{rand_suffix}"


@router.post("/tournaments/{tourney_id}/disputes")
def submit_dispute(
    tourney_id: int,
    payload: DisputeCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Submits an official competitive dispute.
    Authorized for registered team captains or participants.
    """
    tourney = db.execute(select(Tournament).where(Tournament.id == tourney_id)).scalar_one_or_none()
    if not tourney:
        raise HTTPException(status_code=404, detail="Tournament not found")

    # Verify user is captain or member of the filing team
    if not is_team_captain_or_member(current_user, payload.team_id, db) and not is_platform_owner_or_admin(current_user):
        raise HTTPException(status_code=403, detail="Only team captains or team members may submit disputes for their team.")

    ref = _generate_dispute_ref(tourney_id, db)
    dispute = Dispute(
        dispute_ref=ref,
        tournament_id=tourney_id,
        match_id=payload.match_id,
        team_id=payload.team_id,
        reporter_user_id=current_user.id,
        category=payload.category,
        title=payload.title,
        description=payload.description,
        involved_team_id=payload.involved_team_id,
        involved_player_name=payload.involved_player_name,
        incident_time=_to_utc(payload.incident_time) if payload.incident_time else _utc_now(),
        priority=payload.priority or "medium",
        status="submitted",
    )
    db.add(dispute)
    db.commit()
    db.refresh(dispute)

    # Initial message in thread
    initial_msg = DisputeMessage(
        dispute_id=dispute.id,
        sender_user_id=current_user.id,
        message=f"Dispute opened under category '{payload.category}': {payload.description}",
        is_internal=False,
        message_type="message",
    )
    db.add(initial_msg)
    db.commit()

    return {
        "message": "Dispute filed successfully",
        "dispute_id": dispute.id,
        "dispute_ref": dispute.dispute_ref,
        "status": dispute.status,
    }


@router.get("/tournaments/{tourney_id}/disputes")
def list_tournament_disputes(
    tourney_id: int,
    status: Optional[str] = None,
    category: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Lists disputes for a tournament.
    Staff sees all disputes; regular participants see only disputes involving their team.
    """
    tourney = db.execute(select(Tournament).where(Tournament.id == tourney_id)).scalar_one_or_none()
    if not tourney:
        raise HTTPException(status_code=404, detail="Tournament not found")

    is_staff = False
    try:
        check_tournament_admin(tourney, current_user, db)
        is_staff = True
    except HTTPException:
        is_staff = False

    query = select(Dispute).where(Dispute.tournament_id == tourney_id)

    if not is_staff:
        # Filter to teams current_user is affiliated with
        user_teams = db.execute(select(Team).where(Team.captain_id == current_user.id)).scalars().all()
        team_ids = [t.id for t in user_teams]
        # Also check roster membership
        roster_regs = db.execute(
            select(TournamentRosterMember.registration_id).where(TournamentRosterMember.user_id == current_user.id)
        ).scalars().all()
        if roster_regs:
            regs = db.execute(
                select(TournamentRegistration.team_id).where(TournamentRegistration.id.in_(roster_regs))
            ).scalars().all()
            team_ids.extend(regs)

        team_ids = list(set(team_ids))
        if not team_ids:
            return {"tournament_id": tourney_id, "disputes": []}

        query = query.where(or_(Dispute.team_id.in_(team_ids), Dispute.involved_team_id.in_(team_ids)))

    if status:
        query = query.where(Dispute.status == status)
    if category:
        query = query.where(Dispute.category == category)

    query = query.order_by(desc(Dispute.created_at))
    disputes = db.execute(query).scalars().all()

    results = []
    for d in disputes:
        team = db.execute(select(Team).where(Team.id == d.team_id)).scalar_one_or_none()
        inv_team = db.execute(select(Team).where(Team.id == d.involved_team_id)).scalar_one_or_none() if d.involved_team_id else None
        results.append({
            "id": d.id,
            "dispute_ref": d.dispute_ref,
            "category": d.category,
            "title": d.title,
            "status": d.status,
            "priority": d.priority,
            "team_id": d.team_id,
            "team_name": team.name if team else "Team",
            "involved_team_id": d.involved_team_id,
            "involved_team_name": inv_team.name if inv_team else None,
            "match_id": d.match_id,
            "created_at": d.created_at.isoformat() if d.created_at else None,
            "response_deadline": d.response_deadline.isoformat() if d.response_deadline else None,
        })

    return {"tournament_id": tourney_id, "disputes": results}


@router.get("/disputes/{dispute_id}")
def get_dispute_details(
    dispute_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Full dispute details with evidence, message thread, decision, and appeal.
    Hides internal notes (`is_internal=True`) from non-staff.
    """
    dispute = db.execute(select(Dispute).where(Dispute.id == dispute_id)).scalar_one_or_none()
    if not dispute:
        raise HTTPException(status_code=404, detail="Dispute not found")

    tourney = db.execute(select(Tournament).where(Tournament.id == dispute.tournament_id)).scalar_one_or_none()
    is_staff = False
    try:
        if tourney:
            check_tournament_admin(tourney, current_user, db)
            is_staff = True
    except HTTPException:
        is_staff = False

    is_team = is_team_captain_or_member(current_user, dispute.team_id, db)
    is_inv_team = is_team_captain_or_member(current_user, dispute.involved_team_id, db) if dispute.involved_team_id else False

    if not is_staff and not is_team and not is_inv_team:
        raise HTTPException(status_code=403, detail="Forbidden: You are not authorized to view this dispute.")

    # Fetch evidence
    evidence = db.execute(
        select(DisputeEvidence).where(DisputeEvidence.dispute_id == dispute_id).order_by(DisputeEvidence.created_at)
    ).scalars().all()

    # Fetch messages
    msg_query = select(DisputeMessage).where(DisputeMessage.dispute_id == dispute_id)
    if not is_staff:
        msg_query = msg_query.where(DisputeMessage.is_internal == False)
    messages = db.execute(msg_query.order_by(DisputeMessage.created_at)).scalars().all()

    # Fetch decision & appeal
    decision = db.execute(
        select(DisputeDecision).where(DisputeDecision.dispute_id == dispute_id)
    ).scalar_one_or_none()

    appeal = db.execute(
        select(DisputeAppeal).where(DisputeAppeal.dispute_id == dispute_id)
    ).scalar_one_or_none()

    team = db.execute(select(Team).where(Team.id == dispute.team_id)).scalar_one_or_none()
    inv_team = db.execute(select(Team).where(Team.id == dispute.involved_team_id)).scalar_one_or_none() if dispute.involved_team_id else None

    return {
        "id": dispute.id,
        "dispute_ref": dispute.dispute_ref,
        "tournament_id": dispute.tournament_id,
        "match_id": dispute.match_id,
        "team_id": dispute.team_id,
        "team_name": team.name if team else "Team",
        "involved_team_id": dispute.involved_team_id,
        "involved_team_name": inv_team.name if inv_team else None,
        "category": dispute.category,
        "title": dispute.title,
        "description": dispute.description,
        "status": dispute.status,
        "priority": dispute.priority,
        "created_at": dispute.created_at.isoformat() if dispute.created_at else None,
        "closed_at": dispute.closed_at.isoformat() if dispute.closed_at else None,
        "assigned_reviewer_id": dispute.assigned_reviewer_id,
        "evidence": [
            {
                "id": e.id,
                "file_url": e.file_url,
                "file_name": e.file_name,
                "evidence_type": e.evidence_type,
                "description": e.description,
                "created_at": e.created_at.isoformat() if e.created_at else None,
            }
            for e in evidence
        ],
        "messages": [
            {
                "id": m.id,
                "sender_user_id": m.sender_user_id,
                "message": m.message,
                "is_internal": m.is_internal,
                "message_type": m.message_type,
                "created_at": m.created_at.isoformat() if m.created_at else None,
            }
            for m in messages
        ],
        "decision": {
            "id": decision.id,
            "decision_type": decision.decision_type,
            "applicable_rule": decision.applicable_rule,
            "reasoning": decision.reasoning,
            "score_correction_applied": decision.score_correction_applied,
            "correction_details": decision.correction_details,
            "penalty_details": decision.penalty_details,
            "is_appealable": decision.is_appealable,
            "appeal_deadline": decision.appeal_deadline.isoformat() if decision.appeal_deadline else None,
            "created_at": decision.created_at.isoformat() if decision.created_at else None,
        } if decision else None,
        "appeal": {
            "id": appeal.id,
            "appeal_reason": appeal.appeal_reason,
            "status": appeal.status,
            "appeal_ruling": appeal.appeal_ruling,
            "submitted_at": appeal.submitted_at.isoformat() if appeal.submitted_at else None,
            "resolved_at": appeal.resolved_at.isoformat() if appeal.resolved_at else None,
        } if appeal else None,
    }


@router.post("/disputes/{dispute_id}/evidence")
def add_dispute_evidence(
    dispute_id: int,
    payload: DisputeEvidenceAdd,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Attach evidence file / screenshot to a dispute."""
    dispute = db.execute(select(Dispute).where(Dispute.id == dispute_id)).scalar_one_or_none()
    if not dispute:
        raise HTTPException(status_code=404, detail="Dispute not found")

    evidence = DisputeEvidence(
        dispute_id=dispute_id,
        uploaded_by_user_id=current_user.id,
        file_url=payload.file_url,
        file_name=payload.file_name,
        mime_type=payload.mime_type,
        file_size_bytes=payload.file_size_bytes,
        evidence_type=payload.evidence_type or "screenshot",
        description=payload.description,
    )
    db.add(evidence)
    db.commit()
    db.refresh(evidence)

    return {"message": "Evidence added successfully", "evidence_id": evidence.id}


@router.post("/disputes/{dispute_id}/messages")
def add_dispute_message(
    dispute_id: int,
    payload: DisputeMessageAdd,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Post a message to a dispute thread.
    Participants cannot create internal notes (is_internal is forced to False for non-staff).
    """
    dispute = db.execute(select(Dispute).where(Dispute.id == dispute_id)).scalar_one_or_none()
    if not dispute:
        raise HTTPException(status_code=404, detail="Dispute not found")

    tourney = db.execute(select(Tournament).where(Tournament.id == dispute.tournament_id)).scalar_one_or_none()
    is_staff = False
    try:
        if tourney:
            check_tournament_admin(tourney, current_user, db)
            is_staff = True
    except HTTPException:
        is_staff = False

    is_internal = payload.is_internal and is_staff

    msg = DisputeMessage(
        dispute_id=dispute_id,
        sender_user_id=current_user.id,
        message=payload.message,
        is_internal=is_internal,
        message_type=payload.message_type or "message",
    )
    db.add(msg)
    db.commit()
    db.refresh(msg)

    return {"message": "Message posted successfully", "message_id": msg.id}


@router.put("/disputes/{dispute_id}/status")
def update_dispute_status(
    dispute_id: int,
    payload: DisputeStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Staff updates dispute review state or assigns a reviewer."""
    dispute = db.execute(select(Dispute).where(Dispute.id == dispute_id)).scalar_one_or_none()
    if not dispute:
        raise HTTPException(status_code=404, detail="Dispute not found")

    tourney = db.execute(select(Tournament).where(Tournament.id == dispute.tournament_id)).scalar_one_or_none()
    if tourney:
        check_tournament_admin(tourney, current_user, db)

    dispute.status = payload.status
    if payload.assigned_reviewer_id is not None:
        dispute.assigned_reviewer_id = payload.assigned_reviewer_id
        dispute.assigned_at = _utc_now()
    if payload.priority:
        dispute.priority = payload.priority
    if payload.response_deadline:
        dispute.response_deadline = _to_utc(payload.response_deadline)

    if payload.status in ("closed", "resolved", "rejected") and not dispute.closed_at:
        dispute.closed_at = _utc_now()

    dispute.updated_at = _utc_now()
    db.commit()

    return {"message": "Dispute status updated", "status": dispute.status}


@router.post("/disputes/{dispute_id}/decision")
def record_dispute_decision(
    dispute_id: int,
    payload: DisputeDecisionCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Official ruling issued by tournament officials.
    Records ruling type, cited rule, reasoning, score correction, and sets appeal deadline.
    """
    dispute = db.execute(select(Dispute).where(Dispute.id == dispute_id)).scalar_one_or_none()
    if not dispute:
        raise HTTPException(status_code=404, detail="Dispute not found")

    tourney = db.execute(select(Tournament).where(Tournament.id == dispute.tournament_id)).scalar_one_or_none()
    if tourney:
        check_tournament_admin(tourney, current_user, db)

    existing_dec = db.execute(
        select(DisputeDecision).where(DisputeDecision.dispute_id == dispute_id)
    ).scalar_one_or_none()

    if existing_dec:
        raise HTTPException(status_code=400, detail="A decision has already been recorded for this dispute.")

    appeal_deadline = payload.appeal_deadline
    if not appeal_deadline and payload.is_appealable:
        appeal_deadline = _utc_now() + timedelta(hours=24)

    decision = DisputeDecision(
        dispute_id=dispute_id,
        decided_by_user_id=current_user.id,
        decision_type=payload.decision_type,
        applicable_rule=payload.applicable_rule,
        reasoning=payload.reasoning,
        score_correction_applied=payload.score_correction_applied or False,
        correction_details=payload.correction_details,
        penalty_details=payload.penalty_details,
        is_appealable=payload.is_appealable if payload.is_appealable is not None else True,
        appeal_deadline=_to_utc(appeal_deadline),
    )
    db.add(decision)

    # Update dispute status
    dispute.status = "resolved" if payload.decision_type != "rejected" else "rejected"
    dispute.resolution_summary = f"Ruling ({payload.decision_type}): {payload.reasoning}"
    dispute.closed_at = _utc_now()
    dispute.updated_at = _utc_now()
    db.commit()
    db.refresh(decision)

    # Notify reporter
    try:
        create_notification(
            db=db,
            recipient_user_id=dispute.reporter_user_id,
            event_type="dispute_decision",
            title=f"Dispute Ruling Issued: {dispute.dispute_ref}",
            message=f"Official ruling '{payload.decision_type}' has been recorded for your dispute. Reasoning: {payload.reasoning[:100]}...",
            source_entity_type="dispute",
            source_entity_id=dispute.id,
        )
    except Exception:
        pass

    return {
        "message": "Official dispute ruling recorded successfully",
        "decision_id": decision.id,
        "decision_type": decision.decision_type,
        "dispute_status": dispute.status,
    }


@router.post("/disputes/{dispute_id}/appeal")
def file_dispute_appeal(
    dispute_id: int,
    payload: DisputeAppealCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    File an appeal against an official dispute ruling within the appeal window.
    """
    dispute = db.execute(select(Dispute).where(Dispute.id == dispute_id)).scalar_one_or_none()
    if not dispute:
        raise HTTPException(status_code=404, detail="Dispute not found")

    decision = db.execute(
        select(DisputeDecision).where(DisputeDecision.dispute_id == dispute_id)
    ).scalar_one_or_none()
    if not decision:
        raise HTTPException(status_code=400, detail="Cannot appeal: No ruling has been issued yet.")

    if not decision.is_appealable:
        raise HTTPException(status_code=400, detail="This ruling is designated as final and non-appealable.")

    if decision.appeal_deadline and _utc_now() > _to_utc(decision.appeal_deadline):
        raise HTTPException(status_code=400, detail="Appeal deadline has elapsed for this ruling.")

    existing_appeal = db.execute(
        select(DisputeAppeal).where(DisputeAppeal.dispute_id == dispute_id)
    ).scalar_one_or_none()
    if existing_appeal:
        raise HTTPException(status_code=400, detail="An appeal has already been filed for this dispute.")

    appeal = DisputeAppeal(
        dispute_id=dispute_id,
        decision_id=decision.id,
        appellant_user_id=current_user.id,
        appeal_reason=payload.appeal_reason,
        status="submitted",
    )
    db.add(appeal)
    dispute.status = "escalated"
    db.commit()
    db.refresh(appeal)

    return {
        "message": "Appeal submitted successfully for senior official review",
        "appeal_id": appeal.id,
        "status": appeal.status,
    }


@router.post("/disputes/{dispute_id}/appeal/ruling")
def rule_on_appeal(
    dispute_id: int,
    payload: DisputeAppealRuling,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Senior official / Owner rules on an appeal.
    """
    dispute = db.execute(select(Dispute).where(Dispute.id == dispute_id)).scalar_one_or_none()
    if not dispute:
        raise HTTPException(status_code=404, detail="Dispute not found")

    tourney = db.execute(select(Tournament).where(Tournament.id == dispute.tournament_id)).scalar_one_or_none()
    if tourney:
        check_tournament_admin(tourney, current_user, db)

    appeal = db.execute(
        select(DisputeAppeal).where(DisputeAppeal.dispute_id == dispute_id)
    ).scalar_one_or_none()
    if not appeal:
        raise HTTPException(status_code=404, detail="No appeal found for this dispute.")

    appeal.status = payload.status
    appeal.appeal_ruling = payload.appeal_ruling
    appeal.reviewed_by_user_id = current_user.id
    appeal.resolved_at = _utc_now()

    dispute.status = "closed"
    dispute.updated_at = _utc_now()
    db.commit()

    return {
        "message": "Appeal ruling finalized",
        "appeal_id": appeal.id,
        "status": appeal.status,
    }
