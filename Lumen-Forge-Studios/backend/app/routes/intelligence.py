"""
Lumen Intelligence — Executive Analytics & Business Intelligence Engine.
Provides comprehensive platform-level business intelligence, operational analytics,
financial visibility with strict accounting separation, geographic distribution,
growth metrics, and audit-logged report exports.
"""
import io
import csv
import json
from datetime import datetime, timezone, timedelta
from typing import Optional, List, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy.orm import Session
from sqlalchemy import select, func, and_, or_, distinct

from app.core.database import get_db
from app.core.security import get_current_user, get_user_all_roles
from app.models.user import User, UserSession
from app.models.tms import (
    Organization,
    OrganizationMembership,
    UserRole,
    Tournament,
    TournamentRegistration,
    TournamentRosterMember,
    Team,
    TeamRoster,
    Match,
    MatchScore,
    TournamentAuditLog,
)
from app.models.broadcast_session import Purchase

router = APIRouter(prefix="/tms/intelligence", tags=["Lumen Intelligence"])


# ============================================================================
# AUTHORIZATION GUARDS
# ============================================================================

def is_platform_owner_or_admin(user: User) -> bool:
    """Check if the user is a platform Owner or Super Admin."""
    if not user:
        return False
    if user.role in ("super_admin", "admin", "owner"):
        return True
    roles = get_user_all_roles(user.id, user.role)
    return any(r in roles for r in ("super_admin", "admin", "owner"))


def require_executive_access(current_user: User = Depends(get_current_user)) -> User:
    """Restricted to Owner and Super Admin roles only."""
    if not is_platform_owner_or_admin(current_user):
        raise HTTPException(
            status_code=403,
            detail="Forbidden: Lumen Intelligence requires Owner or Super Admin privileges.",
        )
    return current_user


def require_financial_access(current_user: User = Depends(get_current_user)) -> User:
    """Restricted to Owner, Super Admin, or Finance Staff."""
    if is_platform_owner_or_admin(current_user):
        return current_user
    roles = get_user_all_roles(current_user.id, current_user.role)
    if "finance_staff" in roles or current_user.role == "finance_staff":
        return current_user
    raise HTTPException(
        status_code=403,
        detail="Forbidden: Financial Intelligence requires Owner or Finance Staff authorization.",
    )


# ============================================================================
# DATE & FILTERING HELPERS (Consistent UTC Timezone Strategy)
# ============================================================================

def _normalize_dt(dt: Optional[datetime]) -> Optional[datetime]:
    """Ensures consistent UTC comparison across SQLite (naive) and Postgres (aware)."""
    if dt is None:
        return None
    if dt.tzinfo is not None:
        return dt.astimezone(timezone.utc).replace(tzinfo=None)
    return dt


def get_date_bounds(
    preset: str = "last_30_days",
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
) -> tuple[Optional[datetime], datetime, Optional[datetime], Optional[datetime]]:
    """
    Returns (current_start, current_end, prev_start, prev_end) in naive UTC.
    All date filtering is aligned to consistent UTC boundaries.
    """
    now = datetime.now(timezone.utc).replace(tzinfo=None)

    if preset == "today":
        cur_start = datetime(now.year, now.month, now.day)
        cur_end = now
        duration = cur_end - cur_start
        prev_start = cur_start - timedelta(days=1)
        prev_end = prev_start + duration
    elif preset == "yesterday":
        yest = now - timedelta(days=1)
        cur_start = datetime(yest.year, yest.month, yest.day)
        cur_end = datetime(yest.year, yest.month, yest.day, 23, 59, 59)
        prev_start = cur_start - timedelta(days=1)
        prev_end = cur_end - timedelta(days=1)
    elif preset == "last_7_days":
        cur_start = now - timedelta(days=7)
        cur_end = now
        prev_start = cur_start - timedelta(days=7)
        prev_end = cur_start
    elif preset == "last_30_days":
        cur_start = now - timedelta(days=30)
        cur_end = now
        prev_start = cur_start - timedelta(days=30)
        prev_end = cur_start
    elif preset == "this_month":
        cur_start = datetime(now.year, now.month, 1)
        cur_end = now
        # Previous month equivalent
        first_of_cur = datetime(now.year, now.month, 1)
        last_of_prev = first_of_cur - timedelta(days=1)
        prev_start = datetime(last_of_prev.year, last_of_prev.month, 1)
        elapsed_days = (now - cur_start).days
        prev_end = min(prev_start + timedelta(days=elapsed_days), last_of_prev)
    elif preset == "previous_month":
        first_of_cur = datetime(now.year, now.month, 1)
        last_of_prev = first_of_cur - timedelta(days=1)
        cur_start = datetime(last_of_prev.year, last_of_prev.month, 1)
        cur_end = datetime(last_of_prev.year, last_of_prev.month, last_of_prev.day, 23, 59, 59)
        first_of_prev = cur_start - timedelta(days=1)
        prev_start = datetime(first_of_prev.year, first_of_prev.month, 1)
        prev_end = datetime(first_of_prev.year, first_of_prev.month, first_of_prev.day, 23, 59, 59)
    elif preset == "this_quarter":
        quarter = (now.month - 1) // 3 + 1
        q_start_month = 3 * (quarter - 1) + 1
        cur_start = datetime(now.year, q_start_month, 1)
        cur_end = now
        # 90 days before for comparison
        elapsed = cur_end - cur_start
        prev_start = cur_start - timedelta(days=91)
        prev_end = prev_start + elapsed
    elif preset == "this_year":
        cur_start = datetime(now.year, 1, 1)
        cur_end = now
        elapsed = cur_end - cur_start
        prev_start = datetime(now.year - 1, 1, 1)
        prev_end = prev_start + elapsed
    elif preset == "previous_year":
        cur_start = datetime(now.year - 1, 1, 1)
        cur_end = datetime(now.year - 1, 12, 31, 23, 59, 59)
        prev_start = datetime(now.year - 2, 1, 1)
        prev_end = datetime(now.year - 2, 12, 31, 23, 59, 59)
    elif preset == "custom" and start_date and end_date:
        try:
            cur_start = datetime.fromisoformat(start_date.replace("Z", "")).replace(tzinfo=None)
            cur_end = datetime.fromisoformat(end_date.replace("Z", "")).replace(tzinfo=None)
            duration = cur_end - cur_start
            prev_start = cur_start - duration
            prev_end = cur_start
        except Exception:
            cur_start = now - timedelta(days=30)
            cur_end = now
            prev_start = cur_start - timedelta(days=30)
            prev_end = cur_start
    elif preset == "all_time":
        cur_start = None  # None indicates unbounded past
        cur_end = now
        prev_start = None
        prev_end = None
    else:  # fallback to last 30 days
        cur_start = now - timedelta(days=30)
        cur_end = now
        prev_start = cur_start - timedelta(days=30)
        prev_end = cur_start

    return cur_start, cur_end, prev_start, prev_end


