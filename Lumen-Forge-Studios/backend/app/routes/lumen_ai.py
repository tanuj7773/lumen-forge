"""
Lumen AI & Knowledge Base API routes.
Provides public conversational endpoints and restricted admin knowledge management.
"""

from datetime import datetime, timezone
from typing import List, Optional
import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File, Form, status
from pydantic import BaseModel, EmailStr
from sqlalchemy.orm import Session
from sqlalchemy import select, desc, or_

from app.core.database import get_db
from app.core.security import require_admin, get_optional_current_user
from app.models.knowledge import KnowledgeItem, KnowledgeDocument, LumenAiConversation, LumenAiMessage, LumenAiConfig
from app.models.enquiry import Enquiry
from app.models.user import User
from app.services import gemini_service, knowledge_service, gmail_service

router = APIRouter()


# ─── Schemas ──────────────────────────────────────────────────────────────────

class ChatRequest(BaseModel):
    message: str
    conversation_id: Optional[str] = None
    user_name: Optional[str] = None


class ChatResponse(BaseModel):
    conversation_id: str
    reply: str
    sources: List[dict]
    model_used: str


class EnquiryFromChatRequest(BaseModel):
    name: str
    email: str
    organization: Optional[str] = None
    service_required: Optional[str] = None
    project_type: Optional[str] = None
    estimated_budget: Optional[str] = None
    message: str
    conversation_id: Optional[str] = None


class KnowledgeItemCreate(BaseModel):
    category: str
    title: str
    content: str
    summary: Optional[str] = None
    tags: Optional[str] = None
    section_heading: Optional[str] = None
    status: str = "published"
    is_verified: bool = True
    display_order: int = 0


class KnowledgeItemUpdate(BaseModel):
    category: Optional[str] = None
    title: Optional[str] = None
    content: Optional[str] = None
    summary: Optional[str] = None
    tags: Optional[str] = None
    section_heading: Optional[str] = None
    status: Optional[str] = None
    is_verified: Optional[bool] = None
    display_order: Optional[int] = None


class LumenAiConfigUpdate(BaseModel):
    gemini_api_key: Optional[str] = None
    model_name: Optional[str] = None
    system_prompt: Optional[str] = None
    temperature: Optional[float] = None
    max_output_tokens: Optional[int] = None
    is_active: Optional[bool] = None


class TestPreviewRequest(BaseModel):
    prompt: str
    user_name: Optional[str] = None


# ─── Public Lumen AI Endpoints ───────────────────────────────────────────────

@router.post("/lumen-ai/chat", response_model=ChatResponse)
async def chat_with_lumen_ai(
    payload: ChatRequest,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_current_user),
):
    msg_text = payload.message.strip()
    if not msg_text:
        raise HTTPException(status_code=400, detail="Message cannot be empty")

    if len(msg_text) > 2000:
        raise HTTPException(status_code=400, detail="Message exceeds maximum allowed length (2000 characters)")

    # 1. Resolve or create conversation
    conv_id = payload.conversation_id
    conversation = None
    if conv_id:
        conversation = db.get(LumenAiConversation, conv_id)

    if not conversation:
        conv_id = str(uuid.uuid4())
        conversation = LumenAiConversation(
            id=conv_id,
            title=msg_text[:40],
            user_id=current_user.id if current_user else None,
        )
        db.add(conversation)
        db.commit()
        db.refresh(conversation)
    elif current_user and not conversation.user_id:
        conversation.user_id = current_user.id
        db.commit()

    # 2. Record user message
    user_msg = LumenAiMessage(
        conversation_id=conv_id,
        sender="user",
        text=msg_text,
    )
    db.add(user_msg)
    db.commit()

    # 3. Load conversation history
    past_messages = db.execute(
        select(LumenAiMessage)
        .where(LumenAiMessage.conversation_id == conv_id)
        .order_by(LumenAiMessage.id)
    ).scalars().all()

    history = [{"sender": m.sender, "text": m.text} for m in past_messages]

    # Resolve effective user name for personalized address
    resolved_name = (payload.user_name or "").strip()
    if not resolved_name and current_user:
        resolved_name = (
            current_user.full_name
            or current_user.username
            or (current_user.email.split("@")[0].title() if current_user.email else None)
        )

    # 4. Generate grounded, personalized response
    result = await gemini_service.generate_lumen_response(
        db=db,
        user_message=msg_text,
        conversation_history=history,
        user_name=resolved_name or None,
    )

    reply_text = result["reply"]

    # 5. Record assistant response
    ai_msg = LumenAiMessage(
        conversation_id=conv_id,
        sender="assistant",
        text=reply_text,
    )
    db.add(ai_msg)
    conversation.updated_at = datetime.now(timezone.utc)
    db.commit()

    return ChatResponse(
        conversation_id=conv_id,
        reply=reply_text,
        sources=result["sources"],
        model_used=result["model_used"],
    )


