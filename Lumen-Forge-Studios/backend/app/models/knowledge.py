"""Knowledge base, document ingestion, and Lumen AI conversation models."""
from datetime import datetime, timezone
import uuid
from typing import Optional, List
from sqlalchemy import String, Text, DateTime, Boolean, Integer, ForeignKey, Float
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base


class KnowledgeDocument(Base):
    """
    Tracks uploaded knowledge source files (TXT, MD) and their ingestion lifecycle.
    Statuses: Uploaded -> Processing -> Indexed | Failed
    """
    __tablename__ = "knowledge_documents"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    filename: Mapped[str] = mapped_column(String(255), nullable=False)
    original_filename: Mapped[str] = mapped_column(String(255), nullable=False)
    file_path: Mapped[str] = mapped_column(String(512), nullable=False)
    file_size_bytes: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    file_hash: Mapped[str | None] = mapped_column(String(64), nullable=True, index=True)  # SHA-256
    status: Mapped[str] = mapped_column(String(30), default="Uploaded", nullable=False, index=True)  # Uploaded | Processing | Indexed | Failed
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    chunk_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    extracted_preview: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )

    items: Mapped[List["KnowledgeItem"]] = relationship(
        "KnowledgeItem", back_populates="document", cascade="all, delete-orphan"
    )


class KnowledgeItem(Base):
    """
    Company knowledge base records for grounding Lumen AI responses.
    Categories:
      - company_profile: Identity, philosophy, background
      - services: General services overview
      - broadcast_production: Live tournament broadcasts, overlays, scoring
      - graphics_design: Tournament branding, social, matchday graphics
      - motion_vfx: Intro/outro, teasers, broadcast animations
      - custom_solutions: Bespoke workflows & custom engineering
      - tournament_operations: Event execution, refereeing, coordination
      - portfolio: Verified past works & productions
      - pricing: Service packages & quotation guidelines
      - tms: Future Tournament Management System (NOT yet live)
      - faq: Common questions & studio answers
      - contact: Reaching out, email, project enquiries
      - policies: Terms, timelines, privacy
      - custom: Miscellaneous verified knowledge
    """
    __tablename__ = "knowledge_items"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    category: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    summary: Mapped[str | None] = mapped_column(String(512), nullable=True)
    tags: Mapped[str | None] = mapped_column(String(255), nullable=True)  # comma-separated
    status: Mapped[str] = mapped_column(String(20), default="published", nullable=False, index=True)  # published | draft | archived
    is_verified: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    source_doc_name: Mapped[str | None] = mapped_column(String(255), nullable=True)
    section_heading: Mapped[str | None] = mapped_column(String(255), nullable=True)
    document_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("knowledge_documents.id", ondelete="CASCADE"), nullable=True, index=True)
    display_order: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )

    document: Mapped[Optional[KnowledgeDocument]] = relationship("KnowledgeDocument", back_populates="items")


class LumenAiConversation(Base):
    """Conversations started by visitors or logged-in clients."""
    __tablename__ = "lumen_ai_conversations"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    title: Mapped[str] = mapped_column(String(255), default="New Studio Consultation", nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )

    messages: Mapped[list["LumenAiMessage"]] = relationship(
        "LumenAiMessage", back_populates="conversation", cascade="all, delete-orphan", order_by="LumenAiMessage.id"
    )


class LumenAiMessage(Base):
    """Individual messages inside a conversation."""
    __tablename__ = "lumen_ai_messages"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    conversation_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("lumen_ai_conversations.id", ondelete="CASCADE"), nullable=False, index=True
    )
    sender: Mapped[str] = mapped_column(String(20), nullable=False)  # user | assistant | system
    text: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )

    conversation: Mapped["LumenAiConversation"] = relationship("LumenAiConversation", back_populates="messages")


class LumenAiConfig(Base):
    """Configuration and model control stored in DB (single row)."""
    __tablename__ = "lumen_ai_config"

    id: Mapped[int] = mapped_column(primary_key=True, default=1)
    gemini_api_key: Mapped[str | None] = mapped_column(String(255), nullable=True)
    model_name: Mapped[str] = mapped_column(String(50), default="gemini-3.8-flash", nullable=False)
    system_prompt: Mapped[str | None] = mapped_column(Text, nullable=True)
    temperature: Mapped[float] = mapped_column(Float, default=0.7, nullable=False)
    max_output_tokens: Mapped[int] = mapped_column(Integer, default=1024, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )
