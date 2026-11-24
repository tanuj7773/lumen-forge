from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import HTMLResponse
from sqlalchemy.orm import Session as DBSession
from datetime import datetime, timezone
from app.core.database import get_db
from app.core.config import settings
from app.models import Session as OSession, SessionStatus
from app.overlays.renderer import (
    render_leaderboard_overlay,
    render_win_prediction_overlay,
    render_ff_classic_overlay,
    render_expired_overlay,
    render_ff_v2_overlay,
    render_bgmi_pointtable_overlay,
    render_ribbon_pointtable_overlay,
    render_royalpurge_overlay,
    render_solo_overlay,
    render_cs_char_pick_overlay,
    render_top_scoreboard,
    render_cs_round_overlay,
    render_map_ban_overlay,
    render_live_status_overlay,
    render_winning_prediction_overlay,
    render_team_eliminated_overlay,
)
# JUxKRAFTON (template id 11) has its own renderer module
from app.overlays.juxkrafton_renderer import (
    render_jux_live_status_overlay,
    render_jux_winning_prediction_overlay,
    render_jux_team_eliminated_overlay,
)
# Match Pack (template id 12): one template, many overlays selected via ?overlay=<key>
from app.overlays.match_pack_renderer import (
    render_match_pack_overlay,
    OVERLAY_KEYS,
)
# Valorant Pack (template id 13): same idea, its own renderer + key list
from app.overlays.valorant_pack_renderer import (
    OVERLAY_KEYS as VALORANT_KEYS,
    render_valorant_pack_overlay,
)

MATCH_PACK_TEMPLATE_ID = 12
VALORANT_PACK_TEMPLATE_ID = 13
JUXKRAFTON_TEMPLATE_ID = 11

router = APIRouter(prefix="/overlay", tags=["overlay"])

# Template ID -> overlay type mapping.
# Only real templates listed. Add new IDs here as you publish new templates.
OVERLAY_MAP = {
    "bgmi_pointtable": [1],
    "ff_classic": [2],
    "map_ban": [3, 8],
    "cs_char_pick": [4, 7],
    "royalpurge": [5],
    "solo": [6],
    "trio_overlay": [10],
    "juxkrafton": [JUXKRAFTON_TEMPLATE_ID],
}


def get_overlay_type(template_id: int) -> str:
    for overlay_type, ids in OVERLAY_MAP.items():
        if template_id in ids:
            return overlay_type
    # fallback for any template_id not yet mapped (e.g. still draft/unassigned)
    return "ff_classic"


# ── Clash Squad data shaping ────────────────────────────────────────
# CsLiveScoreboardControlPanel pushes its full state under
# team_data['cs_live']; these two helpers translate that single stored
# shape into what render_top_scoreboard / render_cs_round_overlay each
# individually expect. `rounds` is the single source of truth — round
# number and round-win score are derived here, never stored twice.

def _build_top_bar_data(cs_live: dict) -> dict:
    rounds = cs_live.get("rounds", [])
    left = cs_live.get("left_team", {}) or {}
    right = cs_live.get("right_team", {}) or {}
    return {
        "game_number": cs_live.get("game_number", 1),
        "bo_format": cs_live.get("bo_format", "BO5"),
        "round_current": len(rounds) + 1,
        "round_total": cs_live.get("max_rounds", 11),
        "tournament_stage": cs_live.get("tournament_stage", "GROUP STAGE"),
        "tournament_logo_url": cs_live.get("tournament_logo_url"),
        "left_team": {
            "name": left.get("name", ""),
            "full_name": left.get("full_name", ""),
            "flag_url": left.get("flag_url"),
            "logo_url": left.get("logo_url"),
            "score": left.get("score", 0),
            "players_alive": left.get("players_alive", [True, True, True, True]),
        },
        "right_team": {
            "name": right.get("name", ""),
            "full_name": right.get("full_name", ""),
            "flag_url": right.get("flag_url"),
            "logo_url": right.get("logo_url"),
            "score": right.get("score", 0),
            "players_alive": right.get("players_alive", [True, True, True, True]),
        },
        "visible": cs_live.get("top_bar_visible", False),
    }