@router.get("/lumen-ai/conversations/{conv_id}")
def get_conversation_history(
    conv_id: str,
    db: Session = Depends(get_db),
):
    conversation = db.get(LumenAiConversation, conv_id)
    if not conversation:
        raise HTTPException(status_code=404, detail="Conversation not found")

    messages = db.execute(
        select(LumenAiMessage)
        .where(LumenAiMessage.conversation_id == conv_id)
        .order_by(LumenAiMessage.id)
    ).scalars().all()

    return {
        "id": conversation.id,
        "title": conversation.title,
        "created_at": conversation.created_at.isoformat(),
        "messages": [
            {
                "id": m.id,
                "sender": m.sender,
                "text": m.text,
                "created_at": m.created_at.isoformat(),
            }
            for m in messages
        ],
    }


@router.delete("/lumen-ai/conversations/{conv_id}")
def delete_conversation(
    conv_id: str,
    db: Session = Depends(get_db),
):
    conversation = db.get(LumenAiConversation, conv_id)
    if not conversation:
        return {"message": "Conversation already deleted"}
    db.delete(conversation)
    db.commit()
    return {"message": "Conversation cleared successfully"}


@router.post("/lumen-ai/enquiry")
def submit_enquiry_from_chat(
    data: EnquiryFromChatRequest,
    db: Session = Depends(get_db),
):
    """Directly converts a Lumen AI interaction into an official Studio Enquiry."""
    notes = f"[Submitted via Lumen AI Assistant]"
    if data.conversation_id:
        notes += f" (Conversation: {data.conversation_id})"

    enquiry = Enquiry(
        name=data.name.strip(),
        email=data.email.strip().lower(),
        organization=data.organization.strip() if data.organization else None,
        service_required=data.service_required or "General Esports Production",
        project_type=data.project_type or "Tournament Production",
        estimated_budget=data.estimated_budget,
        message=data.message.strip(),
        status="new",
        internal_notes=notes,
    )
    db.add(enquiry)
    db.commit()
    db.refresh(enquiry)

    try:
        gmail_service.send_enquiry_notification(db=db, enquiry=enquiry)
        gmail_service.send_enquiry_acknowledgement(db=db, enquiry=enquiry)
    except Exception:
        pass

    return {
        "enquiry_id": enquiry.id,
        "message": f"Thank you, {enquiry.name}! Your enquiry #{enquiry.id} has been submitted to the Lumen Forge Studios team.",
    }


# ─── Admin Knowledge Documents Management ────────────────────────────────────

