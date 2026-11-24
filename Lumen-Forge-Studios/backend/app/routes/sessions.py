import hmac
import hashlib
import uuid
import csv
import io
from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session as DBSession
from pydantic import BaseModel
from typing import Optional
from app.core.config import settings
from app.core.database import get_db
from app.core.security import get_current_user
from app.models import User, Session, Purchase, Template, Tier, TierSlug, SessionStatus, PurchaseStatus, TemplateStatus
from app.websockets.manager import manager
from app.routes.overlay import _build_top_bar_data, _build_round_strip_data
# ^ adjust this import path if overlay.py doesn't live at app/routers/overlay.py
from app.overlays.match_pack_renderer import OVERLAY_KEYS as MATCH_PACK_KEYS, merged_slice
from app.overlays.valorant_pack_renderer import (
    OVERLAY_KEYS as VALORANT_KEYS,
    merged_slice as valorant_merged_slice,
)
import razorpay

router = APIRouter(prefix="/sessions", tags=["sessions"])

rzp_client = razorpay.Client(auth=(settings.RAZORPAY_KEY_ID, settings.RAZORPAY_KEY_SECRET))


class CreateOrderRequest(BaseModel):
    template_id: int
    tier_slug: TierSlug
    team_data: Optional[dict] = None


class VerifyPaymentRequest(BaseModel):
    razorpay_order_id: str
    razorpay_payment_id: str
    razorpay_signature: str
    template_id: int
    tier_slug: TierSlug
    team_data: Optional[dict] = None


class UpdateTeamDataRequest(BaseModel):
    team_data: dict


class SetVisibilityRequest(BaseModel):
    visible: bool
    overlay: Optional[str] = None


class ClaimFreeRequest(BaseModel):
    template_id: int
    tier_slug: TierSlug = TierSlug.platinum
    team_data: Optional[dict] = None


class UpdateLayoutRequest(BaseModel):
    layout: dict


# Template(s) that are free under Silver tier for now.
FREE_SILVER_TEMPLATE_IDS = {1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13}  # "FF Leaderboard V2"

FREE_SILVER_TEMPLATE_LIMITS = {
    1: 15,
    2: 15,   # BGMI Point Table — first 10 users only. Replace 3 with real id.
    3: 15,
    4: 10,   # BGMI Point Table — first 10 users only. Replace 3 with real id.
    5: 15,
    6: 10,
    7: 15,
    8: 15,
    10: 15,
    11: 15,
    12: 15,
    13: 15,
}

DEFAULT_COLUMNS = ["rank", "team", "alive", "kills", "total"]
DEFAULT_SQUAD_SIZE = 4
DEFAULT_SOLO_SIZE = 1

DEFAULT_POINT_RULES = {
    "placement": {
        "1": 12, "2": 9, "3": 8, "4": 7, "5": 6, "6": 5,
        "7": 4, "8": 3, "9": 2, "10": 1, "11": 0, "12": 0,
    },
    "per_kill": 1,
}

# Example of a solo-tournament point config using ranges instead of one row
# per rank. `placement` still wins over `placement_ranges` for any rank
# listed in both, so you can special-case a few ranks and range everything
# else. Not applied automatically — sessions opt in via team_data.point_rules.
DEFAULT_SOLO_POINT_RULES = {
    "placement": {
        "1": 12, "2": 9, "3": 8, "4": 7, "5": 6, "6": 5,
        "7": 4, "8": 3, "9": 2, "10": 1,
    },
    "placement_ranges": [
        {"from": 11, "to": 70, "points": 0},
    ],
    "per_kill": 1,
}

DEFAULT_LAYOUT = {
    "board": {"x": 0, "y": 0, "scale": 1},
    "elim_popup": {"x": 0, "y": 0, "scale": 1},
}

# Auxiliary overlay config blocks (JUxKRAFTON panel). These are merged
# section-by-section on every team-data PATCH instead of being replaced.
AUX_SECTIONS = ("win_prediction", "elim_popup", "zone_shrink")

# Inside these sections, `visible` is owned ONLY by the /visibility endpoint.
# A config push must never be able to flip it.
AUX_SECTIONS_WITH_VISIBLE = ("win_prediction", "elim_popup")


