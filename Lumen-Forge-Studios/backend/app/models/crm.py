"""
Lumen Forge Studios — CRM, Commercial Operations & Financial Management Models
Chunk 7 Implementation

Provides enterprise data models for:
- CRM: Clients, Client Contacts, Leads & Enquiries, Quotations, Quotation Items, Projects, Project Milestones, Activities
- Finance: Invoices, Invoice Items, Payments, Expenses, Refunds, Financial Audit Logs
"""
from datetime import datetime, timezone
from sqlalchemy import (
    String, Integer, Text, Boolean, Float, DateTime, ForeignKey, JSON, UniqueConstraint
)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


# ============================================================================
# CRM & CLIENT MANAGEMENT
# ============================================================================

class CrmClient(Base):
    __tablename__ = "crm_clients"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    client_ref: Mapped[str] = mapped_column(String(50), unique=True, index=True, nullable=False)
    name: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    client_type: Mapped[str] = mapped_column(String(50), default="company", nullable=False)
    # organization | esports_org | brand | sponsor | company | individual
    primary_contact_name: Mapped[str] = mapped_column(String(255), nullable=False)
    designation: Mapped[str | None] = mapped_column(String(100), nullable=True)
    email: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    phone: Mapped[str | None] = mapped_column(String(50), nullable=True)
    country: Mapped[str] = mapped_column(String(100), default="India", nullable=False)
    state: Mapped[str | None] = mapped_column(String(100), nullable=True)
    city: Mapped[str | None] = mapped_column(String(100), nullable=True)
    website: Mapped[str | None] = mapped_column(String(512), nullable=True)
    billing_address: Mapped[str | None] = mapped_column(Text, nullable=True)
    gstin: Mapped[str | None] = mapped_column(String(50), nullable=True)
    status: Mapped[str] = mapped_column(String(50), default="active", nullable=False)
    # active | lead | inactive | archived
    relationship_manager_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("users.id"), nullable=True)
    internal_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    is_archived: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utc_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utc_now, onupdate=_utc_now)

    contacts: Mapped[list["CrmClientContact"]] = relationship(
        "CrmClientContact", back_populates="client", cascade="all, delete-orphan"
    )
    quotations: Mapped[list["CrmQuotation"]] = relationship(
        "CrmQuotation", back_populates="client", cascade="all, delete-orphan"
    )
    projects: Mapped[list["CrmProject"]] = relationship(
        "CrmProject", back_populates="client", cascade="all, delete-orphan"
    )
    invoices: Mapped[list["FinInvoice"]] = relationship(
        "FinInvoice", back_populates="client", cascade="all, delete-orphan"
    )


class CrmClientContact(Base):
    __tablename__ = "crm_client_contacts"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    client_id: Mapped[int] = mapped_column(Integer, ForeignKey("crm_clients.id"), nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    designation: Mapped[str | None] = mapped_column(String(100), nullable=True)
    email: Mapped[str] = mapped_column(String(255), nullable=False)
    phone: Mapped[str | None] = mapped_column(String(50), nullable=True)
    is_primary: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utc_now)

    client: Mapped["CrmClient"] = relationship("CrmClient", back_populates="contacts")


class CrmLead(Base):
    __tablename__ = "crm_leads"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    lead_ref: Mapped[str] = mapped_column(String(50), unique=True, index=True, nullable=False)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    client_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("crm_clients.id"), nullable=True)
    contact_name: Mapped[str] = mapped_column(String(255), nullable=False)
    contact_email: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    contact_phone: Mapped[str | None] = mapped_column(String(50), nullable=True)
    company_name: Mapped[str | None] = mapped_column(String(255), nullable=True)
    service_category: Mapped[str] = mapped_column(String(100), default="tournament_production", nullable=False)
    estimated_budget: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    currency: Mapped[str] = mapped_column(String(10), default="INR", nullable=False)
    expected_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    lead_source: Mapped[str] = mapped_column(String(50), default="website", nullable=False)
    # website | tournament | direct | referral | social | outbound
    priority: Mapped[str] = mapped_column(String(50), default="medium", nullable=False)
    # low | medium | high | urgent
    status: Mapped[str] = mapped_column(String(50), default="new", nullable=False)
    # new | contacted | qualified | proposal_required | proposal_sent | negotiation | won | lost | on_hold
    lost_reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    assigned_staff_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("users.id"), nullable=True)
    next_followup_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    internal_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utc_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utc_now, onupdate=_utc_now)


