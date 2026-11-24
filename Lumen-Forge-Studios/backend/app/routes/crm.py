"""
Lumen Forge Studios — CRM & Commercial Operations Router (Chunk 7 - Task 1)
Handles Clients, Client Contacts, Leads & Enquiries, Quotations & Items,
Commercial Projects & Milestones, and Activity Timeline.
"""
from datetime import datetime, timezone
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query, status, Response
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from sqlalchemy import select, func, or_, desc

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.user import User
from app.models.tms import UserRole
from app.models.crm import (
    CrmClient,
    CrmClientContact,
    CrmLead,
    CrmQuotation,
    CrmQuotationItem,
    CrmProject,
    CrmProjectMilestone,
    FinInvoice,
    CrmActivityTimeline,
)
from app.services import notify_service

router = APIRouter(prefix="/crm", tags=["CRM & Commercial Operations"])


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def is_crm_authorized(user: User) -> bool:
    """Super Admin / Owner or Staff with management/crm permissions."""
    role = getattr(user, "role", "")
    if getattr(user, "is_superuser", False) or role in ("super_admin", "superadmin", "platform_admin", "admin", "owner"):
        return True
    if role in ("manager", "event_manager", "finance_staff", "staff"):
        return True
    return False


def require_crm_access(current_user: User = Depends(get_current_user)) -> User:
    if not is_crm_authorized(current_user):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Forbidden: CRM workspace access requires Owner or Management authorization."
        )
    return current_user


def log_crm_activity(
    db: Session,
    user_id: int,
    activity_type: str,
    title: str,
    description: Optional[str] = None,
    client_id: Optional[int] = None,
    lead_id: Optional[int] = None,
    project_id: Optional[int] = None,
    invoice_id: Optional[int] = None,
    metadata_json: Optional[dict] = None,
) -> CrmActivityTimeline:
    entry = CrmActivityTimeline(
        client_id=client_id,
        lead_id=lead_id,
        project_id=project_id,
        invoice_id=invoice_id,
        activity_type=activity_type,
        title=title,
        description=description,
        user_id=user_id,
        metadata_json=metadata_json or {},
        created_at=_utc_now(),
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return entry


# ============================================================================
# SCHEMAS
# ============================================================================

class ClientCreateSchema(BaseModel):
    name: str = Field(..., min_length=2)
    client_type: str = "company"
    primary_contact_name: str
    designation: Optional[str] = None
    email: str
    phone: Optional[str] = None
    country: str = "India"
    state: Optional[str] = None
    city: Optional[str] = None
    website: Optional[str] = None
    billing_address: Optional[str] = None
    gstin: Optional[str] = None
    status: str = "active"
    internal_notes: Optional[str] = None


class ContactCreateSchema(BaseModel):
    name: str
    designation: Optional[str] = None
    email: str
    phone: Optional[str] = None
    is_primary: bool = False


class LeadCreateSchema(BaseModel):
    title: str
    client_id: Optional[int] = None
    contact_name: str
    contact_email: str
    contact_phone: Optional[str] = None
    company_name: Optional[str] = None
    service_category: str = "tournament_production"
    estimated_budget: float = 0.0
    currency: str = "INR"
    expected_date: Optional[datetime] = None
    lead_source: str = "direct"
    priority: str = "medium"
    status: str = "new"
    assigned_staff_id: Optional[int] = None
    next_followup_at: Optional[datetime] = None
    internal_notes: Optional[str] = None


class QuotationItemInput(BaseModel):
    service_name: str
    description: Optional[str] = None
    quantity: float = 1.0
    unit: str = "item"
    unit_price: float
    discount: float = 0.0
    tax_rate: float = 18.0


class QuotationCreateSchema(BaseModel):
    client_id: int
    lead_id: Optional[int] = None
    title: str
    description: Optional[str] = None
    currency: str = "INR"
    tax_rate: float = 18.0
    discount_amount: float = 0.0
    expiry_date: Optional[datetime] = None
    payment_terms: Optional[str] = None
    terms_and_conditions: Optional[str] = None
    notes_and_exclusions: Optional[str] = None
    milestone_schedule: Optional[list] = None
    items: List[QuotationItemInput]


class ProjectCreateSchema(BaseModel):
    client_id: int
    quotation_id: Optional[int] = None
    tournament_id: Optional[int] = None
    name: str
    category: str = "tournament_production"
    description: Optional[str] = None
    contracted_amount: float = 0.0
    currency: str = "INR"
    project_manager_id: Optional[int] = None
    status: str = "confirmed"
    start_date: Optional[datetime] = None
    expected_completion_date: Optional[datetime] = None
    notes: Optional[str] = None


class MilestoneCreateSchema(BaseModel):
    title: str
    description: Optional[str] = None
    allocated_amount: float = 0.0
    due_date: Optional[datetime] = None
    status: str = "pending"
    assigned_staff_id: Optional[int] = None


# ============================================================================
# 1. CRM OVERVIEW DASHBOARD
# ============================================================================

@router.get("/overview")
def get_crm_overview(
    current_user: User = Depends(require_crm_access),
    db: Session = Depends(get_db),
):
    """Centralized CRM workspace KPI indicators based on actual DB records."""
    require_crm_access(current_user)
    total_clients = db.execute(select(func.count(CrmClient.id))).scalar_one()
    active_clients = db.execute(select(func.count(CrmClient.id)).where(CrmClient.status == "active", CrmClient.is_archived == False)).scalar_one()
    
    total_leads = db.execute(select(func.count(CrmLead.id))).scalar_one()
    open_leads = db.execute(select(func.count(CrmLead.id)).where(CrmLead.status.notin_(["won", "lost"]))).scalar_one()
    new_enquiries = db.execute(select(func.count(CrmLead.id)).where(CrmLead.status == "new")).scalar_one()
    
    pending_followups = db.execute(
        select(func.count(CrmLead.id)).where(
            CrmLead.next_followup_at <= _utc_now(),
            CrmLead.status.notin_(["won", "lost"])
        )
    ).scalar_one()

    proposals_awaiting = db.execute(
        select(func.count(CrmQuotation.id)).where(CrmQuotation.status.in_(["pending_approval", "sent"]))
    ).scalar_one()

    confirmed_projects = db.execute(
        select(func.count(CrmProject.id)).where(CrmProject.status.in_(["confirmed", "scheduled", "in_progress"]))
    ).scalar_one()

    recent_activities = db.execute(
        select(CrmActivityTimeline).order_by(desc(CrmActivityTimeline.created_at)).limit(10)
    ).scalars().all()

    return {
        "metrics": {
            "total_clients": total_clients,
            "active_clients": active_clients,
            "total_leads": total_leads,
            "open_leads": open_leads,
            "new_enquiries": new_enquiries,
            "pending_followups": pending_followups,
            "proposals_awaiting_response": proposals_awaiting,
            "confirmed_projects": confirmed_projects,
        },
        "recent_activities": [
            {
                "id": a.id,
                "activity_type": a.activity_type,
                "title": a.title,
                "description": a.description,
                "created_at": a.created_at.isoformat() if a.created_at else None,
            }
            for a in recent_activities
        ],
    }


# ============================================================================
# 2. CLIENT MANAGEMENT
# ============================================================================

@router.get("/clients")
def list_clients(
    status_filter: Optional[str] = Query(None, alias="status"),
    search: Optional[str] = Query(None),
    include_archived: bool = Query(False),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    current_user: User = Depends(require_crm_access),
    db: Session = Depends(get_db),
):
    query = select(CrmClient)
    if not include_archived:
        query = query.where(CrmClient.is_archived == False)
    if status_filter:
        query = query.where(CrmClient.status == status_filter)
    if search:
        s = f"%{search.strip()}%"
        query = query.where(
            or_(
                CrmClient.name.ilike(s),
                CrmClient.email.ilike(s),
                CrmClient.client_ref.ilike(s),
                CrmClient.city.ilike(s),
            )
        )
    
    total = db.execute(select(func.count()).select_from(query.subquery())).scalar_one()
    clients = db.execute(query.order_by(desc(CrmClient.created_at)).offset(offset).limit(limit)).scalars().all()

    return {
        "total": total,
        "clients": [
            {
                "id": c.id,
                "client_ref": c.client_ref,
                "name": c.name,
                "client_type": c.client_type,
                "primary_contact_name": c.primary_contact_name,
                "email": c.email,
                "phone": c.phone,
                "city": c.city,
                "country": c.country,
                "status": c.status,
                "is_archived": c.is_archived,
                "created_at": c.created_at.isoformat() if c.created_at else None,
            }
            for c in clients
        ]
    }


@router.post("/clients")
def create_client(
    data: ClientCreateSchema,
    force_duplicate: bool = Query(False),
    current_user: User = Depends(require_crm_access),
    db: Session = Depends(get_db),
):
    # Duplicate prevention check
    existing = db.execute(
        select(CrmClient).where(
            or_(
                CrmClient.email == data.email.strip().lower(),
                func.lower(CrmClient.name) == data.name.strip().lower()
            ),
            CrmClient.is_archived == False
        )
    ).scalars().first()

    if existing and not force_duplicate:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Duplicate client detected: Client '{existing.name}' with email '{existing.email}' already exists (Ref: {existing.client_ref}). Pass force_duplicate=true to confirm creation."
        )

    # Collision-safe client reference ID
    count = db.execute(select(func.count(CrmClient.id))).scalar_one() + 1
    client_ref = f"LF-CL-{count:04d}"

    client = CrmClient(
        client_ref=client_ref,
        name=data.name.strip(),
        client_type=data.client_type,
        primary_contact_name=data.primary_contact_name.strip(),
        designation=data.designation,
        email=data.email.strip().lower(),
        phone=data.phone,
        country=data.country,
        state=data.state,
        city=data.city,
        website=data.website,
        billing_address=data.billing_address,
        gstin=data.gstin,
        status=data.status,
        internal_notes=data.internal_notes,
        relationship_manager_id=current_user.id,
        created_at=_utc_now(),
    )
    db.add(client)
    db.commit()
    db.refresh(client)

    # Create initial primary contact
    contact = CrmClientContact(
        client_id=client.id,
        name=data.primary_contact_name,
        designation=data.designation,
        email=data.email,
        phone=data.phone,
        is_primary=True,
        created_at=_utc_now(),
    )
    db.add(contact)
    db.commit()

    log_crm_activity(
        db=db,
        user_id=current_user.id,
        activity_type="client_created",
        title=f"Client '{client.name}' created",
        description=f"New {client.client_type} client registered with reference {client.client_ref}",
        client_id=client.id,
    )

    return {"status": "ok", "client_id": client.id, "client_ref": client.client_ref, "message": "Client registered successfully."}