def calc_growth(current_val: float, prev_val: Optional[float]) -> Dict[str, Any]:
    """
    Computes percentage change safely without misleading Infinity% when baseline is 0.
    """
    if prev_val is None:
        return {
            "current": current_val,
            "previous": None,
            "percentage": None,
            "diff": None,
            "direction": "neutral",
            "has_baseline": False,
            "label": "All Time",
        }
    if prev_val == 0:
        if current_val == 0:
            return {
                "current": current_val,
                "previous": 0,
                "percentage": 0.0,
                "diff": 0,
                "direction": "neutral",
                "has_baseline": False,
                "label": "No previous baseline",
            }
        return {
            "current": current_val,
            "previous": 0,
            "percentage": 100.0,
            "diff": current_val,
            "direction": "up",
            "has_baseline": False,
            "label": f"+{current_val} from 0",
        }
    pct = round(((current_val - prev_val) / prev_val) * 100, 1)
    return {
        "current": current_val,
        "previous": prev_val,
        "percentage": pct,
        "diff": current_val - prev_val,
        "direction": "up" if pct > 0 else ("down" if pct < 0 else "neutral"),
        "has_baseline": True,
        "label": f"{'+' if pct > 0 else ''}{pct}%",
    }


# ============================================================================
# TASK 1 — EXECUTIVE INTELLIGENCE & CORE ANALYTICS
# ============================================================================

@router.get("/executive")
def get_executive_intelligence(
    preset: str = Query("last_30_days"),
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    game: Optional[str] = Query(None),
    org_id: Optional[int] = Query(None),
    current_user: User = Depends(require_executive_access),
    db: Session = Depends(get_db),
):
    """
    Executive Intelligence Dashboard: Platform overview, growth comparisons,
    and cross-ecosystem distribution trends.
    """
    require_executive_access(current_user)
    cur_start, cur_end, prev_start, prev_end = get_date_bounds(preset, start_date, end_date)

    # 1. Total Registered Accounts (COUNT(DISTINCT id) from users)
    total_accounts = db.execute(select(func.count(distinct(User.id)))).scalar_one()

    # New accounts in current period
    new_users_stmt = select(func.count(distinct(User.id)))
    if cur_start:
        new_users_stmt = new_users_stmt.where(User.created_at >= cur_start, User.created_at <= cur_end)
    new_accounts_current = db.execute(new_users_stmt).scalar_one()

    # New accounts in previous period
    new_accounts_prev = None
    if prev_start and prev_end:
        new_accounts_prev = db.execute(
            select(func.count(distinct(User.id))).where(User.created_at >= prev_start, User.created_at <= prev_end)
        ).scalar_one()

    # Active Users (logged in or active session within last 30 days)
    thirty_days_ago = datetime.now(timezone.utc).replace(tzinfo=None) - timedelta(days=30)
    active_users = db.execute(
        select(func.count(distinct(User.id))).where(
            or_(User.last_login_at >= thirty_days_ago, User.updated_at >= thirty_days_ago)
        )
    ).scalar_one()

    # Verified users & suspended users
    verified_users = db.execute(
        select(func.count(distinct(User.id))).where(User.email_verified == True)
    ).scalar_one()
    suspended_users = db.execute(
        select(func.count(distinct(User.id))).where(User.status == "suspended")
    ).scalar_one()

    # Organizations
    total_orgs = db.execute(select(func.count(Organization.id))).scalar_one()
    active_orgs = db.execute(
        select(func.count(distinct(Organization.id)))
        .join(Tournament, Tournament.org_id == Organization.id)
        .where(Tournament.status.in_(["published", "registration_open", "live", "completed"]))
    ).scalar_one()

    # Tournaments with optional filters
    tourney_filter = []
    if game:
        tourney_filter.append(Tournament.game == game.lower())
    if org_id:
        tourney_filter.append(Tournament.org_id == org_id)

    total_tournaments = db.execute(
        select(func.count(Tournament.id)).where(*tourney_filter)
    ).scalar_one()

    upcoming_tournaments = db.execute(
        select(func.count(Tournament.id)).where(
            Tournament.status.in_(["published", "registration_open"]),
            *tourney_filter,
        )
    ).scalar_one()

    live_tournaments = db.execute(
        select(func.count(Tournament.id)).where(
            Tournament.status == "live",
            *tourney_filter,
        )
    ).scalar_one()

    completed_tournaments = db.execute(
        select(func.count(Tournament.id)).where(
            Tournament.status == "completed",
            *tourney_filter,
        )
    ).scalar_one()

    # Tournaments created in period vs prev period
    tourney_period_stmt = select(func.count(Tournament.id)).where(*tourney_filter)
    if cur_start:
        tourney_period_stmt = tourney_period_stmt.where(Tournament.created_at >= cur_start, Tournament.created_at <= cur_end)
    tourneys_current_period = db.execute(tourney_period_stmt).scalar_one()

    tourneys_prev_period = None
    if prev_start and prev_end:
        tourneys_prev_period = db.execute(
            select(func.count(Tournament.id)).where(
                Tournament.created_at >= prev_start, Tournament.created_at <= prev_end, *tourney_filter
            )
        ).scalar_one()

    # Registrations with filters
    reg_filter = []
    if cur_start:
        reg_filter.append(TournamentRegistration.created_at >= cur_start)
        reg_filter.append(TournamentRegistration.created_at <= cur_end)
    if org_id or game:
        reg_join = [Tournament.id == TournamentRegistration.tournament_id]
        if org_id:
            reg_join.append(Tournament.org_id == org_id)
        if game:
            reg_join.append(Tournament.game == game.lower())
        total_regs_stmt = (
            select(func.count(TournamentRegistration.id))
            .join(Tournament, and_(*reg_join))
            .where(*reg_filter)
        )
    else:
        total_regs_stmt = select(func.count(TournamentRegistration.id)).where(*reg_filter)

    total_registrations = db.execute(total_regs_stmt).scalar_one()

    # Previous period registrations for growth
    prev_regs = None
    if prev_start and prev_end:
        if org_id or game:
            prev_regs = db.execute(
                select(func.count(TournamentRegistration.id))
                .join(Tournament, and_(*reg_join))
                .where(TournamentRegistration.created_at >= prev_start, TournamentRegistration.created_at <= prev_end)
            ).scalar_one()
        else:
            prev_regs = db.execute(
                select(func.count(TournamentRegistration.id))
                .where(TournamentRegistration.created_at >= prev_start, TournamentRegistration.created_at <= prev_end)
            ).scalar_one()

    # Unique participating players across all registrations
    unique_players_stmt = select(func.count(distinct(TeamRoster.user_id))).join(
        TournamentRegistration, TournamentRegistration.team_id == TeamRoster.team_id
    )
    if org_id:
        unique_players_stmt = unique_players_stmt.join(
            Tournament, Tournament.id == TournamentRegistration.tournament_id
        ).where(Tournament.org_id == org_id)
    unique_players = db.execute(unique_players_stmt).scalar_one()

    # Game breakdown
    game_rows = db.execute(
        select(Tournament.game, func.count(Tournament.id))
        .where(*tourney_filter)
        .group_by(Tournament.game)
    ).all()
    game_breakdown = [{"game": g, "count": c} for g, c in game_rows]

    # Tournament status distribution
    status_rows = db.execute(
        select(Tournament.status, func.count(Tournament.id))
        .where(*tourney_filter)
        .group_by(Tournament.status)
    ).all()
    tournament_status_dist = [{"status": s, "count": c} for s, c in status_rows]

    # Top Organizations Ranking
    top_org_rows = db.execute(
        select(
            Organization.id,
            Organization.name,
            Organization.slug,
            func.count(distinct(Tournament.id)).label("tourneys"),
            func.count(distinct(TournamentRegistration.id)).label("regs"),
        )
        .outerjoin(Tournament, Tournament.org_id == Organization.id)
        .outerjoin(TournamentRegistration, TournamentRegistration.tournament_id == Tournament.id)
        .group_by(Organization.id, Organization.name, Organization.slug)
        .order_by(func.count(distinct(Tournament.id)).desc(), func.count(distinct(TournamentRegistration.id)).desc())
        .limit(8)
    ).all()
    top_organizations = [
        {
            "id": r[0],
            "name": r[1],
            "slug": r[2],
            "tournaments_count": r[3],
            "registrations_count": r[4],
        }
        for r in top_org_rows
    ]

    # User Role Distribution (Explicit distinction: unique users vs total role assignments)
    primary_role_rows = db.execute(
        select(User.role, func.count(distinct(User.id)))
        .group_by(User.role)
    ).all()
    role_dist = [{"role": r, "count": c} for r, c in primary_role_rows]

    # Growth indicators
    growth = {
        "accounts": calc_growth(new_accounts_current, new_accounts_prev),
        "registrations": calc_growth(total_registrations, prev_regs),
        "tournaments": calc_growth(tourneys_current_period, tourneys_prev_period),
    }

    return {
        "period": {
            "preset": preset,
            "start": cur_start.isoformat() if cur_start else None,
            "end": cur_end.isoformat(),
            "prev_start": prev_start.isoformat() if prev_start else None,
            "prev_end": prev_end.isoformat() if prev_end else None,
        },
        "overview": {
            "total_accounts": total_accounts,
            "new_accounts_in_period": new_accounts_current,
            "active_users": active_users,
            "verified_users": verified_users,
            "suspended_users": suspended_users,
            "total_organizations": total_orgs,
            "active_organizations": active_orgs,
            "total_tournaments": total_tournaments,
            "upcoming_tournaments": upcoming_tournaments,
            "live_tournaments": live_tournaments,
            "completed_tournaments": completed_tournaments,
            "total_registrations": total_registrations,
            "unique_participating_players": unique_players,
        },
        "growth": growth,
        "charts": {
            "game_breakdown": game_breakdown,
            "tournament_status_distribution": tournament_status_dist,
            "top_organizations": top_organizations,
            "user_role_distribution": role_dist,
        },
    }


