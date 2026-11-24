from sqlalchemy import String, Text, Boolean, JSON
from sqlalchemy.orm import Mapped, mapped_column
from app.core.database import Base


class SiteSettings(Base):
    __tablename__ = "site_settings"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    site_name: Mapped[str] = mapped_column(String(255), default="Lumen Forge Studios")
    tagline: Mapped[str | None] = mapped_column(String(512), nullable=True)
    hero_headline: Mapped[str | None] = mapped_column(String(512), nullable=True)
    hero_subheadline: Mapped[str | None] = mapped_column(Text, nullable=True)
    hero_image_url: Mapped[str | None] = mapped_column(String(1024), nullable=True)
    hero_video_url: Mapped[str | None] = mapped_column(String(1024), nullable=True)
    showreel_url: Mapped[str | None] = mapped_column(String(1024), nullable=True)
    showreel_type: Mapped[str | None] = mapped_column(String(32), nullable=True)  # youtube | upload
    contact_email: Mapped[str | None] = mapped_column(String(255), nullable=True)
    contact_phone: Mapped[str | None] = mapped_column(String(64), nullable=True)
    address: Mapped[str | None] = mapped_column(Text, nullable=True)
    social_links: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    meta_title: Mapped[str | None] = mapped_column(String(255), nullable=True)
    meta_description: Mapped[str | None] = mapped_column(Text, nullable=True)
    footer_text: Mapped[str | None] = mapped_column(Text, nullable=True)
    maintenance_mode: Mapped[bool] = mapped_column(Boolean, default=False)