@router.get("/clients/{client_id}")
def get_client_detail(
    client_id: int,
    current_user: User = Depends(require_crm_access),
    db: Session = Depends(get_db),
):
    client = db.get(CrmClient, client_id)
    if not client:
        raise HTTPException(status_code=404, detail="Client not found")

    contacts = db.execute(select(CrmClientContact).where(CrmClientContact.client_id == client_id)).scalars().all()
    quotations = db.execute(select(CrmQuotation).where(CrmQuotation.client_id == client_id).order_by(desc(CrmQuotation.created_at))).scalars().all()
    projects = db.execute(select(CrmProject).where(CrmProject.client_id == client_id).order_by(desc(CrmProject.created_at))).scalars().all()
    invoices = db.execute(select(FinInvoice).where(FinInvoice.client_id == client_id).order_by(desc(FinInvoice.created_at))).scalars().all()
    timeline = db.execute(select(CrmActivityTimeline).where(CrmActivityTimeline.client_id == client_id).order_by(desc(CrmActivityTimeline.created_at)).limit(20)).scalars().all()

    return {
        "client": {
            "id": client.id,
            "client_ref": client.client_ref,
            "name": client.name,
            "client_type": client.client_type,
            "primary_contact_name": client.primary_contact_name,
            "designation": client.designation,
            "email": client.email,
            "phone": client.phone,
            "country": client.country,
            "state": client.state,
            "city": client.city,
            "website": client.website,
            "billing_address": client.billing_address,
            "gstin": client.gstin,
            "status": client.status,
            "is_archived": client.is_archived,
            "internal_notes": client.internal_notes,
            "created_at": client.created_at.isoformat() if client.created_at else None,
        },
        "contacts": [
            {"id": c.id, "name": c.name, "designation": c.designation, "email": c.email, "phone": c.phone, "is_primary": c.is_primary}
            for c in contacts
        ],
        "quotations_count": len(quotations),
        "projects_count": len(projects),
        "invoices_count": len(invoices),
        "timeline": [
            {"id": t.id, "activity_type": t.activity_type, "title": t.title, "description": t.description, "created_at": t.created_at.isoformat()}
            for t in timeline
        ]
    }