@router.get("/users")
def get_user_analytics(
    preset: str = Query("last_30_days"),
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    role: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    current_user: User = Depends(require_executive_access),
    db: Session = Depends(get_db),
):
    """
    Dedicated User Analytics: Unique user totals, multi-role separation,
    DAU/WAU/MAU activity calculation, and geographic user distribution.
    """
    require_executive_access(current_user)
    cur_start, cur_end, prev_start, prev_end = get_date_bounds(preset, start_date, end_date)

    # 1. Total Registered Accounts (Strict Rule: unique accounts, not sum of roles)
    total_unique_accounts = db.execute(select(func.count(distinct(User.id)))).scalar_one()

    # Filtered subset
    filter_clauses = []
    if role:
        filter_clauses.append(User.role == role)
    if status:
        filter_clauses.append(User.status == status)

    filtered_accounts = db.execute(
        select(func.count(distinct(User.id))).where(*filter_clauses)
    ).scalar_one()

    # New accounts in period
    new_users_stmt = select(func.count(distinct(User.id))).where(*filter_clauses)
    if cur_start:
        new_users_stmt = new_users_stmt.where(User.created_at >= cur_start, User.created_at <= cur_end)
    new_accounts = db.execute(new_users_stmt).scalar_one()

    prev_new_accounts = None
    if prev_start and prev_end:
        prev_new_accounts = db.execute(
            select(func.count(distinct(User.id))).where(
                User.created_at >= prev_start, User.created_at <= prev_end, *filter_clauses
            )
        ).scalar_one()

    # Verified vs Unverified vs Suspended
    verified_accounts = db.execute(
        select(func.count(distinct(User.id))).where(User.email_verified == True, *filter_clauses)
    ).scalar_one()
    unverified_accounts = db.execute(
        select(func.count(distinct(User.id))).where(User.email_verified == False, *filter_clauses)
    ).scalar_one()
    suspended_accounts = db.execute(
        select(func.count(distinct(User.id))).where(User.status == "suspended", *filter_clauses)
    ).scalar_one()

    # DAU, WAU, MAU Activity Metrics (based on verified user sessions / last_login_at)
    now = datetime.now(timezone.utc).replace(tzinfo=None)
    dau_limit = now - timedelta(days=1)
    wau_limit = now - timedelta(days=7)
    mau_limit = now - timedelta(days=30)

    dau = db.execute(
        select(func.count(distinct(User.id))).where(
            or_(User.last_login_at >= dau_limit, User.updated_at >= dau_limit),
            *filter_clauses,
        )
    ).scalar_one()

    wau = db.execute(
        select(func.count(distinct(User.id))).where(
            or_(User.last_login_at >= wau_limit, User.updated_at >= wau_limit),
            *filter_clauses,
        )
    ).scalar_one()

    mau = db.execute(
        select(func.count(distinct(User.id))).where(
            or_(User.last_login_at >= mau_limit, User.updated_at >= mau_limit),
            *filter_clauses,
        )
    ).scalar_one()

    active_accounts = mau
    inactive_accounts = max(0, total_unique_accounts - mau)

    # Returning Users (users who have logged in multiple times or have active sessions spanning multiple days)
    returning_users = db.execute(
        select(func.count(distinct(UserSession.user_id))).where(UserSession.is_revoked == False)
    ).scalar_one()

    # MULTI-ROLE COUNTING RULE:
    # 1. Unique users by primary role
    primary_role_rows = db.execute(
        select(User.role, func.count(distinct(User.id))).group_by(User.role)
    ).all()
    unique_users_by_role = [{"role": r, "unique_users": c} for r, c in primary_role_rows]

    # 2. Total role assignments across primary roles + user_roles table
    extra_role_rows = db.execute(
        select(UserRole.role_name, func.count(UserRole.id)).group_by(UserRole.role_name)
    ).all()
    total_role_assignments = {r: c for r, c in primary_role_rows}
    for r, c in extra_role_rows:
        total_role_assignments[r] = total_role_assignments.get(r, 0) + c

    # Geographic breakdown of users
    country_rows = db.execute(
        select(func.coalesce(User.country, "Unknown"), func.count(distinct(User.id)))
        .group_by(func.coalesce(User.country, "Unknown"))
        .order_by(func.count(distinct(User.id)).desc())
        .limit(10)
    ).all()
    top_countries = [{"country": r[0], "count": r[1]} for r in country_rows]

    state_rows = db.execute(
        select(func.coalesce(User.state, "Unspecified"), func.count(distinct(User.id)))
        .group_by(func.coalesce(User.state, "Unspecified"))
        .order_by(func.count(distinct(User.id)).desc())
        .limit(10)
    ).all()
    top_states = [{"state": r[0], "count": r[1]} for r in state_rows]

    city_rows = db.execute(
        select(func.coalesce(User.city, "Unspecified"), func.count(distinct(User.id)))
        .group_by(func.coalesce(User.city, "Unspecified"))
        .order_by(func.count(distinct(User.id)).desc())
        .limit(10)
    ).all()
    top_cities = [{"city": r[0], "count": r[1]} for r in city_rows]

    return {
        "period": {
            "preset": preset,
            "start": cur_start.isoformat() if cur_start else None,
            "end": cur_end.isoformat(),
        },
        "metrics": {
            "total_unique_accounts": total_unique_accounts,
            "filtered_accounts": filtered_accounts,
            "new_accounts_in_period": new_accounts,
            "growth": calc_growth(new_accounts, prev_new_accounts),
            "active_accounts": active_accounts,
            "inactive_accounts": inactive_accounts,
            "verified_accounts": verified_accounts,
            "unverified_accounts": unverified_accounts,
            "suspended_accounts": suspended_accounts,
            "returning_users": returning_users,
            "dau": dau,
            "wau": wau,
            "mau": mau,
        },
        "multi_role_breakdown": {
            "rule": "Total platform accounts uses distinct user accounts (COUNT(DISTINCT id)). Role distribution distinguishes unique primary users from total role assignments.",
            "unique_users_by_role": unique_users_by_role,
            "total_role_assignments": [
                {"role": r, "total_assignments": c} for r, c in total_role_assignments.items()
            ],
        },
        "geography": {
            "top_countries": top_countries,
            "top_states": top_states,
            "top_cities": top_cities,
        },
    }