# ============================================================================
# QUOTATIONS & SERVICES
# ============================================================================

class CrmQuotation(Base):
    __tablename__ = "crm_quotations"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    quotation_number: Mapped[str] = mapped_column(String(100), unique=True, index=True, nullable=False)
    version: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    client_id: Mapped[int] = mapped_column(Integer, ForeignKey("crm_clients.id"), nullable=False, index=True)
    lead_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("crm_leads.id"), nullable=True)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[str] = mapped_column(String(50), default="draft", nullable=False)
    # draft | pending_approval | approved | sent | viewed | accepted | rejected | expired | cancelled
    currency: Mapped[str] = mapped_column(String(10), default="INR", nullable=False)
    subtotal: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    discount_amount: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    tax_rate: Mapped[float] = mapped_column(Float, default=18.0, nullable=False)
    tax_amount: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    grand_total: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    issue_date: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utc_now)
    expiry_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    payment_terms: Mapped[str | None] = mapped_column(Text, nullable=True)
    terms_and_conditions: Mapped[str | None] = mapped_column(Text, nullable=True)
    notes_and_exclusions: Mapped[str | None] = mapped_column(Text, nullable=True)
    milestone_schedule: Mapped[list | None] = mapped_column(JSON, nullable=True)
    prepared_by_user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id"), nullable=False)
    approved_by_user_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("users.id"), nullable=True)
    is_latest: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    parent_quotation_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("crm_quotations.id"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utc_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utc_now, onupdate=_utc_now)

    client: Mapped["CrmClient"] = relationship("CrmClient", back_populates="quotations")
    items: Mapped[list["CrmQuotationItem"]] = relationship(
        "CrmQuotationItem", back_populates="quotation", cascade="all, delete-orphan"
    )


class CrmQuotationItem(Base):
    __tablename__ = "crm_quotation_items"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    quotation_id: Mapped[int] = mapped_column(Integer, ForeignKey("crm_quotations.id"), nullable=False, index=True)
    service_name: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    quantity: Mapped[float] = mapped_column(Float, default=1.0, nullable=False)
    unit: Mapped[str] = mapped_column(String(50), default="item", nullable=False)
    unit_price: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    discount: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    tax_rate: Mapped[float] = mapped_column(Float, default=18.0, nullable=False)
    total_price: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)

    quotation: Mapped["CrmQuotation"] = relationship("CrmQuotation", back_populates="items")


# ============================================================================
# COMMERCIAL PROJECTS & DELIVERY
# ============================================================================

class CrmProject(Base):
    __tablename__ = "crm_projects"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    project_ref: Mapped[str] = mapped_column(String(50), unique=True, index=True, nullable=False)
    client_id: Mapped[int] = mapped_column(Integer, ForeignKey("crm_clients.id"), nullable=False, index=True)
    quotation_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("crm_quotations.id"), nullable=True)
    tournament_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("tournaments.id"), nullable=True, index=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    category: Mapped[str] = mapped_column(String(100), default="tournament_production", nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    contracted_amount: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    currency: Mapped[str] = mapped_column(String(10), default="INR", nullable=False)
    project_manager_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("users.id"), nullable=True)
    status: Mapped[str] = mapped_column(String(50), default="draft", nullable=False)
    # draft | awaiting_confirmation | confirmed | scheduled | in_progress | on_hold | completed | cancelled | archived
    start_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    expected_completion_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    actual_completion_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utc_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utc_now, onupdate=_utc_now)

    client: Mapped["CrmClient"] = relationship("CrmClient", back_populates="projects")
    milestones: Mapped[list["CrmProjectMilestone"]] = relationship(
        "CrmProjectMilestone", back_populates="project", cascade="all, delete-orphan"
    )
    invoices: Mapped[list["FinInvoice"]] = relationship(
        "FinInvoice", back_populates="project", cascade="all, delete-orphan"
    )