@router.put("/clients/{client_id}")
def update_client(
    client_id: int,
    data: ClientCreateSchema,
    current_user: User = Depends(require_crm_access),
    db: Session = Depends(get_db),
):
    client = db.get(CrmClient, client_id)
    if not client:
        raise HTTPException(status_code=404, detail="Client not found")

    client.name = data.name.strip()
    client.client_type = data.client_type
    client.primary_contact_name = data.primary_contact_name
    client.designation = data.designation
    client.email = data.email.strip().lower()
    client.phone = data.phone
    client.country = data.country
    client.state = data.state
    client.city = data.city
    client.website = data.website
    client.billing_address = data.billing_address
    client.gstin = data.gstin
    client.status = data.status
    client.internal_notes = data.internal_notes
    db.commit()

    return {"status": "ok", "message": "Client updated successfully"}


@router.post("/clients/{client_id}/archive")
def archive_client(
    client_id: int,
    current_user: User = Depends(require_crm_access),
    db: Session = Depends(get_db),
):
    client = db.get(CrmClient, client_id)
    if not client:
        raise HTTPException(status_code=404, detail="Client not found")

    client.is_archived = True
    client.status = "archived"
    db.commit()

    log_crm_activity(
        db=db,
        user_id=current_user.id,
        activity_type="client_archived",
        title=f"Client '{client.name}' archived",
        description="Client archived without destroying historical projects or invoices",
        client_id=client.id,
    )
    return {"status": "ok", "message": "Client archived successfully"}


@router.post("/clients/{client_id}/restore")
def restore_client(
    client_id: int,
    current_user: User = Depends(require_crm_access),
    db: Session = Depends(get_db),
):
    client = db.get(CrmClient, client_id)
    if not client:
        raise HTTPException(status_code=404, detail="Client not found")

    client.is_archived = False
    client.status = "active"
    db.commit()

    log_crm_activity(
        db=db,
        user_id=current_user.id,
        activity_type="client_restored",
        title=f"Client '{client.name}' restored",
        client_id=client.id,
    )
    return {"status": "ok", "message": "Client restored successfully"}


@router.post("/clients/{client_id}/contacts")
def add_client_contact(
    client_id: int,
    data: ContactCreateSchema,
    current_user: User = Depends(require_crm_access),
    db: Session = Depends(get_db),
):
    client = db.get(CrmClient, client_id)
    if not client:
        raise HTTPException(status_code=404, detail="Client not found")

    if data.is_primary:
        # Demote existing primary contacts
        existing_primaries = db.execute(
            select(CrmClientContact).where(CrmClientContact.client_id == client_id, CrmClientContact.is_primary == True)
        ).scalars().all()
        for p in existing_primaries:
            p.is_primary = False

    contact = CrmClientContact(
        client_id=client_id,
        name=data.name,
        designation=data.designation,
        email=data.email.strip().lower(),
        phone=data.phone,
        is_primary=data.is_primary,
        created_at=_utc_now(),
    )
    db.add(contact)
    db.commit()
    db.refresh(contact)
    return {"status": "ok", "contact_id": contact.id, "message": "Contact person added."}


# ============================================================================
# 3. LEADS & ENQUIRY WORKFLOW
# ============================================================================

@router.get("/leads")
def list_leads(
    status_filter: Optional[str] = Query(None, alias="status"),
    source: Optional[str] = Query(None),
    priority: Optional[str] = Query(None),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    current_user: User = Depends(require_crm_access),
    db: Session = Depends(get_db),
):
    query = select(CrmLead)
    if status_filter:
        query = query.where(CrmLead.status == status_filter)
    if source:
        query = query.where(CrmLead.lead_source == source)
    if priority:
        query = query.where(CrmLead.priority == priority)

    total = db.execute(select(func.count()).select_from(query.subquery())).scalar_one()
    leads = db.execute(query.order_by(desc(CrmLead.created_at)).offset(offset).limit(limit)).scalars().all()

    return {
        "total": total,
        "leads": [
            {
                "id": l.id,
                "lead_ref": l.lead_ref,
                "title": l.title,
                "client_id": l.client_id,
                "contact_name": l.contact_name,
                "contact_email": l.contact_email,
                "company_name": l.company_name,
                "service_category": l.service_category,
                "estimated_budget": l.estimated_budget,
                "currency": l.currency,
                "lead_source": l.lead_source,
                "priority": l.priority,
                "status": l.status,
                "next_followup_at": l.next_followup_at.isoformat() if l.next_followup_at else None,
                "created_at": l.created_at.isoformat() if l.created_at else None,
            }
            for l in leads
        ]
    }


@router.post("/leads")
def create_lead(
    data: LeadCreateSchema,
    current_user: User = Depends(require_crm_access),
    db: Session = Depends(get_db),
):
    count = db.execute(select(func.count(CrmLead.id))).scalar_one() + 1
    lead_ref = f"LF-LD-{count:04d}"

    lead = CrmLead(
        lead_ref=lead_ref,
        title=data.title,
        client_id=data.client_id,
        contact_name=data.contact_name,
        contact_email=data.contact_email.strip().lower(),
        contact_phone=data.contact_phone,
        company_name=data.company_name,
        service_category=data.service_category,
        estimated_budget=data.estimated_budget,
        currency=data.currency,
        expected_date=data.expected_date,
        lead_source=data.lead_source,
        priority=data.priority,
        status=data.status,
        assigned_staff_id=data.assigned_staff_id or current_user.id,
        next_followup_at=data.next_followup_at,
        internal_notes=data.internal_notes,
        created_at=_utc_now(),
    )
    db.add(lead)
    db.commit()
    db.refresh(lead)

    log_crm_activity(
        db=db,
        user_id=current_user.id,
        activity_type="enquiry_received",
        title=f"Lead '{lead.title}' created ({lead.lead_ref})",
        description=f"Source: {lead.lead_source}, Budget: {lead.currency} {lead.estimated_budget:,.2f}",
        lead_id=lead.id,
        client_id=lead.client_id,
    )

    # Trigger internal notification for assigned staff
    if lead.assigned_staff_id:
        notify_service.create_notification(
            db=db,
            user_ids=[lead.assigned_staff_id],
            title="New Lead Assigned",
            body=f"You have been assigned lead '{lead.title}' (Ref: {lead.lead_ref}).",
            channel="in_app",
            event_type="crm",
            link="/admin/crm",
        )

    return {"status": "ok", "lead_id": lead.id, "lead_ref": lead.lead_ref}