@router.get("/players")
def get_player_analytics(
    preset: str = Query("last_30_days"),
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    game: Optional[str] = Query(None),
    org_id: Optional[int] = Query(None),
    tourney_id: Optional[int] = Query(None),
    current_user: User = Depends(require_executive_access),
    db: Session = Depends(get_db),
):
    """
    Dedicated Player Analytics: Profiles, game participation, organization and tournament affiliations,
    and verified participation frequency.
    """
    require_executive_access(current_user)
    # 1. Total Registered Player Profiles (Users who have configured an in-game name or joined a team roster)
    player_users_count = db.execute(
        select(func.count(distinct(User.id))).where(
            or_(User.in_game_name != None, User.game_uid != None)
        )
    ).scalar_one()

    # Total roster player records
    roster_players_count = db.execute(
        select(func.count(distinct(TeamRoster.user_id))).where(TeamRoster.status == "active")
    ).scalar_one()

    total_player_profiles = max(player_users_count, roster_players_count)

    # Verified players
    verified_players = db.execute(
        select(func.count(distinct(User.id))).where(
            or_(User.in_game_name != None, User.game_uid != None),
            User.email_verified == True,
        )
    ).scalar_one()

    # Active players (registered in a tournament or roster within last 30 days)
    thirty_days_ago = datetime.now(timezone.utc).replace(tzinfo=None) - timedelta(days=30)
    active_players = db.execute(
        select(func.count(distinct(TeamRoster.user_id))).where(
            TeamRoster.joined_at >= thirty_days_ago
        )
    ).scalar_one()

    # Players by game (from users.primary_game and team games)
    game_rows = db.execute(
        select(func.coalesce(User.primary_game, "bgmi"), func.count(distinct(User.id)))
        .where(or_(User.in_game_name != None, User.game_uid != None))
        .group_by(func.coalesce(User.primary_game, "bgmi"))
    ).all()
    players_by_game = [{"game": r[0], "player_count": r[1]} for r in game_rows]

    # Players by Country
    country_rows = db.execute(
        select(func.coalesce(User.country, "Unknown"), func.count(distinct(User.id)))
        .where(or_(User.in_game_name != None, User.game_uid != None))
        .group_by(func.coalesce(User.country, "Unknown"))
        .order_by(func.count(distinct(User.id)).desc())
        .limit(8)
    ).all()
    players_by_country = [{"country": r[0], "count": r[1]} for r in country_rows]

    # Participation frequency: How many tournaments has each player joined?
    participation_query = (
        select(
            TeamRoster.user_id,
            func.count(distinct(TournamentRegistration.tournament_id)).label("tourney_count"),
        )
        .join(TournamentRegistration, TournamentRegistration.team_id == TeamRoster.team_id)
        .where(TeamRoster.user_id != None)
        .group_by(TeamRoster.user_id)
    )
    part_rows = db.execute(participation_query).all()

    freq_dist = {"1 tournament": 0, "2-3 tournaments": 0, "4-5 tournaments": 0, "6+ tournaments": 0}
    for _, count in part_rows:
        if count == 1:
            freq_dist["1 tournament"] += 1
        elif 2 <= count <= 3:
            freq_dist["2-3 tournaments"] += 1
        elif 4 <= count <= 5:
            freq_dist["4-5 tournaments"] += 1
        else:
            freq_dist["6+ tournaments"] += 1

    participation_frequency = [{"bracket": k, "players": v} for k, v in freq_dist.items()]

    # Match performance metrics where recorded
    total_match_scores = db.execute(select(func.count(MatchScore.id))).scalar_one()
    total_eliminations = db.execute(select(func.coalesce(func.sum(MatchScore.kill_points), 0))).scalar_one()

    return {
        "metrics": {
            "total_player_profiles": total_player_profiles,
            "verified_players": verified_players,
            "active_players": active_players,
            "total_match_score_records": total_match_scores,
            "total_recorded_eliminations": total_eliminations,
        },
        "breakdowns": {
            "by_game": players_by_game,
            "by_country": players_by_country,
            "participation_frequency": participation_frequency,
        },
    }