def _session_to_dict(s: Session) -> dict:
    return {
        "id": str(s.id),
        "template_id": s.template_id,
        "template_name": s.template.name if s.template else None,
        "session_name": getattr(s, "session_name", None),
        "tier": s.tier.value if hasattr(s.tier, "value") else str(s.tier),
        "team_data": s.team_data,
        "expires_at": s.expires_at.isoformat() if s.expires_at else None,
        "status": s.status.value if hasattr(s.status, "value") else str(s.status),
        "overlay_url": f"{settings.BACKEND_URL}/overlay/{s.id}",
        "created_at": s.created_at.isoformat(),
    }


# ── Scoring engine ──────────────────────────────────────────────

def _apply_elimination_tracking(existing_teams: list, incoming_teams: list) -> None:
    """
    Mutates incoming_teams in place, stamping/clearing `elimination_order`
    based on alive-count transitions vs the previously stored state.

    Teams are matched by list index. Adding/removing teams mid-match will
    shift indices — acceptable since teams are normally locked in before
    a match starts.

    Works identically for squad (alive 0-4) and solo (alive 0-1) — it only
    cares whether alive transitioned to/from zero.
    """
    already_used = {
        t.get("elimination_order")
        for t in existing_teams
        if t.get("elimination_order") is not None
    }
    next_order = (max(already_used) + 1) if already_used else 1

    for i, team in enumerate(incoming_teams):
        prev = existing_teams[i] if i < len(existing_teams) else {}
        prev_alive = int(prev.get("alive", team.get("alive", 0)) or 0)
        new_alive = int(team.get("alive", 0) or 0)
        elim_order = prev.get("elimination_order")

        if prev_alive > 0 and new_alive == 0 and elim_order is None:
            # Newly eliminated this update — stamp with the next free order
            elim_order = next_order
            next_order += 1
        elif new_alive > 0 and elim_order is not None:
            # Revived (misclick undo) — clear the stamp
            elim_order = None

        team["elimination_order"] = elim_order


def _resolve_placement_points(rank: int, point_rules: dict) -> int:
    """
    Looks up points for a given placement rank. Checks exact overrides
    first (point_rules['placement'] = {"1": 12, "2": 9, ...}), then falls
    back to range rules (point_rules['placement_ranges'] = [{"from": 4,
    "to": 10, "points": 1}, {"from": 11, "to": 48, "points": 0}]).

    This lets solo tournaments (48-70 players) define points as a handful
    of ranges instead of one row per rank. Squad sessions keep using
    exact-only `placement` and just never populate `placement_ranges`.
    """
    placement_table = (point_rules or {}).get("placement", {})
    exact = placement_table.get(str(rank))
    if exact is not None:
        return exact

    for r in (point_rules or {}).get("placement_ranges", []):
        lo = r.get("from", 1)
        hi = r.get("to", lo)
        if lo <= rank <= hi:
            return r.get("points", 0)

    return 0


def _placement_rank(team: dict, total_teams: int, alive_count: int) -> int:
    """Finishing position for one team, same rule the scoring engine uses."""
    elim_order = team.get("elimination_order")
    if elim_order is not None:
        return total_teams - elim_order + 1
    return alive_count if alive_count > 0 else 1


def _compute_scores(teams: list, point_rules: dict) -> None:
    """
    Mutates teams in place, adding kill_points / placement_points /
    total_points / auto_total_points to each team dict.

    Live placement floor for alive teams = points-table value at rank
    equal to how many teams are currently still alive (guaranteed
    worst-case finish). Locked placement for eliminated teams uses their
    stamped elimination_order. A per-team `manual_points` override, if
    set, replaces the displayed total_points without breaking the
    underlying auto-calculation.

    Works the same for squad (alive 0-4, "teams") and solo (alive 0-1,
    "players") — rank is derived purely from alive-count / elimination
    order, not from squad size.
    """
    per_kill = (point_rules or {}).get("per_kill", 1)

    total_teams = len(teams)
    alive_count = sum(1 for t in teams if int(t.get("alive", 0) or 0) > 0)

    for team in teams:
        kills = int(team.get("elims", 0) or 0)
        kill_points = kills * per_kill

        rank = _placement_rank(team, total_teams, alive_count)

        placement_points = _resolve_placement_points(rank, point_rules)
        auto_total = placement_points + kill_points

        manual = team.get("manual_points")
        has_manual = manual is not None and manual != ""
        total_points = manual if has_manual else auto_total

        team["kill_points"] = kill_points
        team["placement_points"] = placement_points
        team["auto_total_points"] = auto_total
        team["total_points"] = total_points

        # Cross-match running total: past archived matches (cumulative_points,
        # set only by /new-match) + this match's current total. Sent to the
        # overlay so it can show the same "Overall" number as the dashboard.
        cumulative = team.get("cumulative_points", 0) or 0
        team["overall_points"] = cumulative + (total_points or 0)