@router.put("/leads/{lead_id}")
def update_lead(
    lead_id: int,
    status_val: Optional[str] = Query(None, alias="status"),
    priority: Optional[str] = Query(None),
    next_followup_at: Optional[datetime] = Query(None),
    lost_reason: Optional[str] = Query(None),
    internal_notes: Optional[str] = Query(None),
    current_user: User = Depends(require_crm_access),
    db: Session = Depends(get_db),
):
    lead = db.get(CrmLead, lead_id)
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")

    old_status = lead.status
    if isinstance(status_val, str) and status_val:
        valid_statuses = ("new", "contacted", "qualified", "proposal_required", "proposal_sent", "negotiation", "won", "lost", "on_hold")
        if status_val not in valid_statuses:
            raise HTTPException(status_code=400, detail=f"Invalid lead status: {status_val}")
        lead.status = status_val
    if isinstance(priority, str) and priority:
        lead.priority = priority
    if isinstance(next_followup_at, datetime):
        lead.next_followup_at = next_followup_at
    if isinstance(lost_reason, str):
        lead.lost_reason = lost_reason
    if isinstance(internal_notes, str):
        lead.internal_notes = internal_notes

    db.commit()

    if isinstance(status_val, str) and status_val and status_val != old_status:
        log_crm_activity(
            db=db,
            user_id=current_user.id,
            activity_type="lead_status_changed",
            title=f"Lead status transitioned to {status_val}",
            description=f"Status changed from {old_status} to {status_val}. Reason: {lost_reason or 'N/A'}",
            lead_id=lead.id,
            client_id=lead.client_id,
        )

    return {"status": "ok", "message": "Lead updated successfully"}


@router.post("/leads/{lead_id}/convert")
def convert_lead_to_client(
    lead_id: int,
    current_user: User = Depends(require_crm_access),
    db: Session = Depends(get_db),
):
    """Converts a qualified lead into an active Client record without duplicating existing entities."""
    lead = db.get(CrmLead, lead_id)
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")

    # If lead already linked to a client, return that client
    if lead.client_id:
        client = db.get(CrmClient, lead.client_id)
        if client:
            lead.status = "won"
            db.commit()
            return {"status": "ok", "client_id": client.id, "client_ref": client.client_ref, "message": "Lead already linked to client."}

    # Otherwise create client from lead data
    count = db.execute(select(func.count(CrmClient.id))).scalar_one() + 1
    client_ref = f"LF-CL-{count:04d}"
    client_name = lead.company_name or lead.contact_name

    client = CrmClient(
        client_ref=client_ref,
        name=client_name,
        client_type="company" if lead.company_name else "individual",
        primary_contact_name=lead.contact_name,
        email=lead.contact_email,
        phone=lead.contact_phone,
        status="active",
        relationship_manager_id=current_user.id,
        internal_notes=f"Converted from Lead {lead.lead_ref}. {lead.internal_notes or ''}",
        created_at=_utc_now(),
    )
    db.add(client)
    db.commit()
    db.refresh(client)

    # Link lead
    lead.client_id = client.id
    lead.status = "won"
    db.commit()

    log_crm_activity(
        db=db,
        user_id=current_user.id,
        activity_type="lead_converted",
        title=f"Lead {lead.lead_ref} converted to Client {client.client_ref}",
        client_id=client.id,
        lead_id=lead.id,
    )

    return {"status": "ok", "client_id": client.id, "client_ref": client.client_ref, "message": "Lead converted to Client successfully."}


# ============================================================================
# 4. SERVICES & QUOTATIONS WORKFLOW
# ============================================================================

@router.get("/quotations")
def list_quotations(
    client_id: Optional[int] = Query(None),
    status_filter: Optional[str] = Query(None, alias="status"),
    current_user: User = Depends(require_crm_access),
    db: Session = Depends(get_db),
):
    query = select(CrmQuotation).where(CrmQuotation.is_latest == True)
    if client_id:
        query = query.where(CrmQuotation.client_id == client_id)
    if status_filter:
        query = query.where(CrmQuotation.status == status_filter)

    quotations = db.execute(query.order_by(desc(CrmQuotation.created_at))).scalars().all()
    return {
        "quotations": [
            {
                "id": q.id,
                "quotation_number": q.quotation_number,
                "version": q.version,
                "client_id": q.client_id,
                "title": q.title,
                "currency": q.currency,
                "subtotal": q.subtotal,
                "discount_amount": q.discount_amount,
                "tax_amount": q.tax_amount,
                "grand_total": q.grand_total,
                "status": q.status,
                "issue_date": q.issue_date.isoformat() if q.issue_date else None,
                "expiry_date": q.expiry_date.isoformat() if q.expiry_date else None,
            }
            for q in quotations
        ]
    }