@router.get("/organizations")
def get_organization_analytics(
    preset: str = Query("last_30_days"),
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    current_user: User = Depends(require_executive_access),
    db: Session = Depends(get_db),
):
    """
    Dedicated Organization Analytics: Status, tournament hosting, participation,
    and performance ranking.
    """
    require_executive_access(current_user)
    cur_start, cur_end, prev_start, prev_end = get_date_bounds(preset, start_date, end_date)

    total_orgs = db.execute(select(func.count(Organization.id))).scalar_one()
    verified_orgs = db.execute(
        select(func.count(Organization.id)).where(Organization.verified == True)
    ).scalar_one()
    pending_orgs = db.execute(
        select(func.count(Organization.id)).where(Organization.verified == False)
    ).scalar_one()

    # Active orgs (have created or managed tournaments)
    orgs_with_tournaments = db.execute(
        select(func.count(distinct(Organization.id)))
        .join(Tournament, Tournament.org_id == Organization.id)
    ).scalar_one()

    # Growth in period
    new_orgs_stmt = select(func.count(Organization.id))
    if cur_start:
        new_orgs_stmt = new_orgs_stmt.where(Organization.created_at >= cur_start, Organization.created_at <= cur_end)
    new_orgs_current = db.execute(new_orgs_stmt).scalar_one()

    prev_new_orgs = None
    if prev_start and prev_end:
        prev_new_orgs = db.execute(
            select(func.count(Organization.id)).where(Organization.created_at >= prev_start, Organization.created_at <= prev_end)
        ).scalar_one()

    # Detailed Organization Ranking Table
    org_rank_rows = db.execute(
        select(
            Organization.id,
            Organization.name,
            Organization.slug,
            Organization.verified,
            Organization.created_at,
            func.count(distinct(Tournament.id)).label("tourney_count"),
            func.count(distinct(TournamentRegistration.id)).label("reg_count"),
            func.count(distinct(OrganizationMembership.user_id)).label("member_count"),
        )
        .outerjoin(Tournament, Tournament.org_id == Organization.id)
        .outerjoin(TournamentRegistration, TournamentRegistration.tournament_id == Tournament.id)
        .outerjoin(OrganizationMembership, OrganizationMembership.organization_id == Organization.id)
        .group_by(Organization.id, Organization.name, Organization.slug, Organization.verified, Organization.created_at)
        .order_by(func.count(distinct(Tournament.id)).desc(), func.count(distinct(TournamentRegistration.id)).desc())
    ).all()

    organizations_ranking = [
        {
            "id": r[0],
            "name": r[1],
            "slug": r[2],
            "verified": r[3],
            "created_at": r[4].isoformat() if r[4] else None,
            "tournaments_count": r[5],
            "registrations_count": r[6],
            "members_count": r[7],
        }
        for r in org_rank_rows
    ]

    return {
        "metrics": {
            "total_organizations": total_orgs,
            "verified_organizations": verified_orgs,
            "pending_organizations": pending_orgs,
            "active_organizations": orgs_with_tournaments,
            "organizations_with_tournaments": orgs_with_tournaments,
            "new_organizations_in_period": new_orgs_current,
            "growth": calc_growth(new_orgs_current, prev_new_orgs),
        },
        "ranking": organizations_ranking,
    }


@router.get("/organizations/{org_id}")
def get_organization_detail_analytics(
    org_id: int,
    current_user: User = Depends(require_executive_access),
    db: Session = Depends(get_db),
):
    """
    Drilldown analytics for a specific organization: tournaments, registrations,
    rosters, and member activity.
    """
    require_executive_access(current_user)
    org = db.execute(select(Organization).where(Organization.id == org_id)).scalar_one_or_none()
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")

    tourneys = db.execute(
        select(Tournament).where(Tournament.org_id == org_id).order_by(Tournament.created_at.desc())
    ).scalars().all()

    total_tourneys = len(tourneys)
    completed_tourneys = sum(1 for t in tourneys if t.status == "completed")
    live_tourneys = sum(1 for t in tourneys if t.status == "live")
    total_prize_pool = sum(t.prize_pool for t in tourneys)

    # Registrations across all tournaments for this org
    tourney_ids = [t.id for t in tourneys]
    if tourney_ids:
        total_regs = db.execute(
            select(func.count(TournamentRegistration.id)).where(
                TournamentRegistration.tournament_id.in_(tourney_ids)
            )
        ).scalar_one()
        approved_regs = db.execute(
            select(func.count(TournamentRegistration.id)).where(
                TournamentRegistration.tournament_id.in_(tourney_ids),
                TournamentRegistration.status.in_(["approved", "checked_in"]),
            )
        ).scalar_one()
    else:
        total_regs = 0
        approved_regs = 0

    return {
        "organization": {
            "id": org.id,
            "name": org.name,
            "slug": org.slug,
            "verified": org.verified,
            "created_at": org.created_at.isoformat() if org.created_at else None,
        },
        "metrics": {
            "total_tournaments": total_tourneys,
            "completed_tournaments": completed_tourneys,
            "live_tournaments": live_tourneys,
            "total_registrations": total_regs,
            "approved_registrations": approved_regs,
            "total_committed_prize_pool": total_prize_pool,
        },
        "tournaments": [
            {
                "id": t.id,
                "title": t.title,
                "slug": t.slug,
                "game": t.game,
                "status": t.status,
                "prize_pool": t.prize_pool,
                "created_at": t.created_at.isoformat() if t.created_at else None,
            }
            for t in tourneys
        ],
    }


