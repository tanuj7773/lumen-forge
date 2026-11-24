from datetime import datetime
from typing import Optional, Any
from pydantic import BaseModel


class TemplateBase(BaseModel):
    name: str
    slug: str
    game: str
    short_desc: Optional[str] = None
    full_desc: Optional[str] = None
    thumbnail_url: Optional[str] = None
    gallery_urls: Optional[list[str]] = None
    video_url: Optional[str] = None
    features: Optional[list[Any]] = None
    starting_price: Optional[int] = None
    is_featured: bool = False
    status: str = "draft"
    display_order: int = 0


class TemplateCreate(TemplateBase):
    pass


class TemplateUpdate(BaseModel):
    name: Optional[str] = None
    slug: Optional[str] = None
    game: Optional[str] = None
    short_desc: Optional[str] = None
    full_desc: Optional[str] = None
    thumbnail_url: Optional[str] = None
    gallery_urls: Optional[list[str]] = None
    video_url: Optional[str] = None
    features: Optional[list[Any]] = None
    starting_price: Optional[int] = None
    is_featured: Optional[bool] = None
    status: Optional[str] = None
    display_order: Optional[int] = None


class TemplateOut(TemplateBase):
    id: int
    view_count: int
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