@router.post("/quotations")
def create_quotation(
    data: QuotationCreateSchema,
    current_user: User = Depends(require_crm_access),
    db: Session = Depends(get_db),
):
    client = db.get(CrmClient, data.client_id)
    if not client:
        raise HTTPException(status_code=404, detail="Client not found")

    year = datetime.now().year
    count = db.execute(select(func.count(CrmQuotation.id))).scalar_one() + 1
    quotation_number = f"LF-QT-{year}-{count:03d}"

    # Server-side accurate calculation
    subtotal = 0.0
    for item in data.items:
        line_base = (item.quantity * item.unit_price) - item.discount
        subtotal += max(0.0, line_base)

    discounted_subtotal = max(0.0, subtotal - data.discount_amount)
    tax_amount = round(discounted_subtotal * (data.tax_rate / 100.0), 2)
    grand_total = round(discounted_subtotal + tax_amount, 2)

    quotation = CrmQuotation(
        quotation_number=quotation_number,
        version=1,
        client_id=data.client_id,
        lead_id=data.lead_id,
        title=data.title,
        description=data.description,
        status="draft",
        currency=data.currency,
        subtotal=subtotal,
        discount_amount=data.discount_amount,
        tax_rate=data.tax_rate,
        tax_amount=tax_amount,
        grand_total=grand_total,
        issue_date=_utc_now(),
        expiry_date=data.expiry_date,
        payment_terms=data.payment_terms or "50% Advance on project confirmation, 50% on completion.",
        terms_and_conditions=data.terms_and_conditions or "Quotation valid for 30 days from date of issue.",
        notes_and_exclusions=data.notes_and_exclusions,
        milestone_schedule=data.milestone_schedule,
        prepared_by_user_id=current_user.id,
        is_latest=True,
        created_at=_utc_now(),
    )
    db.add(quotation)
    db.commit()
    db.refresh(quotation)

    # Insert items
    for item in data.items:
        total_p = max(0.0, (item.quantity * item.unit_price) - item.discount)
        q_item = CrmQuotationItem(
            quotation_id=quotation.id,
            service_name=item.service_name,
            description=item.description,
            quantity=item.quantity,
            unit=item.unit,
            unit_price=item.unit_price,
            discount=item.discount,
            tax_rate=item.tax_rate,
            total_price=round(total_p, 2),
        )
        db.add(q_item)

    db.commit()

    log_crm_activity(
        db=db,
        user_id=current_user.id,
        activity_type="quotation_created",
        title=f"Quotation {quotation.quotation_number} created",
        description=f"Amount: {quotation.currency} {quotation.grand_total:,.2f} for client {client.name}",
        client_id=client.id,
    )

    return {
        "status": "ok",
        "quotation_id": quotation.id,
        "quotation_number": quotation.quotation_number,
        "grand_total": quotation.grand_total,
    }


@router.get("/quotations/{quotation_id}")
def get_quotation_detail(
    quotation_id: int,
    current_user: User = Depends(require_crm_access),
    db: Session = Depends(get_db),
):
    q = db.get(CrmQuotation, quotation_id)
    if not q:
        raise HTTPException(status_code=404, detail="Quotation not found")

    items = db.execute(select(CrmQuotationItem).where(CrmQuotationItem.quotation_id == quotation_id)).scalars().all()
    client = db.get(CrmClient, q.client_id)

    return {
        "quotation": {
            "id": q.id,
            "quotation_number": q.quotation_number,
            "version": q.version,
            "title": q.title,
            "description": q.description,
            "status": q.status,
            "currency": q.currency,
            "subtotal": q.subtotal,
            "discount_amount": q.discount_amount,
            "tax_rate": q.tax_rate,
            "tax_amount": q.tax_amount,
            "grand_total": q.grand_total,
            "issue_date": q.issue_date.isoformat() if q.issue_date else None,
            "expiry_date": q.expiry_date.isoformat() if q.expiry_date else None,
            "payment_terms": q.payment_terms,
            "terms_and_conditions": q.terms_and_conditions,
            "notes_and_exclusions": q.notes_and_exclusions,
            "milestone_schedule": q.milestone_schedule,
            "is_latest": q.is_latest,
        },
        "client": {
            "id": client.id,
            "name": client.name,
            "email": client.email,
            "phone": client.phone,
            "billing_address": client.billing_address,
            "gstin": client.gstin,
        } if client else None,
        "items": [
            {
                "id": it.id,
                "service_name": it.service_name,
                "description": it.description,
                "quantity": it.quantity,
                "unit": it.unit,
                "unit_price": it.unit_price,
                "discount": it.discount,
                "tax_rate": it.tax_rate,
                "total_price": it.total_price,
            }
            for it in items
        ]
    }


@router.put("/quotations/{quotation_id}/status")
def update_quotation_status(
    quotation_id: int,
    status_val: str = Query(..., alias="status"),
    current_user: User = Depends(require_crm_access),
    db: Session = Depends(get_db),
):
    q = db.get(CrmQuotation, quotation_id)
    if not q:
        raise HTTPException(status_code=404, detail="Quotation not found")

    # Protection: An already accepted quotation cannot be silently altered or reverted without revision
    if q.status == "accepted" and status_val != "accepted":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot alter the status of an already accepted quotation. Create a revised quotation version instead."
        )

    valid_statuses = ("draft", "pending_approval", "approved", "sent", "viewed", "accepted", "rejected", "expired", "cancelled")
    if status_val not in valid_statuses:
        raise HTTPException(status_code=400, detail=f"Invalid quotation status: {status_val}")

    q.status = status_val
    if status_val == "approved":
        q.approved_by_user_id = current_user.id
    db.commit()

    log_crm_activity(
        db=db,
        user_id=current_user.id,
        activity_type=f"quotation_{status_val}",
        title=f"Quotation {q.quotation_number} status updated to {status_val}",
        client_id=q.client_id,
    )

    return {"status": "ok", "quotation_number": q.quotation_number, "new_status": q.status}


@router.post("/quotations/{quotation_id}/revise")
def revise_quotation(
    quotation_id: int,
    data: QuotationCreateSchema,
    current_user: User = Depends(require_crm_access),
    db: Session = Depends(get_db),
):
    """Creates a new version of an existing quotation while preserving historical records."""
    old_q = db.get(CrmQuotation, quotation_id)
    if not old_q:
        raise HTTPException(status_code=404, detail="Original quotation not found")

    old_q.is_latest = False
    new_version = old_q.version + 1
    new_number = f"{old_q.quotation_number.split('-v')[0]}-v{new_version}"

    subtotal = sum(max(0.0, (it.quantity * it.unit_price) - it.discount) for it in data.items)
    discounted = max(0.0, subtotal - data.discount_amount)
    tax = round(discounted * (data.tax_rate / 100.0), 2)
    grand_total = round(discounted + tax, 2)

    new_q = CrmQuotation(
        quotation_number=new_number,
        version=new_version,
        client_id=data.client_id,
        lead_id=old_q.lead_id,
        title=data.title,
        description=data.description,
        status="draft",
        currency=data.currency,
        subtotal=subtotal,
        discount_amount=data.discount_amount,
        tax_rate=data.tax_rate,
        tax_amount=tax,
        grand_total=grand_total,
        issue_date=_utc_now(),
        expiry_date=data.expiry_date or old_q.expiry_date,
        payment_terms=data.payment_terms or old_q.payment_terms,
        terms_and_conditions=data.terms_and_conditions or old_q.terms_and_conditions,
        notes_and_exclusions=data.notes_and_exclusions,
        milestone_schedule=data.milestone_schedule or old_q.milestone_schedule,
        prepared_by_user_id=current_user.id,
        is_latest=True,
        parent_quotation_id=old_q.id,
        created_at=_utc_now(),
    )
    db.add(new_q)
    db.commit()
    db.refresh(new_q)

    for it in data.items:
        tot = max(0.0, (it.quantity * it.unit_price) - it.discount)
        qi = CrmQuotationItem(
            quotation_id=new_q.id,
            service_name=it.service_name,
            description=it.description,
            quantity=it.quantity,
            unit=it.unit,
            unit_price=it.unit_price,
            discount=it.discount,
            tax_rate=it.tax_rate,
            total_price=round(tot, 2),
        )
        db.add(qi)
    db.commit()

    log_crm_activity(
        db=db,
        user_id=current_user.id,
        activity_type="quotation_revised",
        title=f"Quotation {old_q.quotation_number} revised to {new_q.quotation_number}",
        client_id=old_q.client_id,
    )

    return {"status": "ok", "quotation_id": new_q.id, "quotation_number": new_q.quotation_number, "version": new_version}


