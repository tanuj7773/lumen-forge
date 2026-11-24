from typing import Optional, Any
from pydantic import BaseModel


class SiteSettingsOut(BaseModel):
    id: int
    site_name: str
    tagline: Optional[str] = None
    hero_headline: Optional[str] = None
    hero_subheadline: Optional[str] = None
    hero_image_url: Optional[str] = None
    hero_video_url: Optional[str] = None
    showreel_url: Optional[str] = None
    showreel_type: Optional[str] = None
    contact_email: Optional[str] = None
    contact_phone: Optional[str] = None
    address: Optional[str] = None
    social_links: Optional[dict[str, Any]] = None
    meta_title: Optional[str] = None
    meta_description: Optional[str] = None
    footer_text: Optional[str] = None
    maintenance_mode: bool = False

    model_config = {"from_attributes": True}


class SiteSettingsUpdate(BaseModel):
    site_name: Optional[str] = None
    tagline: Optional[str] = None
    hero_headline: Optional[str] = None
    hero_subheadline: Optional[str] = None
    hero_image_url: Optional[str] = None
    hero_video_url: Optional[str] = None
    showreel_url: Optional[str] = None
    showreel_type: Optional[str] = None
    contact_email: Optional[str] = None
    contact_phone: Optional[str] = None
    address: Optional[str] = None
    social_links: Optional[dict[str, Any]] = None
    meta_title: Optional[str] = None
    meta_description: Optional[str] = None
    footer_text: Optional[str] = None
    maintenance_mode: Optional[bool] = None
