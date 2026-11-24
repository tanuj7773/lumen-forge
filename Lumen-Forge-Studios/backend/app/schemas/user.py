from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, field_validator


class UserBase(BaseModel):
    email: str
    name: str
    role: str = "client"
    phone: Optional[str] = None
    avatar_url: Optional[str] = None
    status: str = "active"
    is_guest: bool = False
    auth_provider: str = "email"
    email_verified: bool = False
    phone_verified: bool = False
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    display_name: Optional[str] = None
    country: Optional[str] = "India"
    state: Optional[str] = None
    city: Optional[str] = None
    discord_id: Optional[str] = None
    preferred_language: Optional[str] = "English"

    # Esports gaming profile
    in_game_name: Optional[str] = None
    game_uid: Optional[str] = None
    primary_game: Optional[str] = "bgmi"
    preferred_role: Optional[str] = "Assaulter"
    gaming_profile_links: Optional[str] = None

    # Notifications & Security
    notification_preferences: Optional[str] = None
    account_deletion_requested: bool = False
    account_deletion_requested_at: Optional[datetime] = None
    last_login_at: Optional[datetime] = None
    last_login_ip: Optional[str] = None
    google_id: Optional[str] = None

    @field_validator("email")
    @classmethod
    def validate_email(cls, v: str) -> str:
        v = v.strip()
        if "@" not in v or "." not in v:
            raise ValueError("Invalid email address")
        return v


class UserCreate(UserBase):
    password: str


class UserUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[str] = None
    role: Optional[str] = None
    avatar_url: Optional[str] = None
    status: Optional[str] = None
    password: Optional[str] = None

    @field_validator("email")
    @classmethod
    def validate_email(cls, v: Optional[str]) -> Optional[str]:
        if v is not None:
            v = v.strip()
            if "@" not in v or "." not in v:
                raise ValueError("Invalid email address")
        return v


class UserOut(UserBase):
    id: int
    created_at: datetime
    updated_at: datetime
    roles: List[str] = []

    model_config = {"from_attributes": True}


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class UserSessionOut(BaseModel):
    id: int
    user_id: int
    device_info: Optional[str] = None
    ip_address: Optional[str] = None
    last_active: datetime
    is_revoked: bool
    created_at: datetime

    model_config = {"from_attributes": True}