def _archive_and_reset_match(team_data: dict) -> dict:
    """
    Called when the operator clicks "New Match". Archives the current
    match's results into match_history, rolls each team's total into
    their running cumulative_points, then resets live match state
    (alive/elims/elimination_order/manual_points) so the next match
    starts clean. cumulative_points is never touched by anything except
    this function, so tournament-wide standings survive across matches.

    Reset `alive` value depends on team_data['mode']: squad sessions
    reset to DEFAULT_SQUAD_SIZE (4), solo sessions reset to
    DEFAULT_SOLO_SIZE (1). Defaults to squad if mode is unset, so
    existing squad sessions are unaffected.
    """
    teams = team_data.get("teams", [])
    match_number = team_data.get("match_number", 1)
    mode = team_data.get("mode", "squad")
    reset_alive = DEFAULT_SOLO_SIZE if mode == "solo" else DEFAULT_SQUAD_SIZE
    total_teams = len(teams)
    alive_count = sum(1 for t in teams if int(t.get("alive", 0) or 0) > 0)

    history_entry = {
        "match_number": match_number,
        "teams": [
            {
                "team": t.get("team"),
                "alive": t.get("alive", 0),
                "elims": t.get("elims", 0),
                "position": _placement_rank(t, total_teams, alive_count),
                "kill_points": t.get("kill_points", 0),
                "placement_points": t.get("placement_points", 0),
                "total_points": t.get("total_points", 0),
            }
            for t in teams
        ],
    }
    history = team_data.get("match_history", [])
    history.append(history_entry)

    for t in teams:
        prior_cumulative = t.get("cumulative_points", 0) or 0
        this_match_total = t.get("total_points", 0) or 0
        t["cumulative_points"] = prior_cumulative + this_match_total

        t["alive"] = reset_alive
        t["elims"] = 0
        t["elimination_order"] = None
        t["manual_points"] = None
        t["kill_points"] = 0
        t["placement_points"] = 0
        t["auto_total_points"] = 0
        t["total_points"] = 0

    team_data["teams"] = teams
    team_data["match_history"] = history
    team_data["match_number"] = match_number + 1
    return team_data


def _merge_aux_sections(existing_data: dict, payload: dict) -> dict:
    """
    Returns merged versions of win_prediction / elim_popup / zone_shrink.

    - Sections the payload does not contain are left alone (not returned).
    - Sections it does contain are merged INTO the saved section, not
      swapped in wholesale, so keys the client didn't send survive.
    - `visible` inside win_prediction / elim_popup is always kept from the
      saved copy. The dashboard panel strips `visible` from its config
      pushes, so a wholesale replace would silently switch the overlay off.
    """
    result = {}
    for key in AUX_SECTIONS:
        incoming = payload.get(key)
        if not isinstance(incoming, dict):
            continue
        saved = existing_data.get(key)
        saved = saved if isinstance(saved, dict) else {}
        merged = {**saved, **incoming}
        if key in AUX_SECTIONS_WITH_VISIBLE:
            if "visible" in saved:
                merged["visible"] = saved["visible"]
            else:
                merged.pop("visible", None)
        result[key] = merged
    return result


def _merge_match_pack_sections(existing_data: dict, payload: dict) -> dict:
    """
    Match Pack (template 12): each control tab owns ONE namespaced key
    (match_round, zone_timer, mvp, overall, per_match, wwcd, map_teams).

    - Only keys present in the payload are returned, so sibling tabs are
      never touched.
    - The slice replaces the saved slice (the panel always sends its full
      state), but `visible` is ALWAYS kept from the saved copy. It is owned
      by the /visibility endpoint, so a stale config push can never flip an
      overlay on or off.
    """
    result = {}
    for key in MATCH_PACK_KEYS:
        incoming = payload.get(key)
        if not isinstance(incoming, dict):
            continue
        saved = existing_data.get(key)
        saved = saved if isinstance(saved, dict) else {}
        merged = dict(incoming)
        merged["visible"] = bool(saved.get("visible", False))
        result[key] = merged
    return result