def _build_round_strip_data(cs_live: dict) -> dict:
    rounds = cs_live.get("rounds", [])
    left = cs_live.get("left_team", {}) or {}
    right = cs_live.get("right_team", {}) or {}
    return {
        "team_left": {
            "name": left.get("name", ""),
            "full_name": left.get("full_name", ""),
            "logo_url": left.get("logo_url"),
            "side": left.get("side", "T"),
        },
        "team_right": {
            "name": right.get("name", ""),
            "full_name": right.get("full_name", ""),
            "logo_url": right.get("logo_url"),
            "side": right.get("side", "CT"),
        },
        "score_left": sum(1 for r in rounds if r.get("winner") == "left"),
        "score_right": sum(1 for r in rounds if r.get("winner") == "right"),
        "current_round": len(rounds) + 1,
        "max_rounds": cs_live.get("max_rounds", 24),
        "rounds_per_half": cs_live.get("rounds_per_half", 12),
        "overtime": cs_live.get("overtime", False),
        "rounds": rounds,
        "visible": cs_live.get("round_strip_visible", False),
    }


def _check_session(session_id: str, db: DBSession):
    session = db.query(OSession).filter(OSession.id == session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    if session.status == SessionStatus.expired or (
        session.expires_at and session.expires_at < datetime.utcnow()
    ):
        if session.status != SessionStatus.expired:
            session.status = SessionStatus.expired
            db.commit()
        return None  # signals "render expired page" to the caller
    return session


# ── Main overlay (/overlay/{id}) ────────────────────────────────────
# Match Pack (12) and Valorant Pack (13): /overlay/{id}?overlay=<key>
# renders that single overlay from the matching team_data[key] slice.
# Other templates keep their normal per-template behaviour below.
@router.get("/{session_id}", response_class=HTMLResponse)
async def serve_overlay(
    session_id: str,
    overlay: Optional[str] = Query(None),
    db: DBSession = Depends(get_db),
):
    session = _check_session(session_id, db)
    if session is None:
        return HTMLResponse(content=render_expired_overlay())

    team_data = session.team_data or {}
    api_base = settings.BACKEND_URL

    # ── Match Pack (template 12) ──
    # Gated by template id so Valorant keys can never be caught here.
    if (
        session.template_id == MATCH_PACK_TEMPLATE_ID
        and overlay
        and overlay in OVERLAY_KEYS
    ):
        html = render_match_pack_overlay(
            overlay,
            str(session.id),
            team_data.get(overlay, {}) or {},
            api_base,
        )
        return HTMLResponse(content=html)

    # ── Valorant Pack (template 13): ?overlay=<key>, defaults to the first key ──
    if session.template_id == VALORANT_PACK_TEMPLATE_ID:
        key = overlay if overlay in VALORANT_KEYS else VALORANT_KEYS[0]
        html = render_valorant_pack_overlay(
            key, str(session.id), team_data.get(key) or {}, api_base
        )
        return HTMLResponse(content=html)

    overlay_type = get_overlay_type(session.template_id)

    if overlay_type == "ff_classic":
        html = render_ff_classic_overlay(str(session.id), team_data, api_base)
    elif overlay_type == "ff_v2":
        html = render_ff_v2_overlay(str(session.id), team_data, api_base)
    elif overlay_type == "bgmi_pointtable":
        html = render_bgmi_pointtable_overlay(str(session.id), team_data, api_base)
    elif overlay_type == "ribbon_pointtable":
        html = render_ribbon_pointtable_overlay(str(session.id), team_data, api_base)
    elif overlay_type == "royalpurge":
        html = render_royalpurge_overlay(str(session.id), team_data, api_base)
    elif overlay_type == "solo":
        html = render_solo_overlay(str(session.id), team_data, api_base)
    elif overlay_type == "cs_char_pick":
        # Draft/Ban data now lives under team_data['draft'] (namespaced so
        # it can coexist with team_data['cs_live'] on the same session —
        # see /top-bar and /round-strip below). Falls back to the whole
        # team_data object for any session created before this change.
        draft_data = team_data.get("draft") if "draft" in team_data else team_data
        html = render_cs_char_pick_overlay(str(session.id), draft_data, api_base)
    elif overlay_type == "map_ban":
        map_ban_data = team_data.get("map_ban") if "map_ban" in team_data else team_data
        html = render_map_ban_overlay(str(session.id), map_ban_data, api_base)
    elif overlay_type == "trio_overlay":
        html = render_live_status_overlay(str(session.id), team_data, api_base)
    elif overlay_type == "juxkrafton":
        html = render_jux_live_status_overlay(str(session.id), team_data, api_base)
    elif overlay_type == "leaderboard":
        html = render_leaderboard_overlay(str(session.id), team_data, api_base)
    else:
        html = render_win_prediction_overlay(str(session.id), team_data, api_base)

    return HTMLResponse(content=html)


# ── Clash Squad: Top Scoreboard bar — its own OBS browser source ────
@router.get("/{session_id}/top-bar", response_class=HTMLResponse)
async def serve_top_bar(session_id: str, db: DBSession = Depends(get_db)):
    session = _check_session(session_id, db)
    if session is None:
        return HTMLResponse(content=render_expired_overlay())

    cs_live = (session.team_data or {}).get("cs_live", {})
    data = _build_top_bar_data(cs_live)
    html = render_top_scoreboard(str(session.id), data, settings.BACKEND_URL)
    return HTMLResponse(content=html)


# ── Clash Squad: Round History strip — its own OBS browser source ───
@router.get("/{session_id}/round-strip", response_class=HTMLResponse)
async def serve_round_strip(session_id: str, db: DBSession = Depends(get_db)):
    session = _check_session(session_id, db)
    if session is None:
        return HTMLResponse(content=render_expired_overlay())

    cs_live = (session.team_data or {}).get("cs_live", {})
    data = _build_round_strip_data(cs_live)
    html = render_cs_round_overlay(str(session.id), data, settings.BACKEND_URL)
    return HTMLResponse(content=html)


# ── Trio / JUxKRAFTON: Win Prediction — its own OBS browser source ──
# Template 11 (JUxKRAFTON) gets the new design; template 10 keeps the old one.
@router.get("/{session_id}/win-prediction", response_class=HTMLResponse)
async def serve_trio_win_prediction(session_id: str, db: DBSession = Depends(get_db)):
    session = _check_session(session_id, db)
    if session is None:
        return HTMLResponse(content=render_expired_overlay())

    renderer_fn = (
        render_jux_winning_prediction_overlay
        if session.template_id == JUXKRAFTON_TEMPLATE_ID
        else render_winning_prediction_overlay
    )
    html = renderer_fn(str(session.id), session.team_data or {}, settings.BACKEND_URL)
    return HTMLResponse(content=html)


# ── Trio / JUxKRAFTON: Elimination pop-up — its own OBS browser source
@router.get("/{session_id}/elim-popup", response_class=HTMLResponse)
async def serve_trio_elim_popup(session_id: str, db: DBSession = Depends(get_db)):
    session = _check_session(session_id, db)
    if session is None:
        return HTMLResponse(content=render_expired_overlay())

    renderer_fn = (
        render_jux_team_eliminated_overlay
        if session.template_id == JUXKRAFTON_TEMPLATE_ID
        else render_team_eliminated_overlay
    )
    html = renderer_fn(str(session.id), session.team_data or {}, settings.BACKEND_URL)
    return HTMLResponse(content=html)