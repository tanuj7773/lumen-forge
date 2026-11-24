from datetime import datetime
from typing import Optional
from pydantic import BaseModel, field_validator


class EnquiryCreate(BaseModel):
    name: str
    email: str
    organization: Optional[str] = None
    service_required: Optional[str] = None
    project_type: Optional[str] = None
    estimated_budget: Optional[str] = None
    message: Optional[str] = None
    preferred_contact: Optional[str] = None

    @field_validator("email")
    @classmethod
    def validate_email(cls, v: str) -> str:
        v = v.strip()
        if "@" not in v or "." not in v:
            raise ValueError("Invalid email address")
        return v


class EnquiryPatch(BaseModel):
    status: Optional[str] = None
    internal_notes: Optional[str] = None


class EnquiryOut(BaseModel):
    id: int
    name: str
    email: str
    organization: Optional[str] = None
    service_required: Optional[str] = None
    project_type: Optional[str] = None
    estimated_budget: Optional[str] = None
    message: Optional[str] = None
    preferred_contact: Optional[str] = None
    status: str
    internal_notes: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
