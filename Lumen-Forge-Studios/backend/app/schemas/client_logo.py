from datetime import datetime
from typing import Optional
from pydantic import BaseModel


class ClientLogoBase(BaseModel):
    name: str
    logo_url: str
    website_url: Optional[str] = None
    display_order: int = 0
    is_active: bool = True


class ClientLogoCreate(ClientLogoBase):
    pass


class ClientLogoUpdate(BaseModel):
    name: Optional[str] = None
    logo_url: Optional[str] = None
    website_url: Optional[str] = None
    display_order: Optional[int] = None
    is_active: Optional[bool] = None


class ClientLogoOut(ClientLogoBase):
    id: int
    created_at: datetime

    model_config = {"from_attributes": True}
