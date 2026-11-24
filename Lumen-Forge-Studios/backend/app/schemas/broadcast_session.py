from datetime import datetime
from typing import Optional, Any
from pydantic import BaseModel


class BroadcastSessionCreate(BaseModel):
    template_id: int
    session_name: str
    team_data: Optional[dict[str, Any]] = None
    tier: str = "silver"


class BroadcastSessionUpdate(BaseModel):
    team_data: Optional[dict[str, Any]] = None


class BroadcastSessionStatusPatch(BaseModel):
    status: str  # active | paused | expired


class BroadcastSessionOut(BaseModel):
    id: str
    user_id: Optional[int] = None
    template_id: int
    session_name: str
    team_data: Optional[dict[str, Any]] = None
    tier: str
    status: str
    expires_at: Optional[datetime] = None
    overlay_token: str
    created_at: datetime

    model_config = {"from_attributes": True}