def _merge_valorant_sections(existing_data: dict, payload: dict) -> dict:
    result = {}
    for key in VALORANT_KEYS:
        incoming = payload.get(key)
        if not isinstance(incoming, dict):
            continue
        saved = existing_data.get(key)
        saved = saved if isinstance(saved, dict) else {}
        merged = dict(incoming)
        merged["visible"] = bool(saved.get("visible", False))  # owned by /visibility
        result[key] = merged
    return result

# ── Create Razorpay order ─────────────────────────────────────
@router.post("/create-order")
async def create_order(
    data: CreateOrderRequest,
    user: User = Depends(get_current_user),
    db: DBSession = Depends(get_db),
):
    tier = db.query(Tier).filter(Tier.slug == data.tier_slug, Tier.active == 1).first()
    if not tier:
        raise HTTPException(status_code=404, detail="Tier not found")

    template = db.query(Template).filter(Template.id == data.template_id).first()
    if not template:
        raise HTTPException(status_code=404, detail="Template not found")

    amount_paise = tier.price_inr * 100  # Razorpay uses paise
    order = rzp_client.order.create({
        "amount": amount_paise,
        "currency": "INR",
        "receipt": f"pc_{uuid.uuid4().hex[:12]}",
    })

    purchase = Purchase(
        user_id=user.id,
        razorpay_order_id=order["id"],
        amount=tier.price_inr,
        status=PurchaseStatus.pending,
    )
    db.add(purchase)
    db.commit()

    return {
        "order_id": order["id"],
        "amount": amount_paise,
        "currency": "INR",
        "key_id": settings.RAZORPAY_KEY_ID,
    }


# ── Verify payment & activate session ────────────────────────
@router.post("/verify-payment")
async def verify_payment(
    data: VerifyPaymentRequest,
    user: User = Depends(get_current_user),
    db: DBSession = Depends(get_db),
):
    expected = hmac.new(
        settings.RAZORPAY_KEY_SECRET.encode(),
        f"{data.razorpay_order_id}|{data.razorpay_payment_id}".encode(),
        hashlib.sha256,
    ).hexdigest()
    if not hmac.compare_digest(expected, data.razorpay_signature):
        raise HTTPException(status_code=400, detail="Invalid payment signature")

    existing_purchase = db.query(Purchase).filter(
        Purchase.razorpay_order_id == data.razorpay_order_id,
        Purchase.status == PurchaseStatus.paid,
    ).first()
    if existing_purchase and existing_purchase.session_id:
        session = db.query(Session).filter(Session.id == existing_purchase.session_id).first()
        return _session_to_dict(session)

    tier = db.query(Tier).filter(Tier.slug == data.tier_slug).first()
    if not tier:
        raise HTTPException(status_code=404, detail="Tier not found")
    expires_at = None
    if tier.duration_hours:
        expires_at = datetime.now(timezone.utc) + timedelta(hours=tier.duration_hours)

    template = db.query(Template).filter(Template.id == data.template_id).first()
    if not template:
        raise HTTPException(status_code=404, detail="Template not found")

    session = Session(
        user_id=user.id,
        template_id=data.template_id,
        template_version=template.version,
        session_name=f"{template.name} ({tier.name} Session)",
        tier=data.tier_slug,
        team_data=data.team_data or {"visible": False},
        expires_at=expires_at,
        status=SessionStatus.active,
    )
    db.add(session)
    db.flush()

    purchase = db.query(Purchase).filter(Purchase.razorpay_order_id == data.razorpay_order_id).first()
    if purchase:
        purchase.razorpay_payment_id = data.razorpay_payment_id
        purchase.status = PurchaseStatus.paid
        purchase.session_id = session.id

    db.commit()
    db.refresh(session)
    return _session_to_dict(session)


# ── Razorpay webhook (idempotent) ─────────────────────────────
@router.post("/webhook/razorpay")
async def razorpay_webhook(request: Request, db: DBSession = Depends(get_db)):
    body = await request.body()
    sig = request.headers.get("x-razorpay-signature", "")
    expected = hmac.new(settings.RAZORPAY_KEY_SECRET.encode(), body, hashlib.sha256).hexdigest()
    if not hmac.compare_digest(expected, sig):
        raise HTTPException(status_code=400, detail="Invalid webhook signature")

    payload = await request.json()
    event = payload.get("event")
    if event == "payment.captured":
        order_id = payload["payload"]["payment"]["entity"]["order_id"]
        payment_id = payload["payload"]["payment"]["entity"]["id"]
        purchase = db.query(Purchase).filter(
            Purchase.razorpay_order_id == order_id,
            Purchase.status == PurchaseStatus.pending,
        ).first()
        if purchase:
            purchase.status = PurchaseStatus.paid
            purchase.razorpay_payment_id = payment_id
            db.commit()
    return {"status": "ok"}


