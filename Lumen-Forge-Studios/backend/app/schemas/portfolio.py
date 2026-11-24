from datetime import datetime
from typing import Optional, Any
from pydantic import BaseModel


class PortfolioBase(BaseModel):
    title: str
    slug: str
    client_name: Optional[str] = None
    category: str
    year: Optional[int] = None
    cover_image_url: Optional[str] = None
    gallery_urls: Optional[list[str]] = None
    video_url: Optional[str] = None
    summary: Optional[str] = None
    case_study_body: Optional[str] = None
    is_featured: bool = False
    display_order: int = 0
    is_published: bool = False


class PortfolioCreate(PortfolioBase):
    pass


class PortfolioUpdate(BaseModel):
    title: Optional[str] = None
    slug: Optional[str] = None
    client_name: Optional[str] = None
    category: Optional[str] = None
    year: Optional[int] = None
    cover_image_url: Optional[str] = None
    gallery_urls: Optional[list[str]] = None
    video_url: Optional[str] = None
    summary: Optional[str] = None
    case_study_body: Optional[str] = None
    is_featured: Optional[bool] = None
    display_order: Optional[int] = None
    is_published: Optional[bool] = None


class PortfolioOut(PortfolioBase):
    id: int
    created_at: datetime

    model_config = {"from_attributes": True}