class CrmProjectMilestone(Base):
    __tablename__ = "crm_project_milestones"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    project_id: Mapped[int] = mapped_column(Integer, ForeignKey("crm_projects.id"), nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    allocated_amount: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    due_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    status: Mapped[str] = mapped_column(String(50), default="pending", nullable=False)
    # pending | in_progress | completed | delayed
    assigned_staff_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("users.id"), nullable=True)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utc_now)

    project: Mapped["CrmProject"] = relationship("CrmProject", back_populates="milestones")


# ============================================================================
# FINANCIAL OPERATIONS: INVOICES, PAYMENTS, EXPENSES & REFUNDS
# ============================================================================

class FinInvoice(Base):
    __tablename__ = "fin_invoices"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    invoice_number: Mapped[str] = mapped_column(String(100), unique=True, index=True, nullable=False)
    client_id: Mapped[int] = mapped_column(Integer, ForeignKey("crm_clients.id"), nullable=False, index=True)
    project_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("crm_projects.id"), nullable=True, index=True)
    quotation_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("crm_quotations.id"), nullable=True)
    tournament_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("tournaments.id"), nullable=True, index=True)
    invoice_type: Mapped[str] = mapped_column(String(50), default="full", nullable=False)
    # full | milestone | advance | partial | final_settlement | credit_note
    status: Mapped[str] = mapped_column(String(50), default="draft", nullable=False)
    # draft | pending_approval | issued | partially_paid | paid | overdue | cancelled | disputed
    currency: Mapped[str] = mapped_column(String(10), default="INR", nullable=False)
    subtotal: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    discount_amount: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    tax_rate: Mapped[float] = mapped_column(Float, default=18.0, nullable=False)
    tax_amount: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    grand_total: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    paid_amount: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    outstanding_balance: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    issue_date: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utc_now)
    due_date: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    payment_terms: Mapped[str | None] = mapped_column(Text, nullable=True)
    payment_instructions: Mapped[str | None] = mapped_column(Text, nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_by_user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id"), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utc_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utc_now, onupdate=_utc_now)

    client: Mapped["CrmClient"] = relationship("CrmClient", back_populates="invoices")
    project: Mapped["CrmProject"] = relationship("CrmProject", back_populates="invoices")
    items: Mapped[list["FinInvoiceItem"]] = relationship(
        "FinInvoiceItem", back_populates="invoice", cascade="all, delete-orphan"
    )
    payments: Mapped[list["FinPayment"]] = relationship(
        "FinPayment", back_populates="invoice"
    )


class FinInvoiceItem(Base):
    __tablename__ = "fin_invoice_items"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    invoice_id: Mapped[int] = mapped_column(Integer, ForeignKey("fin_invoices.id"), nullable=False, index=True)
    service_name: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    quantity: Mapped[float] = mapped_column(Float, default=1.0, nullable=False)
    unit: Mapped[str] = mapped_column(String(50), default="item", nullable=False)
    unit_price: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    discount: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    tax_rate: Mapped[float] = mapped_column(Float, default=18.0, nullable=False)
    total_price: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)

    invoice: Mapped["FinInvoice"] = relationship("FinInvoice", back_populates="items")


class FinPayment(Base):
    __tablename__ = "fin_payments"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    payment_ref: Mapped[str] = mapped_column(String(50), unique=True, index=True, nullable=False)
    client_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("crm_clients.id"), nullable=True)
    invoice_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("fin_invoices.id"), nullable=True, index=True)
    project_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("crm_projects.id"), nullable=True)
    tournament_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("tournaments.id"), nullable=True, index=True)
    team_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("teams.id"), nullable=True)
    registration_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("tournament_registrations.id"), nullable=True)
    payment_type: Mapped[str] = mapped_column(String(50), default="client_service", nullable=False)
    # client_service | tournament_registration | tournament_sponsor | other
    amount: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    currency: Mapped[str] = mapped_column(String(10), default="INR", nullable=False)
    payment_date: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utc_now)
    payment_method: Mapped[str] = mapped_column(String(50), default="bank_transfer", nullable=False)
    # bank_transfer | upi | cash | card | razorpay | stripe | other
    transaction_reference: Mapped[str] = mapped_column(String(100), nullable=False)
    proof_attachment_url: Mapped[str | None] = mapped_column(String(512), nullable=True)
    verification_status: Mapped[str] = mapped_column(String(50), default="pending_verification", nullable=False)
    # pending_verification | verified | rejected | reversed | refunded
    verification_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    verified_by_user_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("users.id"), nullable=True)
    verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    recorded_by_user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id"), nullable=False)
    gateway_provider: Mapped[str] = mapped_column(String(50), default="manual", nullable=False)
    # manual | razorpay | stripe
    gateway_order_id: Mapped[str | None] = mapped_column(String(100), nullable=True)
    gateway_signature: Mapped[str | None] = mapped_column(String(255), nullable=True)
    gateway_payload: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utc_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utc_now, onupdate=_utc_now)

    invoice: Mapped["FinInvoice"] = relationship("FinInvoice", back_populates="payments")
    refunds: Mapped[list["FinRefund"]] = relationship("FinRefund", back_populates="original_payment")