# ── Client session endpoints ──────────────────────────────────
@router.get("/my")
async def my_sessions(user: User = Depends(get_current_user), db: DBSession = Depends(get_db)):
    sessions = db.query(Session).filter(Session.user_id == user.id).order_by(Session.created_at.desc()).all()
    return [_session_to_dict(s) for s in sessions]


@router.post("/claim-free")
async def claim_free_session(
    data: ClaimFreeRequest,
    user: User = Depends(get_current_user),
    db: DBSession = Depends(get_db),
):
    template = db.query(Template).filter(Template.id == data.template_id).first()
    if not template:
        raise HTTPException(status_code=404, detail="Template not found")

    tier = db.query(Tier).filter(Tier.slug == data.tier_slug, Tier.active == 1).first()
    if not tier:
        raise HTTPException(status_code=404, detail="Tier not found")

    already_claimed = (
        db.query(Session)
        .filter(
            Session.user_id == user.id,
            Session.template_id == data.template_id,
            Session.tier == data.tier_slug,
        )
        .first()
    )
    if already_claimed:
        return _session_to_dict(already_claimed)

    expires_at = None
    if tier.duration_hours:
        expires_at = datetime.now(timezone.utc) + timedelta(hours=tier.duration_hours)

    default_team_data = {
        "animation": "slide",
        "visible": False,
        "match_number": 1,
        "match_history": [],
        "point_rules": DEFAULT_POINT_RULES,
        "visible_columns": DEFAULT_COLUMNS,
        "layout": DEFAULT_LAYOUT,
        "teams": [
            {"team": "Team Alpha", "logo": "", "alive": 4, "elims": 0, "cumulative_points": 0},
            {"team": "Team Beta", "logo": "", "alive": 4, "elims": 0, "cumulative_points": 0},
            {"team": "Team Gamma", "logo": "", "alive": 4, "elims": 0, "cumulative_points": 0},
            {"team": "Team Delta", "logo": "", "alive": 4, "elims": 0, "cumulative_points": 0},
        ],
    }

    session = Session(
        user_id=user.id,
        template_id=data.template_id,
        template_version=template.version,
        session_name=f"{template.name} ({tier.name} Session)",
        tier=data.tier_slug,
        team_data=data.team_data or default_team_data,
        expires_at=expires_at,
        status=SessionStatus.active,
    )
    db.add(session)

    purchase = Purchase(
        user_id=user.id,
        razorpay_order_id=f"free_{uuid.uuid4().hex[:16]}",
        amount=0,
        status=PurchaseStatus.paid,
    )
    db.add(purchase)
    db.flush()
    purchase.session_id = session.id

    db.commit()
    db.refresh(session)
    return _session_to_dict(session)


@router.get("/purchases")
async def my_purchases(user: User = Depends(get_current_user), db: DBSession = Depends(get_db)):
    purchases = (
        db.query(Purchase)
        .filter(Purchase.user_id == user.id)
        .order_by(Purchase.created_at.desc())
        .all()
    )
    result = []
    for p in purchases:
        session = p.session
        result.append({
            "id": p.id,
            "template_name": session.template.name if session and session.template else None,
            "tier": (session.tier.value if hasattr(session.tier, "value") else str(session.tier)) if session and session.tier else None,
            "amount": p.amount,
            "status": p.status.value if hasattr(p.status, "value") else str(p.status),
            "created_at": p.created_at.isoformat(),
        })
    return result