@router.get("/quotations/{quotation_id}/document")
def get_quotation_document(
    quotation_id: int,
    current_user: User = Depends(require_crm_access),
    db: Session = Depends(get_db),
):
    """Generates a professional, branded printable HTML quotation for browser print / PDF export."""
    q = db.get(CrmQuotation, quotation_id)
    if not q:
        raise HTTPException(status_code=404, detail="Quotation not found")
    client = db.get(CrmClient, q.client_id)
    items = db.execute(select(CrmQuotationItem).where(CrmQuotationItem.quotation_id == quotation_id)).scalars().all()

    item_rows = "".join([
        f"""
        <tr>
            <td style="padding:12px; border-bottom:1px solid #24212D; color:#FFF;">{it.service_name}<br><small style="color:#94A3B8;">{it.description or ''}</small></td>
            <td style="padding:12px; border-bottom:1px solid #24212D; text-align:center;">{it.quantity} {it.unit}</td>
            <td style="padding:12px; border-bottom:1px solid #24212D; text-align:right;">{q.currency} {it.unit_price:,.2f}</td>
            <td style="padding:12px; border-bottom:1px solid #24212D; text-align:right;">{q.currency} {it.discount:,.2f}</td>
            <td style="padding:12px; border-bottom:1px solid #24212D; text-align:right; font-weight:700; color:#8B5CF6;">{q.currency} {it.total_price:,.2f}</td>
        </tr>
        """
        for it in items
    ])

    html = f"""
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="utf-8">
        <title>Quotation {q.quotation_number} — Lumen Forge Studios</title>
        <style>
            @page {{ size: A4; margin: 20mm; }}
            body {{ font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background:#08080D; color:#E2E8F0; margin:0; padding:24px; }}
            .container {{ max-width:850px; margin:0 auto; background:#101016; border:1px solid #24212D; border-radius:12px; padding:32px; }}
            .header {{ display:flex; justify-content:space-between; align-items:center; border-bottom:2px solid #7028E8; padding-bottom:20px; }}
            .logo {{ font-size:24px; font-weight:800; letter-spacing:0.08em; color:#FFF; }}
            .logo span {{ color:#8B5CF6; }}
            .badge {{ background:rgba(112,40,232,0.2); border:1px solid #8B5CF6; color:#A78BFA; padding:4px 12px; border-radius:999px; font-size:12px; font-weight:700; text-transform:uppercase; }}
            .details-grid {{ display:grid; grid-template-columns:1fr 1fr; gap:24px; margin:28px 0; }}
            table {{ width:100%; border-collapse:collapse; margin:24px 0; font-size:14px; }}
            th {{ background:#1A1825; padding:12px; text-align:left; color:#94A3B8; text-transform:uppercase; font-size:11px; letter-spacing:0.05em; border-bottom:1px solid #24212D; }}
            .totals {{ margin-left:auto; width:300px; margin-top:20px; }}
            .total-row {{ display:flex; justify-content:space-between; padding:8px 0; font-size:14px; color:#94A3B8; }}
            .grand-total {{ border-top:2px solid #7028E8; padding-top:12px; font-size:18px; font-weight:800; color:#FFF; }}
            .terms {{ margin-top:40px; padding:20px; background:#1A1825; border-radius:8px; border:1px solid #24212D; font-size:12px; color:#94A3B8; }}
            @media print {{
                body {{ background:#FFF !important; color:#000 !important; }}
                .container {{ background:#FFF !important; border:none !important; color:#000 !important; }}
                th {{ background:#F1F5F9 !important; color:#334155 !important; border-bottom:1px solid #CBD5E1 !important; }}
                td {{ border-bottom:1px solid #E2E8F0 !important; color:#000 !important; }}
                .logo, .grand-total {{ color:#000 !important; }}
                .terms {{ background:#F8FAFC !important; border:1px solid #E2E8F0 !important; color:#475569 !important; }}
                .no-print {{ display:none !important; }}
            }}
        </style>
    </head>
    <body>
        <div class="no-print" style="text-align:right; max-width:850px; margin:0 auto 16px auto;">
            <button onclick="window.print()" style="background:#7028E8; color:#FFF; border:none; padding:10px 20px; border-radius:8px; font-weight:700; cursor:pointer;">Print / Save PDF</button>
        </div>
        <div class="container">
            <div class="header">
                <div>
                    <div class="logo">LUMEN <span>FORGE</span> STUDIOS</div>
                    <small style="color:#94A3B8;">Commercial Production & Tournament Management</small>
                </div>
                <div style="text-align:right;">
                    <div class="badge">{q.status}</div>
                    <h2 style="margin:8px 0 0 0; color:#FFF;">QUOTATION</h2>
                    <small style="color:#8B5CF6; font-weight:700;">#{q.quotation_number} (v{q.version})</small>
                </div>
            </div>

            <div class="details-grid">
                <div>
                    <small style="color:#7028E8; font-weight:700; text-transform:uppercase;">Prepared For:</small>
                    <div style="font-size:16px; font-weight:700; color:#FFF; margin-top:4px;">{client.name if client else 'Valued Client'}</div>
                    <div style="color:#94A3B8; font-size:13px; margin-top:4px;">{client.billing_address or ''}</div>
                    <div style="color:#94A3B8; font-size:13px;">Contact: {client.primary_contact_name if client else ''} ({client.email if client else ''})</div>
                    {f'<div style="color:#94A3B8; font-size:13px;">GSTIN: {client.gstin}</div>' if client and client.gstin else ''}
                </div>
                <div style="text-align:right;">
                    <div style="color:#94A3B8; font-size:13px;"><strong style="color:#E2E8F0;">Issue Date:</strong> {q.issue_date.strftime('%d %B %Y')}</div>
                    <div style="color:#94A3B8; font-size:13px; margin-top:4px;"><strong style="color:#E2E8F0;">Valid Until:</strong> {q.expiry_date.strftime('%d %B %Y') if q.expiry_date else '30 Days'}</div>
                    <div style="color:#94A3B8; font-size:13px; margin-top:4px;"><strong style="color:#E2E8F0;">Prepared By:</strong> Lumen Forge Commercial Operations</div>
                </div>
            </div>

            <table>
                <thead>
                    <tr>
                        <th>Service / Scope</th>
                        <th style="text-align:center;">Qty</th>
                        <th style="text-align:right;">Unit Price</th>
                        <th style="text-align:right;">Discount</th>
                        <th style="text-align:right;">Total</th>
                    </tr>
                </thead>
                <tbody>
                    {item_rows}
                </tbody>
            </table>

            <div class="totals">
                <div class="total-row"><span>Subtotal:</span><span>{q.currency} {q.subtotal:,.2f}</span></div>
                {f'<div class="total-row" style="color:#22C55E;"><span>Special Discount:</span><span>- {q.currency} {q.discount_amount:,.2f}</span></div>' if q.discount_amount > 0 else ''}
                <div class="total-row"><span>GST / Tax ({q.tax_rate}%):</span><span>{q.currency} {q.tax_amount:,.2f}</span></div>
                <div class="total-row grand-total"><span>Grand Total:</span><span>{q.currency} {q.grand_total:,.2f}</span></div>
            </div>

            <div class="terms">
                <strong style="color:#E2E8F0; text-transform:uppercase; letter-spacing:0.05em;">Payment Terms:</strong><br>
                {q.payment_terms or '50% Advance upon signing, 50% upon final delivery.'}
                <br><br>
                <strong style="color:#E2E8F0; text-transform:uppercase; letter-spacing:0.05em;">Terms & Exclusions:</strong><br>
                {q.terms_and_conditions or 'Standard Lumen Forge Studios Service Agreement applies.'}
            </div>
        </div>
    </body>
    </html>
    """
    return Response(content=html, media_type="text/html")