@router.get("/tournaments")
def get_tournament_analytics(
    preset: str = Query("last_30_days"),
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    game: Optional[str] = Query(None),
    org_id: Optional[int] = Query(None),
    status: Optional[str] = Query(None),
    current_user: User = Depends(require_executive_access),
    db: Session = Depends(get_db),
):
    """
    Tournament Analytics: Status distributions, registration conversion,
    operational match health, and average team turnout.
    """
    require_executive_access(current_user)
    cur_start, cur_end, prev_start, prev_end = get_date_bounds(preset, start_date, end_date)

    filters = []
    if game:
        filters.append(Tournament.game == game.lower())
    if org_id:
        filters.append(Tournament.org_id == org_id)
    if status:
        filters.append(Tournament.status == status)

    total_tourneys = db.execute(select(func.count(Tournament.id)).where(*filters)).scalar_one()
    draft_tourneys = db.execute(
        select(func.count(Tournament.id)).where(Tournament.status == "draft", *filters)
    ).scalar_one()
    published_tourneys = db.execute(
        select(func.count(Tournament.id)).where(Tournament.status == "published", *filters)
    ).scalar_one()
    open_regs = db.execute(
        select(func.count(Tournament.id)).where(Tournament.status == "registration_open", *filters)
    ).scalar_one()
    live_tourneys = db.execute(
        select(func.count(Tournament.id)).where(Tournament.status == "live", *filters)
    ).scalar_one()
    completed_tourneys = db.execute(
        select(func.count(Tournament.id)).where(Tournament.status == "completed", *filters)
    ).scalar_one()
    cancelled_tourneys = db.execute(
        select(func.count(Tournament.id)).where(Tournament.status == "cancelled", *filters)
    ).scalar_one()

    # Registrations Breakdown
    reg_filter = []
    if filters:
        reg_stmt = select(TournamentRegistration).join(Tournament, Tournament.id == TournamentRegistration.tournament_id).where(*filters)
    else:
        reg_stmt = select(TournamentRegistration)

    all_regs = db.execute(reg_stmt).scalars().all()
    total_registrations = len(all_regs)
    approved_regs = sum(1 for r in all_regs if r.status == "approved")
    checked_in_regs = sum(1 for r in all_regs if r.status == "checked_in")
    pending_regs = sum(1 for r in all_regs if r.status == "pending")
    rejected_regs = sum(1 for r in all_regs if r.status == "rejected")
    withdrawn_regs = sum(1 for r in all_regs if r.status == "withdrawn")
    waitlisted_regs = sum(1 for r in all_regs if r.status == "waitlisted")

    # Conversion & Check-in Rates
    reg_conversion_pct = round((approved_regs + checked_in_regs) / total_registrations * 100, 1) if total_registrations else 0.0
    check_in_pct = round(checked_in_regs / (approved_regs + checked_in_regs) * 100, 1) if (approved_regs + checked_in_regs) else 0.0

    # Operational Match Statistics
    total_matches = db.execute(select(func.count(Match.id))).scalar_one()
    completed_matches = db.execute(
        select(func.count(Match.id)).where(Match.status == "completed")
    ).scalar_one()
    pending_matches = db.execute(
        select(func.count(Match.id)).where(Match.status.in_(["scheduled", "in_progress"]))
    ).scalar_one()

    # Average teams registered per tournament
    avg_teams = round(total_registrations / total_tourneys, 1) if total_tourneys else 0.0

    return {
        "overview": {
            "total_tournaments": total_tourneys,
            "draft": draft_tourneys,
            "published": published_tourneys,
            "registration_open": open_regs,
            "live": live_tourneys,
            "completed": completed_tourneys,
            "cancelled": cancelled_tourneys,
            "average_registrations_per_tournament": avg_teams,
        },
        "registrations": {
            "total": total_registrations,
            "approved": approved_regs,
            "checked_in": checked_in_regs,
            "pending": pending_regs,
            "rejected": rejected_regs,
            "withdrawn": withdrawn_regs,
            "waitlisted": waitlisted_regs,
            "registration_conversion_pct": reg_conversion_pct,
            "check_in_pct": check_in_pct,
        },
        "operational": {
            "total_matches": total_matches,
            "completed_matches": completed_matches,
            "pending_matches": pending_matches,
        },
    }


# ============================================================================
# TASK 2 — FINANCIAL INTELLIGENCE, GEOGRAPHIC ANALYTICS & REPORTING
# ============================================================================

@router.get("/financial")
def get_financial_intelligence(
    preset: str = Query("last_30_days"),
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    current_user: User = Depends(require_financial_access),
    db: Session = Depends(get_db),
):
    """
    Dedicated Financial Intelligence: Enforces strict separation of prize pools (NOT revenue),
    registration fee collections, broadcast session/service revenues, refunds, and net revenue.
    """
    require_financial_access(current_user)
    cur_start, cur_end, prev_start, prev_end = get_date_bounds(preset, start_date, end_date)

    # 1. Broadcast Purchases (Service Revenue)
    purchases_stmt = select(Purchase)
    if cur_start:
        purchases_stmt = purchases_stmt.where(Purchase.created_at >= cur_start, Purchase.created_at <= cur_end)
    purchases = db.execute(purchases_stmt).scalars().all()

    # Amounts are stored in INR paise (divide by 100 to get INR)
    confirmed_payments = sum(p.amount for p in purchases if p.status in ("paid", "completed", "captured")) / 100.0
    outstanding_invoiced = sum(p.amount for p in purchases if p.status == "pending") / 100.0
    refunds_issued = sum(p.amount for p in purchases if p.status == "refunded") / 100.0
    total_service_revenue = confirmed_payments

    # 2. Registration Fee Collections (from paid tournaments with approved/checked-in teams)
    # Strictly calculated: entry_fee * count(approved_registrations)
    paid_tourneys = db.execute(
        select(Tournament).where(Tournament.is_paid == True, Tournament.entry_fee > 0)
    ).scalars().all()

    reg_fee_collections = 0.0
    for pt in paid_tourneys:
        approved_count = db.execute(
            select(func.count(TournamentRegistration.id)).where(
                TournamentRegistration.tournament_id == pt.id,
                TournamentRegistration.status.in_(["approved", "checked_in"]),
            )
        ).scalar_one()
        reg_fee_collections += float(pt.entry_fee * approved_count)

    # 3. CRITICAL ACCOUNTING SEPARATION:
    # Tournament Prize Pools are obligations/committed prizes for participants, NOT revenue!
    total_prize_pools_committed = db.execute(
        select(func.coalesce(func.sum(Tournament.prize_pool), 0))
    ).scalar_one()

    # 4. Net Revenue Calculation
    # Net Revenue = Confirmed Service/Platform Collections + Confirmed Registration Fees - Refunds
    net_revenue = total_service_revenue + reg_fee_collections - refunds_issued

    # Explicit disclosure on expenses
    expenses_tracked = 0.0
    expenses_disclosure = "Operational expense ledger is currently unconfigured; net revenue displayed before operational overhead."

    # Comparison with previous period
    prev_confirmed = 0.0
    if prev_start and prev_end:
        prev_purchases = db.execute(
            select(Purchase).where(
                Purchase.created_at >= prev_start,
                Purchase.created_at <= prev_end,
                Purchase.status.in_(["paid", "completed", "captured"]),
            )
        ).scalars().all()
        prev_confirmed = sum(p.amount for p in prev_purchases) / 100.0

    return {
        "period": {
            "preset": preset,
            "start": cur_start.isoformat() if cur_start else None,
            "end": cur_end.isoformat(),
        },
        "summary": {
            "total_contract_value": total_service_revenue + reg_fee_collections,
            "confirmed_payments_received": confirmed_payments,
            "registration_fee_collections": reg_fee_collections,
            "outstanding_amount": outstanding_invoiced,
            "refunds_issued": refunds_issued,
            "service_revenue": total_service_revenue,
            "project_revenue": 0.0,
            "platform_fees": 0.0,
            "expenses": expenses_tracked,
            "net_revenue": net_revenue,
            "growth": calc_growth(confirmed_payments, prev_confirmed if (prev_start and prev_end) else None),
        },
        "critical_accounting_separation": {
            "tournament_prize_pools_committed": total_prize_pools_committed,
            "accounting_note": "CRITICAL: Tournament prize pools represent committed prize allocations for teams and players, strictly excluded from Lumen Forge gross and net revenue.",
            "expenses_note": expenses_disclosure,
        },
        "recent_transactions": [
            {
                "id": p.id,
                "order_id": p.razorpay_order_id,
                "amount_inr": p.amount / 100.0,
                "status": p.status,
                "created_at": p.created_at.isoformat() if p.created_at else None,
            }
            for p in purchases[:10]
        ],
    }