# ── Get a single session (used by Session Control page) ───────
@router.get("/{session_id}")
async def get_session(
    session_id: str,
    user: User = Depends(get_current_user),
    db: DBSession = Depends(get_db),
):
    session = db.query(Session).filter(Session.id == session_id, Session.user_id == user.id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    return _session_to_dict(session)


# ── Push team data / config to the overlays ───────────────────
# FIXED: a config-only PATCH (e.g. Zone Shrink, Win Prediction, Elim Pop-up
# settings) carries NO `teams`. Previously that was read as `[]` and saved
# + broadcast, which wiped the table. Now:
#   * `teams` is only touched (and scores only recomputed) when it is
#     actually present in the payload.
#   * win_prediction / elim_popup / zone_shrink are merged, and their
#     `visible` flag is never changed by a config push.
# MATCH PACK: a payload carrying one of MATCH_PACK_KEYS is saved under that
# key and broadcast ONLY to that overlay's websocket channel, as just that
# slice (merged over defaults).
@router.patch("/{session_id}/team-data")
async def update_team_data(
    session_id: str,
    data: UpdateTeamDataRequest,
    user: User = Depends(get_current_user),
    db: DBSession = Depends(get_db),
):
    session = db.query(Session).filter(Session.id == session_id, Session.user_id == user.id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    if session.status != SessionStatus.active:
        raise HTTPException(status_code=400, detail="Session is not active")

    payload = data.team_data or {}
    existing_data = session.team_data or {}
    existing_visible = bool(existing_data.get("visible", False))
    existing_teams = existing_data.get("teams", [])
    if not isinstance(existing_teams, list):
        existing_teams = []

    point_rules = payload.get("point_rules") or existing_data.get("point_rules") or DEFAULT_POINT_RULES
    visible_columns = payload.get("visible_columns") or existing_data.get("visible_columns") or DEFAULT_COLUMNS

    incoming = payload.get("teams")
    if isinstance(incoming, list):
        # Real team update — run the scoring engine.
        incoming_teams = incoming
        _apply_elimination_tracking(existing_teams, incoming_teams)
        _compute_scores(incoming_teams, point_rules)
    else:
        # Config-only update — keep the saved teams exactly as they are.
        incoming_teams = existing_teams

    merged_team_data = {
        **existing_data,
        **payload,
        **_merge_aux_sections(existing_data, payload),
        **_merge_match_pack_sections(existing_data, payload),
        **_merge_match_pack_sections(existing_data, payload),
        **_merge_valorant_sections(existing_data, payload),
        "teams": incoming_teams,
        "point_rules": point_rules,
        "visible_columns": visible_columns,
        "visible": existing_visible,
        "match_number": existing_data.get("match_number", 1),
        "match_history": existing_data.get("match_history", []),
    }

    session.team_data = merged_team_data
    db.commit()

    if "cs_live" in payload:
        # Clash Squad live scoreboard tab pushed an update — one save covers
        # BOTH the top-bar and round-strip pages, so broadcast to both,
        # each shaped and tagged for its own connected clients.
        cs_live = merged_team_data.get("cs_live", {})

        top_bar_payload = _build_top_bar_data(cs_live)
        top_bar_payload["visible"] = cs_live.get("top_bar_visible", False)
        await manager.broadcast(session_id, "data_update", top_bar_payload, overlay="top_bar")

        round_strip_payload = _build_round_strip_data(cs_live)
        round_strip_payload["visible"] = cs_live.get("round_strip_visible", False)
        await manager.broadcast(session_id, "data_update", round_strip_payload, overlay="round_strip")

    elif "draft" in payload:
        # Draft/Ban tab pushed an update.
        draft = merged_team_data.get("draft", {})
        await manager.broadcast(session_id, "data_update", draft, overlay="draft_pick")

    elif "map_ban" in payload:
        map_ban = merged_team_data.get("map_ban", {})
        await manager.broadcast(session_id, "data_update", map_ban, overlay="map_ban")

    elif "trio" in payload:
        trio = merged_team_data.get("trio", {})
        await manager.broadcast(session_id, "data_update", trio, overlay="live_status")
        await manager.broadcast(session_id, "data_update", trio, overlay="winning_prediction")
        await manager.broadcast(session_id, "data_update", trio, overlay="elim_popup")

    elif any(k in payload for k in MATCH_PACK_KEYS):
        # Match Pack: broadcast each pushed slice to its own overlay channel only.
        for key in MATCH_PACK_KEYS:
            if key in payload:
                await manager.broadcast(
                    session_id,
                    "data_update",
                    merged_slice(key, merged_team_data.get(key)),
                    overlay=key,
                )
    elif any(k in payload for k in VALORANT_KEYS):
        for key in VALORANT_KEYS:
            if key in payload:
                await manager.broadcast(
                    session_id, "data_update",
                    valorant_merged_slice(key, merged_team_data.get(key)),
                    overlay=key,
                )

    else:
        # Legacy path — every non-Clash-Squad template.
        await manager.broadcast(session_id, "data_update", merged_team_data)
        await manager.broadcast(session_id, "data_update", merged_team_data, overlay="win_prediction")
        await manager.broadcast(session_id, "data_update", merged_team_data, overlay="elim_popup")

    # Return the merged (computed) team_data so the dashboard can reflect
    # kill_points/placement_points/total_points without a second fetch.
    return {"message": "Team data updated and pushed to overlay", "team_data": merged_team_data}


# ── Show / hide the overlay on stream (Start / Close) ──────────
@router.post("/{session_id}/visibility")
async def set_visibility(
    session_id: str,
    data: SetVisibilityRequest,
    user: User = Depends(get_current_user),
    db: DBSession = Depends(get_db),
):
    session = db.query(Session).filter(Session.id == session_id, Session.user_id == user.id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    if session.status != SessionStatus.active:
        raise HTTPException(status_code=400, detail="Session is not active")

    team_data = dict(session.team_data or {})
    event = "show" if data.visible else "hide"

    if data.overlay in ("top_bar", "round_strip"):
        # Clash Squad: top scoreboard bar / round history strip — each its
        # own OBS source, each its own visibility flag inside team_data['cs_live'].
        cs_live = dict(team_data.get("cs_live", {}))
        cs_live[f"{data.overlay}_visible"] = data.visible
        team_data["cs_live"] = cs_live
        session.team_data = team_data
        db.commit()

        payload = _build_top_bar_data(cs_live) if data.overlay == "top_bar" else _build_round_strip_data(cs_live)
        payload["visible"] = data.visible
        await manager.broadcast(session_id, event, payload, overlay=data.overlay)

    elif data.overlay == "draft_pick":
        # Clash Squad: draft/ban page — visibility lives inside team_data['draft'].
        draft = dict(team_data.get("draft", {}))
        draft["visible"] = data.visible
        team_data["draft"] = draft
        session.team_data = team_data
        db.commit()

        await manager.broadcast(session_id, event, draft, overlay="draft_pick")

    elif data.overlay == "map_ban":
        map_ban = dict(team_data.get("map_ban", {}))
        map_ban["visible"] = data.visible
        team_data["map_ban"] = map_ban
        session.team_data = team_data
        db.commit()

        await manager.broadcast(session_id, event, map_ban, overlay="map_ban")

    elif data.overlay == "win_prediction":
        wp = dict(team_data.get("win_prediction", {}))
        wp["visible"] = data.visible
        team_data["win_prediction"] = wp
        session.team_data = team_data
        db.commit()
        await manager.broadcast(session_id, event, team_data, overlay="win_prediction")

    elif data.overlay == "elim_popup":
        ep = dict(team_data.get("elim_popup", {}))
        ep["visible"] = data.visible
        team_data["elim_popup"] = ep
        session.team_data = team_data
        db.commit()
        await manager.broadcast(session_id, event, team_data, overlay="elim_popup")

    elif data.overlay in MATCH_PACK_KEYS:
        # Match Pack: visibility lives inside that overlay's own slice,
        # team_data[<key>]['visible']. The broadcast carries the full slice
        # (merged over defaults) so show/hide never blanks the overlay.
        mp = merged_slice(data.overlay, team_data.get(data.overlay))
        mp["visible"] = data.visible
        team_data[data.overlay] = mp
        session.team_data = team_data
        db.commit()

        await manager.broadcast(session_id, event, mp, overlay=data.overlay)

    elif data.overlay in VALORANT_KEYS:
        vp = valorant_merged_slice(data.overlay, team_data.get(data.overlay))
        vp["visible"] = data.visible
        team_data[data.overlay] = vp
        session.team_data = team_data
        db.commit()
        await manager.broadcast(session_id, event, vp, overlay=data.overlay)

    else:
        # Legacy path — every non-Clash-Squad template.
        team_data["visible"] = data.visible
        session.team_data = team_data
        db.commit()

        await manager.broadcast(session_id, event, team_data)

    return {"message": f"Overlay {'shown' if data.visible else 'hidden'}", "visible": data.visible}


# ── Update overlay position/scale ("Adjust Overlay" drag tool) ──
# Purely cosmetic — never touches teams/points/visibility. Broadcasts a
# dedicated `layout_update` event (instead of `data_update`) so the
# overlay JS can apply the CSS transform directly without re-rendering
# rows or replaying any in/out animation.
@router.patch("/{session_id}/layout")
async def update_layout(
    session_id: str,
    data: UpdateLayoutRequest,
    user: User = Depends(get_current_user),
    db: DBSession = Depends(get_db),
):
    session = db.query(Session).filter(Session.id == session_id, Session.user_id == user.id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    if session.status != SessionStatus.active:
        raise HTTPException(status_code=400, detail="Session is not active")

    team_data = dict(session.team_data or {})
    existing_layout = team_data.get("layout") or DEFAULT_LAYOUT

    # Merge per-element so a client that only sends `board` (or only
    # `elim_popup`) doesn't wipe out the other element's saved position.
    merged_layout = {
        "board": {**DEFAULT_LAYOUT["board"], **existing_layout.get("board", {}), **data.layout.get("board", {})},
        "elim_popup": {**DEFAULT_LAYOUT["elim_popup"], **existing_layout.get("elim_popup", {}), **data.layout.get("elim_popup", {})},
    }

    team_data["layout"] = merged_layout
    session.team_data = team_data
    db.commit()

    await manager.broadcast(session_id, "layout_update", merged_layout)

    return {"message": "Layout updated and pushed to overlay", "layout": merged_layout}


# ── Start a new match: archive current points, reset live stats ─
@router.post("/{session_id}/new-match")
async def start_new_match(
    session_id: str,
    user: User = Depends(get_current_user),
    db: DBSession = Depends(get_db),
):
    session = db.query(Session).filter(Session.id == session_id, Session.user_id == user.id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    if session.status != SessionStatus.active:
        raise HTTPException(status_code=400, detail="Session is not active")

    team_data = dict(session.team_data or {})
    team_data = _archive_and_reset_match(team_data)

    # Re-run scoring on the freshly-reset teams so kill_points/placement_points
    # start correctly at 0 / live-floor values for the new match.
    point_rules = team_data.get("point_rules") or DEFAULT_POINT_RULES
    _compute_scores(team_data["teams"], point_rules)

    session.team_data = team_data
    db.commit()

    await manager.broadcast(session_id, "data_update", team_data)
    # Keep the auxiliary overlays (Win Prediction, Elim Pop-up) in sync too.
    await manager.broadcast(session_id, "data_update", team_data, overlay="win_prediction")
    await manager.broadcast(session_id, "data_update", team_data, overlay="elim_popup")

    return {
        "message": "New match started",
        "match_number": team_data["match_number"],
        "team_data": team_data,
    }


def _current_match_has_data(teams: list) -> bool:
    """True once the match in progress has any activity worth exporting."""
    return any(
        (t.get("elims") or 0) > 0
        or t.get("elimination_order") is not None
        or t.get("manual_points") not in (None, "")
        for t in teams
    )


# ── Export per-match kills + position, then overall points, as CSV ──
@router.get("/{session_id}/export-csv")
async def export_points_csv(
    session_id: str,
    user: User = Depends(get_current_user),
    db: DBSession = Depends(get_db),
):
    session = db.query(Session).filter(Session.id == session_id, Session.user_id == user.id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    team_data = session.team_data or {}
    teams = team_data.get("teams", [])
    history = team_data.get("match_history", [])

    total_teams = len(teams)
    alive_count = sum(1 for t in teams if int(t.get("alive", 0) or 0) > 0)
    include_current = _current_match_has_data(teams)
    current_no = team_data.get("match_number", len(history) + 1)

    output = io.StringIO()
    writer = csv.writer(output)

    # Team | M1 Kills | M1 Position | M2 Kills | M2 Position | ... | Overall Points
    header = ["Team"]
    for h in history:
        n = h.get("match_number")
        header += [f"Match {n} Kills", f"Match {n} Position"]
    if include_current:
        header += [f"Match {current_no} Kills", f"Match {current_no} Position"]
    header.append("Overall Points")
    writer.writerow(header)

    for idx, team in enumerate(teams):
        name = team.get("team", f"Team {idx + 1}")
        row = [name]

        for h in history:
            mt = next((t for t in h.get("teams", []) if t.get("team") == name), None)
            if mt:
                # Matches archived before positions were stored have no "position" -> blank cell.
                row += [mt.get("elims", 0) or 0, mt.get("position", "")]
            else:
                row += ["", ""]

        if include_current:
            row += [team.get("elims", 0) or 0, _placement_rank(team, total_teams, alive_count)]

        row.append((team.get("cumulative_points", 0) or 0) + (team.get("total_points", 0) or 0))
        writer.writerow(row)

    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename=session_{session_id}_points.csv"},
    )


# ── Guest: start a free Platinum session (Disabled) ─────────────────
@router.post("/start-guest")
async def start_guest_session():
    raise HTTPException(
        status_code=403,
        detail="Guest sessions have been removed. Please sign in with an account.",
    )