@router.post("/quotations/{quotation_id}/convert-to-project")
def convert_quotation_to_project(
    quotation_id: int,
    current_user: User = Depends(require_crm_access),
    db: Session = Depends(get_db),
):
    """Converts an accepted quotation into an active commercial project with allocated milestones."""
    q = db.get(CrmQuotation, quotation_id)
    if not q:
        raise HTTPException(status_code=404, detail="Quotation not found")

    year = datetime.now().year
    count = db.execute(select(func.count(CrmProject.id))).scalar_one() + 1
    project_ref = f"LF-PRJ-{year}-{count:03d}"

    project = CrmProject(
        project_ref=project_ref,
        client_id=q.client_id,
        quotation_id=q.id,
        name=q.title,
        contracted_amount=q.grand_total,
        currency=q.currency,
        project_manager_id=current_user.id,
        status="confirmed",
        start_date=_utc_now(),
        description=q.description,
        created_at=_utc_now(),
    )
    db.add(project)
    db.commit()
    db.refresh(project)

    # Convert milestone schedule if present
    if q.milestone_schedule and isinstance(q.milestone_schedule, list):
        for ms in q.milestone_schedule:
            title = ms.get("milestone") or ms.get("title") or "Project Milestone"
            alloc = float(ms.get("amount") or (q.grand_total * float(ms.get("percentage", 0)) / 100.0))
            milestone = CrmProjectMilestone(
                project_id=project.id,
                title=title,
                allocated_amount=alloc,
                status="pending",
                created_at=_utc_now(),
            )
            db.add(milestone)
        db.commit()

    q.status = "accepted"
    db.commit()

    log_crm_activity(
        db=db,
        user_id=current_user.id,
        activity_type="project_confirmed",
        title=f"Project {project.project_ref} created from Quotation {q.quotation_number}",
        client_id=q.client_id,
        project_id=project.id,
    )

    return {
        "status": "ok",
        "project_id": project.id,
        "project_ref": project.project_ref,
        "contracted_amount": project.contracted_amount,
    }


# ============================================================================
# 5. COMMERCIAL PROJECTS & MILESTONES
# ============================================================================

@router.get("/projects")
def list_projects(
    client_id: Optional[int] = Query(None),
    status_filter: Optional[str] = Query(None, alias="status"),
    current_user: User = Depends(require_crm_access),
    db: Session = Depends(get_db),
):
    query = select(CrmProject)
    if client_id:
        query = query.where(CrmProject.client_id == client_id)
    if status_filter:
        query = query.where(CrmProject.status == status_filter)

    projects = db.execute(query.order_by(desc(CrmProject.created_at))).scalars().all()
    return {
        "projects": [
            {
                "id": p.id,
                "project_ref": p.project_ref,
                "name": p.name,
                "client_id": p.client_id,
                "category": p.category,
                "contracted_amount": p.contracted_amount,
                "currency": p.currency,
                "status": p.status,
                "start_date": p.start_date.isoformat() if p.start_date else None,
                "expected_completion_date": p.expected_completion_date.isoformat() if p.expected_completion_date else None,
            }
            for p in projects
        ]
    }