class FinExpense(Base):
    __tablename__ = "fin_expenses"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    expense_ref: Mapped[str] = mapped_column(String(50), unique=True, index=True, nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    category: Mapped[str] = mapped_column(String(50), default="production", nullable=False)
    # production | equipment | venue | accommodation | transportation | internet | staff_talent | graphics_creative | software_subscriptions | marketing | administrative | other
    amount: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    currency: Mapped[str] = mapped_column(String(10), default="INR", nullable=False)
    expense_date: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utc_now)
    project_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("crm_projects.id"), nullable=True)
    tournament_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("tournaments.id"), nullable=True, index=True)
    vendor_payee: Mapped[str] = mapped_column(String(255), nullable=False)
    payment_method: Mapped[str] = mapped_column(String(50), default="bank_transfer", nullable=False)
    receipt_url: Mapped[str | None] = mapped_column(String(512), nullable=True)
    approval_status: Mapped[str] = mapped_column(String(50), default="submitted", nullable=False)
    # draft | submitted | pending_approval | approved | rejected | paid | cancelled
    submitted_by_user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id"), nullable=False)
    approved_by_user_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("users.id"), nullable=True)
    approved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    is_paid: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    paid_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    internal_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utc_now)


class FinRefund(Base):
    __tablename__ = "fin_refunds"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    refund_ref: Mapped[str] = mapped_column(String(50), unique=True, index=True, nullable=False)
    original_payment_id: Mapped[int] = mapped_column(Integer, ForeignKey("fin_payments.id"), nullable=False, index=True)
    invoice_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("fin_invoices.id"), nullable=True)
    amount: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    currency: Mapped[str] = mapped_column(String(10), default="INR", nullable=False)
    reason: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(String(50), default="pending_approval", nullable=False)
    # pending_approval | approved | processed | rejected
    initiated_by_user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id"), nullable=False)
    approved_by_user_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("users.id"), nullable=True)
    external_reference: Mapped[str | None] = mapped_column(String(100), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utc_now)
    processed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    original_payment: Mapped["FinPayment"] = relationship("FinPayment", back_populates="refunds")


# ============================================================================
# AUDIT & ACTIVITY TIMELINE
# ============================================================================

class CrmActivityTimeline(Base):
    __tablename__ = "crm_activity_timeline"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    client_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("crm_clients.id"), nullable=True, index=True)
    lead_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("crm_leads.id"), nullable=True, index=True)
    project_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("crm_projects.id"), nullable=True, index=True)
    invoice_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("fin_invoices.id"), nullable=True)
    activity_type: Mapped[str] = mapped_column(String(50), nullable=False)
    # enquiry_received | client_created | followup_scheduled | meeting_call | quotation_created | quotation_sent | quotation_accepted | project_confirmed | milestone_updated | invoice_issued | payment_verified | expense_approved | note_added
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id"), nullable=False)
    metadata_json: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utc_now)


class FinAuditLog(Base):
    __tablename__ = "fin_audit_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    actor_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id"), nullable=False)
    actor_email: Mapped[str] = mapped_column(String(255), nullable=False)
    action: Mapped[str] = mapped_column(String(100), nullable=False)
    # create_invoice | issue_invoice | record_payment | verify_payment | reject_payment | record_expense | approve_expense | process_refund | adjust_invoice
    entity_type: Mapped[str] = mapped_column(String(50), nullable=False)
    # invoice | payment | expense | refund | quotation | project
    entity_id: Mapped[int] = mapped_column(Integer, nullable=False, index=True)
    old_values: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    new_values: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    transaction_ref: Mapped[str | None] = mapped_column(String(100), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utc_now)
