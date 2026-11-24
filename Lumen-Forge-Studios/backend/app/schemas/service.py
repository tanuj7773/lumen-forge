from datetime import datetime
from typing import Optional, Any
from pydantic import BaseModel


class ServiceBase(BaseModel):
    title: str
    slug: str
    icon_name: Optional[str] = None
    short_description: Optional[str] = None
    detailed_description: Optional[str] = None
    deliverables: Optional[list[Any]] = None
    image_url: Optional[str] = None
    display_order: int = 0
    is_published: bool = True


class ServiceCreate(ServiceBase):
    pass


class ServiceUpdate(BaseModel):
    title: Optional[str] = None
    slug: Optional[str] = None
    icon_name: Optional[str] = None
    short_description: Optional[str] = None
    detailed_description: Optional[str] = None
    deliverables: Optional[list[Any]] = None
    image_url: Optional[str] = None
    display_order: Optional[int] = None
    is_published: Optional[bool] = None


class ServiceOut(ServiceBase):
    id: int
    created_at: datetime

    model_config = {"from_attributes": True}
