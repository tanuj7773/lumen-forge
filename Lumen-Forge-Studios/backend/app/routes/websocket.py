from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Depends, Query
from sqlalchemy.orm import Session as DBSession
from datetime import datetime, timezone
from typing import Optional
from app.core.database import get_db
from app.models import Session as OSession, SessionStatus
from app.websockets.manager import manager
from app.routes.overlay import _build_top_bar_data, _build_round_strip_data
# ^ adjust this import path if overlay.py doesn't live at app/api/routes/overlay.py
from app.overlays.match_pack_renderer import OVERLAY_KEYS as MATCH_PACK_KEYS, merged_slice
from app.overlays.valorant_pack_renderer import (
    OVERLAY_KEYS as VALORANT_KEYS,
    merged_slice as valorant_merged_slice,
)

import json

router = APIRouter(tags=["websocket"])

EXPIRED_MESSAGE = json.dumps({"event": "session_expired"})
INITIAL_EVENT = "session_init"


def _initial_payload(session: OSession, overlay: Optional[str]) -> dict:
    """
    Shapes the very first payload sent on connect, matching whatever that
    specific overlay page expects — same transforms /overlay/{id}/top-bar
    and /overlay/{id}/round-strip already apply on the HTTP side, so a
    fresh WS connection and a fresh page load never disagree.
    """
    team_data = session.team_data or {}
    if overlay == "top_bar":
        return _build_top_bar_data(team_data.get("cs_live", {}))
    if overlay == "round_strip":
        return _build_round_strip_data(team_data.get("cs_live", {}))
    if overlay == "map_ban":
        return team_data.get("map_ban") if "map_ban" in team_data else team_data
    if overlay == "draft_pick":
        # Falls back to the whole team_data object for any session created
        # before the draft/cs_live namespacing change.
        return team_data.get("draft") if "draft" in team_data else team_data
    if overlay in MATCH_PACK_KEYS:
        # Match Pack: each overlay gets ONLY its own slice (team_data[key]),
        # merged over the overlay's defaults so an untouched tab still renders.
        return merged_slice(overlay, team_data.get(overlay))
    # Legacy path — every non-Clash-Squad template, unchanged.
    if session.template_id == 13 and overlay in VALORANT_KEYS:
        return valorant_merged_slice(overlay, team_data.get(overlay))
    return team_data


@router.websocket("/ws/{session_id}")
async def websocket_endpoint(
    session_id: str,
    websocket: WebSocket,
    overlay: Optional[str] = Query(default=None),
    db: DBSession = Depends(get_db),
):
    # Validate session before accepting
    session = db.query(OSession).filter(OSession.id == session_id).first()

    if not session:
        await websocket.close(code=4004, reason="Session not found")
        return

    if session.status == SessionStatus.expired or (
        session.expires_at and session.expires_at < datetime.utcnow()
    ):
        await websocket.accept()
        await websocket.send_text(EXPIRED_MESSAGE)
        await websocket.close(code=4001, reason="Session expired")
        return

    await manager.connect(session_id, websocket, overlay=overlay)

    # Send current state immediately on connect, shaped for this specific overlay
    await websocket.send_text(json.dumps({
        "event": INITIAL_EVENT,
        "data": _initial_payload(session, overlay),
    }))

    try:
        while True:
            # Keep connection alive — overlay sends pings, we echo
            msg = await websocket.receive_text()
            if msg == "ping":
                await websocket.send_text("pong")
    except WebSocketDisconnect:
        manager.disconnect(session_id, websocket, overlay=overlay)