@router.get("/admin/knowledge/documents")
def list_knowledge_documents(
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    """List uploaded knowledge source documents and their ingestion status."""
    docs = db.execute(
        select(KnowledgeDocument).order_by(desc(KnowledgeDocument.updated_at))
    ).scalars().all()
    return [
        {
            "id": d.id,
            "filename": d.filename,
            "original_filename": d.original_filename,
            "file_size_bytes": d.file_size_bytes,
            "file_hash": d.file_hash,
            "status": d.status,
            "error_message": d.error_message,
            "chunk_count": d.chunk_count,
            "extracted_preview": d.extracted_preview,
            "created_at": d.created_at.isoformat() if d.created_at else None,
            "updated_at": d.updated_at.isoformat() if d.updated_at else None,
        }
        for d in docs
    ]


@router.post("/admin/knowledge/upload-doc")
async def upload_knowledge_document(
    file: UploadFile = File(...),
    category: str = Form("custom"),
    title: Optional[str] = Form(None),
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    """
    Accepts TXT or Markdown knowledge documents.
    Extracts text, splits into semantic chunks, and indexes into the database.
    Lifecycle: Uploaded -> Processing -> Indexed | Failed.
    """
    filename = file.filename or "master_knowledge.txt"
    ext = Path(filename).suffix.lower()
    if ext not in [".txt", ".md"]:
        raise HTTPException(status_code=400, detail="Only .txt and .md documents are supported.")

    content_bytes = await file.read()
    try:
        text_content = content_bytes.decode("utf-8")
    except UnicodeDecodeError:
        text_content = content_bytes.decode("latin-1", errors="replace")

    if not text_content.strip():
        raise HTTPException(status_code=400, detail="Uploaded document is empty.")

    # Save physical copy to storage
    storage_dir = Path("./storage")
    storage_dir.mkdir(parents=True, exist_ok=True)
    saved_path = storage_dir / filename
    with open(saved_path, "wb") as f:
        f.write(content_bytes)

    try:
        doc, chunk_count = knowledge_service.ingest_knowledge_document(
            db=db,
            filename=filename,
            raw_content=text_content,
            file_path=str(saved_path),
            force_reprocess=True,
        )
        return {
            "message": f"Successfully indexed '{filename}' into {chunk_count} verified knowledge chunks.",
            "document_id": doc.id,
            "status": doc.status,
            "chunk_count": chunk_count,
        }
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to process and index knowledge document: {str(exc)}"
        )


@router.post("/admin/knowledge/documents/{doc_id}/reprocess")
def reprocess_knowledge_document(
    doc_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    """Reprocess an existing document and re-index its knowledge items."""
    doc = db.get(KnowledgeDocument, doc_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")

    file_path = Path(doc.file_path)
    if not file_path.exists():
        # Check fallback ./storage/<filename>
        fallback = Path("./storage") / doc.filename
        if fallback.exists():
            file_path = fallback
        else:
            raise HTTPException(status_code=404, detail=f"Source file not found at {doc.file_path}")

    with open(file_path, "r", encoding="utf-8", errors="replace") as f:
        text = f.read()

    doc, count = knowledge_service.ingest_knowledge_document(
        db=db,
        filename=doc.filename,
        raw_content=text,
        file_path=str(file_path),
        force_reprocess=True,
    )
    return {
        "message": f"Document '{doc.filename}' reprocessed successfully with {count} chunks.",
        "status": doc.status,
        "chunk_count": count,
    }


@router.delete("/admin/knowledge/documents/{doc_id}")
def delete_knowledge_document(
    doc_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    """Deletes a document and its associated indexed knowledge chunks."""
    doc = db.get(KnowledgeDocument, doc_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")

    # Delete physical file if exists
    try:
        p = Path(doc.file_path)
        if p.exists():
            p.unlink()
    except Exception:
        pass

    db.delete(doc)
    db.commit()
    return {"message": f"Document '{doc.filename}' and its indexed chunks were deleted."}


# ─── Admin Knowledge Items CRUD ───────────────────────────────────────────────

@router.get("/admin/knowledge")
def list_knowledge_items(
    category: Optional[str] = None,
    status: Optional[str] = None,
    search: Optional[str] = None,
    document_id: Optional[int] = None,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    q = select(KnowledgeItem).order_by(KnowledgeItem.display_order, desc(KnowledgeItem.updated_at))
    if category and category != "all":
        q = q.where(KnowledgeItem.category == category)
    if status and status != "all":
        q = q.where(KnowledgeItem.status == status)
    if document_id:
        q = q.where(KnowledgeItem.document_id == document_id)
    if search:
        term = f"%{search.strip()}%"
        q = q.where(
            or_(
                KnowledgeItem.title.ilike(term),
                KnowledgeItem.content.ilike(term),
                KnowledgeItem.tags.ilike(term),
                KnowledgeItem.section_heading.ilike(term),
            )
        )

    items = db.execute(q).scalars().all()
    return [
        {
            "id": i.id,
            "category": i.category,
            "title": i.title,
            "content": i.content,
            "summary": i.summary,
            "tags": i.tags,
            "section_heading": i.section_heading,
            "status": i.status,
            "is_verified": i.is_verified,
            "source_doc_name": i.source_doc_name,
            "document_id": i.document_id,
            "display_order": i.display_order,
            "created_at": i.created_at.isoformat() if i.created_at else None,
            "updated_at": i.updated_at.isoformat() if i.updated_at else None,
        }
        for item in items
    ]


@router.post("/admin/knowledge")
def create_knowledge_item(
    data: KnowledgeItemCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    item = KnowledgeItem(**data.model_dump())
    db.add(item)
    db.commit()
    db.refresh(item)
    return {"message": "Knowledge record created", "id": item.id}


@router.get("/admin/knowledge/{item_id}")
def get_knowledge_item(
    item_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    item = db.get(KnowledgeItem, item_id)
    if not item:
        raise HTTPException(status_code=404, detail="Knowledge item not found")
    return {
        "id": item.id,
        "category": item.category,
        "title": item.title,
        "content": item.content,
        "summary": item.summary,
        "tags": item.tags,
        "section_heading": item.section_heading,
        "status": item.status,
        "is_verified": item.is_verified,
        "display_order": item.display_order,
        "source_doc_name": item.source_doc_name,
        "document_id": item.document_id,
        "created_at": item.created_at.isoformat() if item.created_at else None,
        "updated_at": item.updated_at.isoformat() if item.updated_at else None,
    }


@router.put("/admin/knowledge/{item_id}")
def update_knowledge_item(
    item_id: int,
    data: KnowledgeItemUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    item = db.get(KnowledgeItem, item_id)
    if not item:
        raise HTTPException(status_code=404, detail="Knowledge item not found")

    for k, v in data.model_dump(exclude_unset=True).items():
        setattr(item, k, v)

    item.updated_at = datetime.now(timezone.utc)
    db.commit()
    return {"message": "Knowledge record updated"}


@router.delete("/admin/knowledge/{item_id}")
def delete_knowledge_item(
    item_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    item = db.get(KnowledgeItem, item_id)
    if not item:
        raise HTTPException(status_code=404, detail="Knowledge item not found")
    db.delete(item)
    db.commit()
    return {"message": "Knowledge item deleted"}


@router.post("/admin/knowledge/seed")
def seed_knowledge(
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    """Seeds or resets the knowledge base with the verified company dataset."""
    count = knowledge_service.seed_knowledge_base(db)
    return {"message": f"Knowledge base verified with {count} records."}


# ─── Admin Lumen AI Config & Test Preview ────────────────────────────────────

@router.get("/admin/lumen-ai/config")
def get_lumen_ai_config(
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    cfg = gemini_service.get_active_config(db)
    has_key = bool(cfg.gemini_api_key or settings.GEMINI_API_KEY)
    return {
        "model_name": cfg.model_name,
        "temperature": cfg.temperature,
        "max_output_tokens": cfg.max_output_tokens,
        "system_prompt": cfg.system_prompt,
        "is_active": cfg.is_active,
        "has_api_key": has_key,
        "updated_at": cfg.updated_at.isoformat() if cfg.updated_at else None,
    }


@router.put("/admin/lumen-ai/config")
def update_lumen_ai_config(
    data: LumenAiConfigUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    cfg = gemini_service.get_active_config(db)
    for k, v in data.model_dump(exclude_unset=True).items():
        if k == "gemini_api_key" and v:
            v = v.strip()
        setattr(cfg, k, v)
    cfg.updated_at = datetime.now(timezone.utc)
    db.commit()
    return {"message": "Lumen AI configuration updated successfully"}


@router.post("/admin/lumen-ai/test-preview")
async def test_preview_response(
    data: TestPreviewRequest,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    """Allows administrators to preview how Lumen AI will answer using grounded knowledge."""
    result = await gemini_service.generate_lumen_response(
        db=db,
        user_message=data.prompt,
        conversation_history=[],
        user_name=data.user_name,
    )
    return {
        "reply": result["reply"],
        "sources": result["sources"],
        "model_used": result["model_used"],
    }