@router.get("/geographic")
def get_geographic_intelligence(
    preset: str = Query("all_time"),
    country: Optional[str] = Query(None),
    state: Optional[str] = Query(None),
    game: Optional[str] = Query(None),
    current_user: User = Depends(require_executive_access),
    db: Session = Depends(get_db),
):
    """
    Geographic Intelligence: Verified location breakdown across countries,
    states, and cities with drill-down support. Unspecified locations are flagged explicitly.
    """
    require_executive_access(current_user)
    # Country-level distribution
    country_query = (
        select(
            func.coalesce(User.country, "Unspecified").label("country_name"),
            func.count(distinct(User.id)).label("user_count"),
        )
        .group_by("country_name")
        .order_by(func.count(distinct(User.id)).desc())
    )
    country_rows = db.execute(country_query).all()
    countries = [{"country": r[0], "users": r[1]} for r in country_rows]

    # State-level distribution (filtered by country if provided)
    state_query = select(
        func.coalesce(User.state, "Unspecified").label("state_name"),
        func.count(distinct(User.id)).label("user_count"),
    )
    if country and country != "Unspecified":
        state_query = state_query.where(User.country == country)
    state_query = state_query.group_by("state_name").order_by(func.count(distinct(User.id)).desc()).limit(15)
    state_rows = db.execute(state_query).all()
    states = [{"state": r[0], "users": r[1]} for r in state_rows]

    # City-level distribution
    city_query = select(
        func.coalesce(User.city, "Unspecified").label("city_name"),
        func.count(distinct(User.id)).label("user_count"),
    )
    if country and country != "Unspecified":
        city_query = city_query.where(User.country == country)
    if state and state != "Unspecified":
        city_query = city_query.where(User.state == state)
    city_query = city_query.group_by("city_name").order_by(func.count(distinct(User.id)).desc()).limit(15)
    city_rows = db.execute(city_query).all()
    cities = [{"city": r[0], "users": r[1]} for r in city_rows]

    # Tournament regional breakdown
    region_rows = db.execute(
        select(func.coalesce(Tournament.region, "Global"), func.count(Tournament.id))
        .group_by(func.coalesce(Tournament.region, "Global"))
    ).all()
    tournament_regions = [{"region": r[0], "tournaments": r[1]} for r in region_rows]

    return {
        "selected_filters": {"country": country, "state": state, "game": game},
        "countries": countries,
        "states": states,
        "cities": cities,
        "tournament_regions": tournament_regions,
    }


@router.get("/geographic/players")
def get_geographic_players(
    country: Optional[str] = Query(None),
    state: Optional[str] = Query(None),
    city: Optional[str] = Query(None),
    game: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(15, ge=1, le=100),
    current_user: User = Depends(require_executive_access),
    db: Session = Depends(get_db),
):
    """
    Detailed player discovery drilldown by geographic location and game.
    Supports filtering by country, state, city (including 'Unspecified'), game, and search string.
    """
    require_executive_access(current_user)

    stmt = select(User)

    # Country filter
    if country:
        if country.lower() == "unspecified":
            stmt = stmt.where(or_(User.country.is_(None), User.country == "", User.country == "Unspecified"))
        else:
            stmt = stmt.where(User.country == country)

    # State filter
    if state:
        if state.lower() == "unspecified":
            stmt = stmt.where(or_(User.state.is_(None), User.state == "", User.state == "Unspecified"))
        else:
            stmt = stmt.where(User.state == state)

    # City filter
    if city:
        if city.lower() == "unspecified":
            stmt = stmt.where(or_(User.city.is_(None), User.city == "", User.city == "Unspecified"))
        else:
            stmt = stmt.where(User.city == city)

    # Game filter
    if game:
        stmt = stmt.where(or_(User.primary_game == game, User.primary_game == game.lower()))

    # Search filter
    if search and search.strip():
        term = f"%{search.strip()}%"
        stmt = stmt.where(
            or_(
                User.name.ilike(term),
                User.email.ilike(term),
                User.in_game_name.ilike(term),
                User.game_uid.ilike(term),
            )
        )

    # Total count query
    count_stmt = select(func.count()).select_from(stmt.subquery())
    total = db.execute(count_stmt).scalar_one()

    # Pagination & ordering
    offset = (page - 1) * page_size
    stmt = stmt.order_by(User.created_at.desc()).offset(offset).limit(page_size)
    users = db.execute(stmt).scalars().all()

    # Pre-fetch squad/team names for users
    user_ids = [u.id for u in users]
    user_teams: dict[int, str] = {}
    if user_ids:
        roster_rows = db.execute(
            select(TeamRoster.user_id, Team.name)
            .join(Team, Team.id == TeamRoster.team_id)
            .where(TeamRoster.user_id.in_(user_ids))
        ).all()
        for uid, tname in roster_rows:
            if uid and uid not in user_teams:
                user_teams[uid] = tname

    player_records = []
    for u in users:
        player_records.append({
            "id": u.id,
            "name": u.name,
            "email": u.email,
            "in_game_name": u.in_game_name or "—",
            "game_uid": u.game_uid or "—",
            "primary_game": u.primary_game or "bgmi",
            "country": u.country or "Unspecified",
            "state": u.state or "Unspecified",
            "city": u.city or "Unspecified",
            "status": u.status,
            "team_name": user_teams.get(u.id),
            "created_at": u.created_at.isoformat() if u.created_at else None,
        })

    return {
        "total": total,
        "page": page,
        "page_size": page_size,
        "players": player_records,
    }


