import json
from typing import Dict, Optional
from fastapi import WebSocket


class ConnectionManager:
    """
    Manages active WebSocket connections per session — and, for sessions
    that serve multiple independent overlay pages (currently: Clash Squad's
    draft-pick / top-bar / round-strip), per overlay within that session.

    Key scheme:
      - No `overlay` passed  -> key is just `session_id` (unchanged behavior
        for every existing single-overlay template: ff_classic, ff_v2,
        bgmi_pointtable, ribbon_pointtable, royalpurge, solo, leaderboard).
      - `overlay` passed     -> key is `f"{session_id}::{overlay}"`, so a
        broadcast to overlay="top_bar" only reaches clients that connected
        with that same overlay tag, not the round-strip or draft-pick pages.

    Decoupled from the write operation to allow Redis pub/sub drop-in later.
    """

    def __init__(self):
        self.active: Dict[str, list[WebSocket]] = {}

    @staticmethod
    def _key(session_id: str, overlay: Optional[str]) -> str:
        return f"{session_id}::{overlay}" if overlay else session_id

    async def connect(self, session_id: str, websocket: WebSocket, overlay: Optional[str] = None):
        await websocket.accept()
        key = self._key(session_id, overlay)
        if key not in self.active:
            self.active[key] = []
        self.active[key].append(websocket)

    def disconnect(self, session_id: str, websocket: WebSocket, overlay: Optional[str] = None):
        key = self._key(session_id, overlay)
        if key in self.active:
            if websocket in self.active[key]:
                self.active[key].remove(websocket)
            if not self.active[key]:
                del self.active[key]

    async def broadcast(self, session_id: str, event: str, data: dict, overlay: Optional[str] = None):
        """
        Push an event to all overlay viewers for this session (and, if
        `overlay` is given, only to viewers of that specific overlay page).

        event types:
          - "data_update": team/animation data changed — overlay updates
            silently, no in/out animation (used for alive/elims/name edits).
          - "show": operator clicked Start — overlay plays its "in" animation.
          - "hide": operator clicked Close — overlay plays its "out" animation.
        """
        key = self._key(session_id, overlay)
        if key not in self.active:
            return
        message = json.dumps({"event": event, "data": data})
        dead = []
        for ws in self.active[key]:
            try:
                await ws.send_text(message)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.disconnect(session_id, ws, overlay=overlay)


manager = ConnectionManager()