import uuid
import enum
from datetime import datetime, timezone
from sqlalchemy import String, Integer, JSON, DateTime, ForeignKey, Enum as SAEnum
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base


def _gen_uuid() -> str:
    return str(uuid.uuid4())


def _gen_token() -> str:
    return uuid.uuid4().hex + uuid.uuid4().hex


class TierSlug(str, enum.Enum):
    silver = "silver"
    gold = "gold"
    platinum = "platinum"


class SessionStatus(str, enum.Enum):
    active = "active"
    expired = "expired"
    paused = "paused"


class PurchaseStatus(str, enum.Enum):
    pending = "pending"
    paid = "paid"
    failed = "failed"


class Tier(Base):
    __tablename__ = "tiers"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(50), nullable=False)
    slug: Mapped[str] = mapped_column(String(50), unique=True, nullable=False)
    duration_hours: Mapped[int | None] = mapped_column(Integer, nullable=True)  # NULL = permanent
    price_inr: Mapped[int] = mapped_column(Integer, nullable=False)
    description: Mapped[str | None] = mapped_column(String(512), nullable=True)
    features: Mapped[list | None] = mapped_column(JSON, default=list)
    active: Mapped[int] = mapped_column(Integer, default=1)


class BroadcastSession(Base):
    __tablename__ = "broadcast_sessions"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_gen_uuid, index=True)
    user_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    template_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("templates.id", ondelete="RESTRICT"), nullable=False
    )
    template_version: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    session_name: Mapped[str] = mapped_column(String(255), nullable=False)
    team_data: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    tier: Mapped[str] = mapped_column(
        String(50),
        default="silver",
    )
    status: Mapped[str] = mapped_column(
        String(50),
        default="active",
    )
    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    overlay_token: Mapped[str] = mapped_column(String(64), unique=True, default=_gen_token)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )

    # Relationships
    user = relationship("User", backref="broadcast_sessions", foreign_keys=[user_id])
    template = relationship("Template", backref="broadcast_sessions", foreign_keys=[template_id])
    purchase = relationship("Purchase", back_populates="session", uselist=False)


# Backward-compatibility alias
Session = BroadcastSession


class Purchase(Base):
    __tablename__ = "purchases"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id"), nullable=False)
    session_id: Mapped[str | None] = mapped_column(String(36), ForeignKey("broadcast_sessions.id"), nullable=True)
    razorpay_order_id: Mapped[str] = mapped_column(String(255), unique=True, nullable=False)
    razorpay_payment_id: Mapped[str | None] = mapped_column(String(255), nullable=True)
    amount: Mapped[int] = mapped_column(Integer, nullable=False)  # in INR paise
    status: Mapped[str] = mapped_column(String(50), default="pending", nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )

    user = relationship("User", backref="purchases", foreign_keys=[user_id])
    session = relationship("BroadcastSession", back_populates="purchase")


class Preset(Base):
    __tablename__ = "presets"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id"), nullable=False)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    team_data: Mapped[dict | None] = mapped_column(JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )

    user = relationship("User", backref="presets", foreign_keys=[user_id])


class Ticket(Base):
    __tablename__ = "tickets"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id"), nullable=False)
    subject: Mapped[str] = mapped_column(String(255), nullable=False)
    message: Mapped[str] = mapped_column(String(2048), nullable=False)
    status: Mapped[str] = mapped_column(String(50), default="open", nullable=False)
    admin_response: Mapped[str | None] = mapped_column(String(2048), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )

    user = relationship("User", backref="tickets", foreign_keys=[user_id])