@router.post("/projects")
def create_project(
    data: ProjectCreateSchema,
    current_user: User = Depends(require_crm_access),
    db: Session = Depends(get_db),
):
    year = datetime.now().year
    count = db.execute(select(func.count(CrmProject.id))).scalar_one() + 1
    project_ref = f"LF-PRJ-{year}-{count:03d}"

    project = CrmProject(
        project_ref=project_ref,
        client_id=data.client_id,
        quotation_id=data.quotation_id,
        tournament_id=data.tournament_id,
        name=data.name,
        category=data.category,
        description=data.description,
        contracted_amount=data.contracted_amount,
        currency=data.currency,
        project_manager_id=data.project_manager_id or current_user.id,
        status=data.status,
        start_date=data.start_date or _utc_now(),
        expected_completion_date=data.expected_completion_date,
        notes=data.notes,
        created_at=_utc_now(),
    )
    db.add(project)
    db.commit()
    db.refresh(project)

    log_crm_activity(
        db=db,
        user_id=current_user.id,
        activity_type="project_created",
        title=f"Project '{project.name}' created ({project.project_ref})",
        client_id=project.client_id,
        project_id=project.id,
    )

    return {"status": "ok", "project_id": project.id, "project_ref": project.project_ref}


@router.get("/projects/{project_id}")
def get_project_detail(
    project_id: int,
    current_user: User = Depends(require_crm_access),
    db: Session = Depends(get_db),
):
    p = db.get(CrmProject, project_id)
    if not p:
        raise HTTPException(status_code=404, detail="Project not found")

    milestones = db.execute(select(CrmProjectMilestone).where(CrmProjectMilestone.project_id == project_id)).scalars().all()
    invoices = db.execute(select(FinInvoice).where(FinInvoice.project_id == project_id)).scalars().all()
    client = db.get(CrmClient, p.client_id)

    return {
        "project": {
            "id": p.id,
            "project_ref": p.project_ref,
            "name": p.name,
            "category": p.category,
            "description": p.description,
            "contracted_amount": p.contracted_amount,
            "currency": p.currency,
            "status": p.status,
            "start_date": p.start_date.isoformat() if p.start_date else None,
            "expected_completion_date": p.expected_completion_date.isoformat() if p.expected_completion_date else None,
            "actual_completion_date": p.actual_completion_date.isoformat() if p.actual_completion_date else None,
            "notes": p.notes,
        },
        "client": {
            "id": client.id,
            "name": client.name,
            "email": client.email,
        } if client else None,
        "milestones": [
            {
                "id": m.id,
                "title": m.title,
                "description": m.description,
                "allocated_amount": m.allocated_amount,
                "due_date": m.due_date.isoformat() if m.due_date else None,
                "status": m.status,
                "completed_at": m.completed_at.isoformat() if m.completed_at else None,
            }
            for m in milestones
        ],
        "invoices": [
            {
                "id": inv.id,
                "invoice_number": inv.invoice_number,
                "grand_total": inv.grand_total,
                "paid_amount": inv.paid_amount,
                "outstanding_balance": inv.outstanding_balance,
                "status": inv.status,
            }
            for inv in invoices
        ]
    }


@router.post("/projects/{project_id}/milestones")
def add_project_milestone(
    project_id: int,
    data: MilestoneCreateSchema,
    current_user: User = Depends(require_crm_access),
    db: Session = Depends(get_db),
):
    project = db.get(CrmProject, project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    milestone = CrmProjectMilestone(
        project_id=project_id,
        title=data.title,
        description=data.description,
        allocated_amount=data.allocated_amount,
        due_date=data.due_date,
        status=data.status,
        assigned_staff_id=data.assigned_staff_id or current_user.id,
        created_at=_utc_now(),
    )
    db.add(milestone)
    db.commit()
    db.refresh(milestone)

    log_crm_activity(
        db=db,
        user_id=current_user.id,
        activity_type="milestone_created",
        title=f"Milestone '{milestone.title}' added to {project.project_ref}",
        project_id=project_id,
        client_id=project.client_id,
    )

    return {"status": "ok", "milestone_id": milestone.id}


@router.put("/projects/{project_id}/milestones/{milestone_id}")
def update_project_milestone(
    project_id: int,
    milestone_id: int,
    status_val: str = Query(..., alias="status"),
    current_user: User = Depends(require_crm_access),
    db: Session = Depends(get_db),
):
    m = db.get(CrmProjectMilestone, milestone_id)
    if not m or m.project_id != project_id:
        raise HTTPException(status_code=404, detail="Milestone not found")

    m.status = status_val
    if status_val == "completed":
        m.completed_at = _utc_now()
    db.commit()

    log_crm_activity(
        db=db,
        user_id=current_user.id,
        activity_type="milestone_updated",
        title=f"Milestone '{m.title}' marked as {status_val}",
        project_id=project_id,
    )

    return {"status": "ok", "milestone_id": m.id, "new_status": m.status}


# ============================================================================
# 6. CRM ACTIVITY TIMELINE & NOTES
# ============================================================================

@router.get("/timeline")
def get_crm_timeline(
    client_id: Optional[int] = Query(None),
    project_id: Optional[int] = Query(None),
    limit: int = Query(50, ge=1, le=200),
    current_user: User = Depends(require_crm_access),
    db: Session = Depends(get_db),
):
    require_crm_access(current_user)
    query = select(CrmActivityTimeline)
    if isinstance(client_id, int):
        query = query.where(CrmActivityTimeline.client_id == client_id)
    if isinstance(project_id, int):
        query = query.where(CrmActivityTimeline.project_id == project_id)

    limit_val = int(limit) if isinstance(limit, (int, str)) and str(limit).isdigit() else 50
    timeline = db.execute(query.order_by(desc(CrmActivityTimeline.created_at)).limit(limit_val)).scalars().all()
    return {
        "timeline": [
            {
                "id": t.id,
                "client_id": t.client_id,
                "lead_id": t.lead_id,
                "project_id": t.project_id,
                "activity_type": t.activity_type,
                "title": t.title,
                "description": t.description,
                "created_at": t.created_at.isoformat() if t.created_at else None,
            }
            for t in timeline
        ]
    }


@router.post("/timeline/note")
def add_timeline_note(
    title: str = Query(...),
    description: Optional[str] = Query(None),
    client_id: Optional[int] = Query(None),
    project_id: Optional[int] = Query(None),
    current_user: User = Depends(require_crm_access),
    db: Session = Depends(get_db),
):
    entry = log_crm_activity(
        db=db,
        user_id=current_user.id,
        activity_type="note_added",
        title=title,
        description=description,
        client_id=client_id,
        project_id=project_id,
    )
    return {"status": "ok", "entry_id": entry.id}
