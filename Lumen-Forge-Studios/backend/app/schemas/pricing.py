from datetime import datetime
from typing import Optional, Any
from pydantic import BaseModel


class PricingBase(BaseModel):
    name: str
    tier_slug: str
    price_inr: Optional[int] = None
    billing_note: Optional[str] = None
    short_desc: Optional[str] = None
    features: Optional[list[Any]] = None
    is_recommended: bool = False
    display_order: int = 0
    is_published: bool = True


class PricingCreate(PricingBase):
    pass


class PricingUpdate(BaseModel):
    name: Optional[str] = None
    tier_slug: Optional[str] = None
    price_inr: Optional[int] = None
    billing_note: Optional[str] = None
    short_desc: Optional[str] = None
    features: Optional[list[Any]] = None
    is_recommended: Optional[bool] = None
    display_order: Optional[int] = None
    is_published: Optional[bool] = None


class PricingOut(PricingBase):
    id: int
    created_at: datetime

    model_config = {"from_attributes": True}
