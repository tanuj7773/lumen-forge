"""Email delivery log — one row per email sent or attempted."""
from datetime import datetime, timezone
from sqlalchemy import String, DateTime, Integer, Text, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column
from app.core.database import Base


class EmailLog(Base):
    __tablename__ = "email_logs"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    recipient_email: Mapped[str] = mapped_column(String(255), nullable=False)
    subject: Mapped[str] = mapped_column(String(512), nullable=False)
    email_type: Mapped[str] = mapped_column(
        String(50), nullable=False
    )  # enquiry_notification | acknowledgement | verification | reset | test | project_update
    status: Mapped[str] = mapped_column(
        String(20), default="pending", nullable=False
    )  # pending | sent | failed
    enquiry_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    sent_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )
