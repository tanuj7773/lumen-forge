"""
Lumen Notify — Extended ORM Models (Chunk 6)
Covers templates, preferences, delivery logs and provider settings.
Existing outbox tables (NotificationJob, NotificationRecipient) remain in tms.py.
"""

from datetime import datetime, timezone
from sqlalchemy import (
    String, Integer, Text, Boolean, DateTime, JSON, ForeignKey, UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


class NotificationTemplate(Base):
    """Reusable message templates for every event category."""
    __tablename__ = "notification_templates"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    # e.g. "in_app" | "email"
    channel: Mapped[str] = mapped_column(String(50), nullable=False)
    # unique slug, e.g. "registration_approved"
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    # E-mail subject (optional for in_app)
    subject: Mapped[str | None] = mapped_column(String(255), nullable=True)
    # Jinja2 / plain text body with {{var}} placeholders
    body: Mapped[str] = mapped_column(Text, nullable=False)
    version: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utc_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utc_now, onupdate=_utc_now)

    __table_args__ = (
        UniqueConstraint("channel", "name", name="uq_tmpl_channel_name"),
    )


class NotificationPreference(Base):
    """Per-user, per-channel, per-category opt-in/out settings."""
    __tablename__ = "notification_preferences"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    # "in_app" | "email" | "sms" etc.
    channel: Mapped[str] = mapped_column(String(50), nullable=False)
    # "registration" | "match" | "squad" | "security" etc.
    category: Mapped[str] = mapped_column(String(50), nullable=False)
    enabled: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utc_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utc_now, onupdate=_utc_now)

    __table_args__ = (
        UniqueConstraint("user_id", "channel", "category", name="uq_pref_user_chan_cat"),
    )


class NotificationDeliveryLog(Base):
    """Per-attempt delivery audit log for every notification job + recipient pair."""
    __tablename__ = "notification_delivery_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    job_id: Mapped[int] = mapped_column(Integer, ForeignKey("notification_jobs.id"), nullable=False, index=True)
    # may be NULL for job-level in_app success logs
    recipient_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("notification_recipients.id"), nullable=True)
    channel: Mapped[str] = mapped_column(String(50), nullable=False)
    attempt_number: Mapped[int] = mapped_column(Integer, nullable=False)
    # "success" | "failed" | "pending"
    status: Mapped[str] = mapped_column(String(50), nullable=False)
    # Sanitised provider response (no credentials)
    provider_response: Mapped[str | None] = mapped_column(Text, nullable=True)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utc_now)


class NotificationProviderSetting(Base):
    """Runtime-configurable provider settings (SMTP, SendGrid, etc.).
    Credentials must be stored encrypted at the infrastructure level;
    only non-sensitive metadata is stored here in plaintext.
    """
    __tablename__ = "notification_provider_settings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    provider_name: Mapped[str] = mapped_column(String(50), nullable=False, unique=True)
    # Only safe config keys (host, port, from_address, etc.) — no passwords
    config: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict)
    enabled: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utc_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utc_now, onupdate=_utc_now)