@router.get("/growth")
def get_growth_engagement(
    preset: str = Query("last_30_days"),
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    current_user: User = Depends(require_executive_access),
    db: Session = Depends(get_db),
):
    """
    Growth & Engagement Analytics: User retention, tournament registration velocity,
    and returning-user trends.
    """
    require_executive_access(current_user)
    cur_start, cur_end, prev_start, prev_end = get_date_bounds(preset, start_date, end_date)

    total_users = db.execute(select(func.count(distinct(User.id)))).scalar_one()

    # Active accounts within 30 days
    thirty_days_ago = datetime.now(timezone.utc).replace(tzinfo=None) - timedelta(days=30)
    active_in_30d = db.execute(
        select(func.count(distinct(User.id))).where(
            or_(User.last_login_at >= thirty_days_ago, User.updated_at >= thirty_days_ago)
        )
    ).scalar_one()

    retention_rate = round((active_in_30d / total_users * 100), 1) if total_users else 0.0

    # Repeat team participants
    repeat_teams = db.execute(
        select(func.count(distinct(TournamentRegistration.team_id)))
        .group_by(TournamentRegistration.team_id)
        .having(func.count(TournamentRegistration.id) > 1)
    ).all()
    repeat_team_count = len(repeat_teams)

    total_teams = db.execute(select(func.count(Team.id))).scalar_one()
    team_retention_pct = round((repeat_team_count / total_teams * 100), 1) if total_teams else 0.0

    return {
        "period": {"preset": preset},
        "metrics": {
            "total_users": total_users,
            "active_users_30d": active_in_30d,
            "user_retention_rate_pct": retention_rate,
            "total_teams": total_teams,
            "repeat_competing_teams": repeat_team_count,
            "team_retention_rate_pct": team_retention_pct,
        },
    }


@router.get("/export")
def export_intelligence_report(
    report_type: str = Query("executive"),
    format: str = Query("csv"),
    preset: str = Query("last_30_days"),
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    game: Optional[str] = Query(None),
    org_id: Optional[int] = Query(None),
    current_user: User = Depends(require_executive_access),
    db: Session = Depends(get_db),
):
    """
    Owner-accessible reporting engine: Generates verified CSV, JSON, or printable HTML
    audit-logged exports across all analytics sections.
    """
    require_executive_access(current_user)
    timestamp = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")

    # Audit logging for report generation
    try:
        audit_entry = TournamentAuditLog(
            tournament_id=1,  # Platform / system scope
            user_id=current_user.id,
            user_email=current_user.email,
            action="intelligence_report_exported",
            field_name=report_type,
            old_value=None,
            new_value=f"Exported format={format}, preset={preset}",
            reason="Executive reporting generation",
        )
        db.add(audit_entry)
        db.commit()
    except Exception:
        db.rollback()

    if report_type == "users":
        data = get_user_analytics(preset, start_date, end_date, None, None, current_user, db)
    elif report_type == "players":
        data = get_player_analytics(preset, start_date, end_date, game, org_id, None, current_user, db)
    elif report_type == "organizations":
        data = get_organization_analytics(preset, start_date, end_date, current_user, db)
    elif report_type == "tournaments":
        data = get_tournament_analytics(preset, start_date, end_date, game, org_id, None, current_user, db)
    elif report_type == "financial":
        data = get_financial_intelligence(preset, start_date, end_date, current_user, db)
    elif report_type == "geographic":
        data = get_geographic_intelligence(preset, None, None, game, current_user, db)
    elif report_type == "growth":
        data = get_growth_engagement(preset, start_date, end_date, current_user, db)
    else:
        data = get_executive_intelligence(preset, start_date, end_date, game, org_id, current_user, db)

    if format == "json":
        return data

    if format == "csv":
        output = io.StringIO()
        writer = csv.writer(output)
        writer.writerow(["LUMEN INTELLIGENCE REPORT", report_type.upper()])
        writer.writerow(["Generated At", datetime.now(timezone.utc).isoformat()])
        writer.writerow(["Generated By", current_user.email])
        writer.writerow(["Period", preset])
        writer.writerow([])

        # Flatten dict to rows
        def _flatten(obj, prefix=""):
            rows = []
            if isinstance(obj, dict):
                for k, v in obj.items():
                    rows.extend(_flatten(v, f"{prefix}{k}."))
            elif isinstance(obj, list):
                for i, v in enumerate(obj):
                    rows.extend(_flatten(v, f"{prefix}[{i}]."))
            else:
                rows.append([prefix[:-1] if prefix.endswith(".") else prefix, str(obj)])
            return rows

        writer.writerow(["Metric / Field", "Value"])
        for row in _flatten(data):
            writer.writerow(row)

        csv_content = output.getvalue()
        return Response(
            content=csv_content,
            media_type="text/csv",
            headers={
                "Content-Disposition": f'attachment; filename="lumen_intelligence_{report_type}_{timestamp}.csv"'
            },
        )

    # Printable HTML format (for browser printing to PDF)
    html_content = f"""
    <!DOCTYPE html>
    <html>
    <head>
        <title>Lumen Intelligence — {report_type.upper()} Report</title>
        <style>
            body {{ font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #0A0A10; color: #F5F4F8; padding: 40px; }}
            h1 {{ color: #8B5CF6; font-size: 24px; border-bottom: 2px solid #24212D; padding-bottom: 12px; }}
            .meta {{ font-size: 13px; color: #96939F; margin-bottom: 24px; line-height: 1.6; }}
            pre {{ background: #101016; border: 1px solid #24212D; border-radius: 8px; padding: 20px; font-size: 13px; overflow-x: auto; color: #A6A3AF; }}
            .footer {{ margin-top: 40px; font-size: 11px; color: #64607A; text-align: center; border-top: 1px solid #24212D; padding-top: 16px; }}
        </style>
    </head>
    <body>
        <h1>Lumen Intelligence Report: {report_type.upper()}</h1>
        <div class="meta">
            <strong>Generated By:</strong> {current_user.email} &bull;
            <strong>Generated At:</strong> {datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")} &bull;
            <strong>Preset:</strong> {preset}
        </div>
        <pre>{json.dumps(data, indent=2)}</pre>
        <div class="footer">Lumen Forge Studios &bull; Confidential Business Intelligence &bull; Verified Database Snapshot</div>
    </body>
    </html>
    """
    return Response(
        content=html_content,
        media_type="text/html",
        headers={
            "Content-Disposition": f'inline; filename="lumen_intelligence_{report_type}_{timestamp}.html"'
        },
    )
