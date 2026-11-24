"""
WebSocket hub manager for broadcast sessions.

Protocol:
  - Client connects to WS /ws/{session_id}
  - First message must be: {"type": "subscribe", "role": "overlay"|"operator"}
  - Operator can send:
      {"type": "team_data_update", "payload": {...}}
      {"type": "state_update", "payload": {"status": "active"|"paused"}}
  - Hub re-broadcasts team_data_update to all overlay subscribers
  - On operator connect: hub sends {"type": "init", "payload": <current_team_data>}
  - Ping/pong keepalive handled by FastAPI WebSocket internals
"""

import asyncio
import inspect
import json
import logging
from dataclasses import dataclass
from typing import Literal
from fastapi import WebSocket

logger = logging.getLogger(__name__)


@dataclass
class Connection:
    websocket: WebSocket
    role: Literal["overlay", "operator"] = "overlay"


class SessionHub:
    """Manages all WebSocket connections for a single broadcast session."""

    def __init__(self, session_id: str):
        self.session_id = session_id
        self._connections: list[Connection] = []

    def add(self, conn: Connection) -> None:
        self._connections.append(conn)

    def remove(self, ws: WebSocket) -> None:
        self._connections = [c for c in self._connections if c.websocket is not ws]

    @property
    def is_empty(self) -> bool:
        return len(self._connections) == 0

    async def broadcast_to_overlays(self, message: dict) -> None:
        dead: list[WebSocket] = []
        for conn in self._connections:
            if conn.role == "overlay":
                try:
                    await conn.websocket.send_json(message)
                except Exception:
                    dead.append(conn.websocket)
        for ws in dead:
            self.remove(ws)

    async def send_to(self, ws: WebSocket, message: dict) -> None:
        try:
            await ws.send_json(message)
        except Exception as exc:
            logger.warning("Failed to send to ws %s: %s", id(ws), exc)


class BroadcastHubManager:
    """Global registry of SessionHub instances, keyed by session_id."""

    def __init__(self):
        self._hubs: dict[str, SessionHub] = {}

    def get_or_create(self, session_id: str) -> SessionHub:
        if session_id not in self._hubs:
            self._hubs[session_id] = SessionHub(session_id)
        return self._hubs[session_id]

    def remove_if_empty(self, session_id: str) -> None:
        hub = self._hubs.get(session_id)
        if hub and hub.is_empty:
            del self._hubs[session_id]

    async def _resolve_session(self, get_session_fn):
        if inspect.iscoroutinefunction(get_session_fn):
            return await get_session_fn()
        return get_session_fn()

    async def handle_connection(self, session_id: str, websocket: WebSocket, get_session_fn) -> None:
        await websocket.accept()
        hub = self.get_or_create(session_id)
        conn: Connection | None = None

        try:
            raw = await asyncio.wait_for(websocket.receive_text(), timeout=15.0)
            msg = json.loads(raw)

            if msg.get("type") != "subscribe":
                await websocket.send_json({"type": "error", "detail": "First message must be subscribe"})
                await websocket.close()
                return

            role = msg.get("role", "overlay")
            if role not in ("overlay", "operator"):
                role = "overlay"

            conn = Connection(websocket=websocket, role=role)
            hub.add(conn)

            # On operator connect, send current team_data as init
            if role == "operator":
                session = await self._resolve_session(get_session_fn)
                if session:
                    await hub.send_to(websocket, {
                        "type": "init",
                        "payload": session.team_data or {}
                    })

            # Message loop
            while True:
                try:
                    raw = await asyncio.wait_for(websocket.receive_text(), timeout=60.0)
                except asyncio.TimeoutError:
                    try:
                        await websocket.send_json({"type": "ping"})
                    except Exception:
                        break
                    continue

                try:
                    msg = json.loads(raw)
                except json.JSONDecodeError:
                    continue

                msg_type = msg.get("type")

                if msg_type == "pong":
                    continue

                if msg_type == "ping":
                    await hub.send_to(websocket, {"type": "pong"})
                    continue

                if conn.role == "operator":
                    if msg_type == "team_data_update":
                        payload = msg.get("payload", {})
                        session = await self._resolve_session(get_session_fn)
                        if session:
                            from app.core.database import SessionLocal
                            with SessionLocal() as db:
                                session_obj = db.get(type(session), session.id)
                                if session_obj:
                                    session_obj.team_data = payload
                                    db.commit()
                        await hub.broadcast_to_overlays({
                            "type": "team_data_update",
                            "payload": payload,
                        })

                    elif msg_type == "state_update":
                        payload = msg.get("payload", {})
                        new_status = payload.get("status")
                        if new_status in ("active", "paused"):
                            session = await self._resolve_session(get_session_fn)
                            if session:
                                from app.core.database import SessionLocal
                                with SessionLocal() as db:
                                    session_obj = db.get(type(session), session.id)
                                    if session_obj:
                                        session_obj.status = new_status
                                        db.commit()
                        await hub.broadcast_to_overlays({
                            "type": "state_update",
                            "payload": payload,
                        })

        except Exception as exc:
            logger.info("WS connection closed for session %s: %s", session_id, exc)
        finally:
            if conn:
                hub.remove(websocket)
            self.remove_if_empty(session_id)
            try:
                await websocket.close()
            except Exception:
                pass


# Singleton
hub_manager = BroadcastHubManager()
