from datetime import datetime, timezone
from sqlalchemy import String, Text, Boolean, Integer, JSON, DateTime
from sqlalchemy.orm import Mapped, mapped_column
from app.core.database import Base


class PricingPackage(Base):
    __tablename__ = "pricing_packages"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    tier_slug: Mapped[str] = mapped_column(String(32), nullable=False)  # silver/gold/platinum/custom
    price_inr: Mapped[int | None] = mapped_column(Integer, nullable=True)
    billing_note: Mapped[str | None] = mapped_column(String(255), nullable=True)
    short_desc: Mapped[str | None] = mapped_column(String(512), nullable=True)
    features: Mapped[list | None] = mapped_column(JSON, nullable=True)
    is_recommended: Mapped[bool] = mapped_column(Boolean, default=False)
    display_order: Mapped[int] = mapped_column(Integer, default=0)
    is_published: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )
