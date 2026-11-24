"""
Lumen Forge Studios — Invoicing, Payments, Expenses & Financial Operations (Chunk 7 - Task 2)
Provides enterprise financial management with strict accounting separation,
accurate server-side balance recalculations, idempotent payment recording,
and audit trails.
"""
from datetime import datetime, timezone
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query, status, Response, Request
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from sqlalchemy import select, func, or_, desc

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.user import User
from app.models.tms import Tournament, TournamentRegistration
from app.models.crm import (
    CrmClient,
    CrmProject,
    FinInvoice,
    FinInvoiceItem,
    FinPayment,
    FinExpense,
    FinRefund,
    FinAuditLog,
)
from app.services import notify_service

router = APIRouter(prefix="/finance", tags=["Financial Operations & Accounting"])


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def _as_utc(dt: Optional[datetime]) -> Optional[datetime]:
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


def is_finance_authorized(user: User) -> bool:
    """Super Admin / Owner or Finance Staff."""
    role = getattr(user, "role", "")
    if getattr(user, "is_superuser", False) or role in ("super_admin", "superadmin", "platform_admin", "admin", "owner", "finance_staff"):
        return True
    return False


def require_finance_access(current_user: User = Depends(get_current_user)) -> User:
    if not is_finance_authorized(current_user):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Forbidden: Financial operations require Owner or Finance Staff authorization."
        )
    return current_user


def log_financial_action(
    db: Session,
    actor_id: int,
    actor_email: str,
    action: str,
    entity_type: str,
    entity_id: int,
    old_values: Optional[dict] = None,
    new_values: Optional[dict] = None,
    reason: Optional[str] = None,
    transaction_ref: Optional[str] = None,
) -> FinAuditLog:
    entry = FinAuditLog(
        actor_id=actor_id,
        actor_email=actor_email,
        action=action,
        entity_type=entity_type,
        entity_id=entity_id,
        old_values=old_values,
        new_values=new_values,
        reason=reason,
        transaction_ref=transaction_ref,
        created_at=_utc_now(),
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return entry


# ============================================================================
# SCHEMAS
# ============================================================================

class InvoiceItemInput(BaseModel):
    service_name: str
    description: Optional[str] = None
    quantity: float = 1.0
    unit: str = "item"
    unit_price: float
    discount: float = 0.0
    tax_rate: float = 18.0


class InvoiceCreateSchema(BaseModel):
    client_id: int
    project_id: Optional[int] = None
    quotation_id: Optional[int] = None
    tournament_id: Optional[int] = None
    invoice_type: str = "full"
    currency: str = "INR"
    tax_rate: float = 18.0
    discount_amount: float = 0.0
    due_date: datetime
    payment_terms: Optional[str] = None
    payment_instructions: Optional[str] = None
    notes: Optional[str] = None
    items: List[InvoiceItemInput]


class PaymentRecordSchema(BaseModel):
    client_id: Optional[int] = None
    invoice_id: Optional[int] = None
    project_id: Optional[int] = None
    tournament_id: Optional[int] = None
    team_id: Optional[int] = None
    registration_id: Optional[int] = None
    payment_type: str = "client_service"  # client_service | tournament_registration | tournament_sponsor | other
    amount: float = Field(..., gt=0.0)
    currency: str = "INR"
    payment_date: Optional[datetime] = None
    payment_method: str = "bank_transfer"  # bank_transfer | upi | cash | card | razorpay | other
    transaction_reference: str
    proof_attachment_url: Optional[str] = None
    verification_notes: Optional[str] = None


class ExpenseRecordSchema(BaseModel):
    description: str
    category: str = "production"
    amount: float = Field(..., gt=0.0)
    currency: str = "INR"
    expense_date: Optional[datetime] = None
    project_id: Optional[int] = None
    tournament_id: Optional[int] = None
    vendor_payee: str
    payment_method: str = "bank_transfer"
    receipt_url: Optional[str] = None
    internal_notes: Optional[str] = None


class RefundCreateSchema(BaseModel):
    original_payment_id: int
    amount: float = Field(..., gt=0.0)
    reason: str
    currency: str = "INR"


# ============================================================================
# 1. CENTRALIZED FINANCE WORKSPACE OVERVIEW
# ============================================================================

@router.get("/overview")
def get_finance_overview(
    current_user: User = Depends(require_finance_access),
    db: Session = Depends(get_db),
):
    """
    Centralized financial visibility: Total invoiced, verified payments received,
    outstanding balances, approved and paid expenses, and pending verifications.
    Enforces strict separation of tournament prize pools and registrations from agency revenue.
    """
    require_finance_access(current_user)
    invoices = db.execute(select(FinInvoice)).scalars().all()
    total_invoiced = sum(i.grand_total for i in invoices if i.status != "cancelled")
    total_invoiced_paid = sum(i.paid_amount for i in invoices if i.status != "cancelled")
    total_outstanding = sum(i.outstanding_balance for i in invoices if i.status not in ("cancelled", "paid"))
    overdue_count = sum(1 for i in invoices if i.status in ("issued", "partially_paid", "overdue") and _as_utc(i.due_date) < _utc_now())

    # Verified agency client payments
    client_payments = db.execute(
        select(FinPayment).where(
            FinPayment.payment_type == "client_service",
            FinPayment.verification_status == "verified"
        )
    ).scalars().all()
    total_client_payments = sum(p.amount for p in client_payments)

    # Tournament Registration Collections (strictly separated)
    tournament_payments = db.execute(
        select(FinPayment).where(
            FinPayment.payment_type == "tournament_registration",
            FinPayment.verification_status == "verified"
        )
    ).scalars().all()
    total_registration_collections = sum(p.amount for p in tournament_payments)

    # Tournament Prize Pools (guaranteed non-agency liability)
    tournaments = db.execute(select(Tournament)).scalars().all()
    total_prize_pools_held = sum(t.prize_pool for t in tournaments)

    # Expenses
    expenses = db.execute(select(FinExpense)).scalars().all()
    approved_expenses = sum(e.amount for e in expenses if e.approval_status in ("approved", "paid"))
    paid_expenses = sum(e.amount for e in expenses if e.is_paid)

    # Pending payment verifications
    pending_verifications = db.execute(
        select(func.count(FinPayment.id)).where(FinPayment.verification_status == "pending_verification")
    ).scalar_one()

    # Net agency operational profit (client verified revenue minus paid expenses)
    net_operating_profit = total_client_payments - paid_expenses

    return {
        "metrics": {
            "total_invoiced": round(total_invoiced, 2),
            "total_invoiced_paid": round(total_invoiced_paid, 2),
            "total_outstanding": round(total_outstanding, 2),
            "overdue_invoices_count": overdue_count,
            "total_client_service_revenue": round(total_client_payments, 2),
            "approved_expenses": round(approved_expenses, 2),
            "paid_expenses": round(paid_expenses, 2),
            "net_operating_profit": round(net_operating_profit, 2),
            "pending_payment_verifications": pending_verifications,
        },
        "critical_accounting_separation": {
            "agency_service_revenue": round(total_client_payments, 2),
            "tournament_registration_collections": round(total_registration_collections, 2),
            "tournament_prize_pools_held": round(total_prize_pools_held, 2),
            "separation_policy": "Tournament registration fees and prize pools are escrow-tracked and strictly isolated from agency operating revenue."
        }
    }


# ============================================================================
# 2. INVOICE MANAGEMENT
# ============================================================================

@router.get("/invoices")
def list_invoices(
    client_id: Optional[int] = Query(None),
    project_id: Optional[int] = Query(None),
    status_filter: Optional[str] = Query(None, alias="status"),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    current_user: User = Depends(require_finance_access),
    db: Session = Depends(get_db),
):
    query = select(FinInvoice)
    if client_id:
        query = query.where(FinInvoice.client_id == client_id)
    if project_id:
        query = query.where(FinInvoice.project_id == project_id)
    if status_filter:
        query = query.where(FinInvoice.status == status_filter)

    total = db.execute(select(func.count()).select_from(query.subquery())).scalar_one()
    invoices = db.execute(query.order_by(desc(FinInvoice.created_at)).offset(offset).limit(limit)).scalars().all()

    return {
        "total": total,
        "invoices": [
            {
                "id": inv.id,
                "invoice_number": inv.invoice_number,
                "client_id": inv.client_id,
                "project_id": inv.project_id,
                "invoice_type": inv.invoice_type,
                "status": inv.status,
                "currency": inv.currency,
                "grand_total": inv.grand_total,
                "paid_amount": inv.paid_amount,
                "outstanding_balance": inv.outstanding_balance,
                "issue_date": inv.issue_date.isoformat() if inv.issue_date else None,
                "due_date": inv.due_date.isoformat() if inv.due_date else None,
            }
            for inv in invoices
        ]
    }


@router.post("/invoices")
def create_invoice(
    data: InvoiceCreateSchema,
    current_user: User = Depends(require_finance_access),
    db: Session = Depends(get_db),
):
    client = db.get(CrmClient, data.client_id)
    if not client:
        raise HTTPException(status_code=404, detail="Client not found")

    year = datetime.now().year
    count = db.execute(select(func.count(FinInvoice.id))).scalar_one() + 1
    invoice_number = f"LF-INV-{year}-{count:04d}"

    # Server-side accurate math
    subtotal = 0.0
    for item in data.items:
        line_base = (item.quantity * item.unit_price) - item.discount
        subtotal += max(0.0, line_base)

    discounted = max(0.0, subtotal - data.discount_amount)
    tax_amount = round(discounted * (data.tax_rate / 100.0), 2)
    grand_total = round(discounted + tax_amount, 2)

    invoice = FinInvoice(
        invoice_number=invoice_number,
        client_id=data.client_id,
        project_id=data.project_id,
        quotation_id=data.quotation_id,
        tournament_id=data.tournament_id,
        invoice_type=data.invoice_type,
        status="issued",  # automatically issued upon creation
        currency=data.currency,
        subtotal=round(subtotal, 2),
        discount_amount=data.discount_amount,
        tax_rate=data.tax_rate,
        tax_amount=tax_amount,
        grand_total=grand_total,
        paid_amount=0.0,
        outstanding_balance=grand_total,
        issue_date=_utc_now(),
        due_date=data.due_date,
        payment_terms=data.payment_terms or "Payment due within 15 days of issue.",
        payment_instructions=data.payment_instructions or "Bank: HDFC Bank | A/C: 50200088991122 | IFSC: HDFC0001234 | UPI: lumenforge@hdfcbank",
        notes=data.notes,
        created_by_user_id=current_user.id,
        created_at=_utc_now(),
    )
    db.add(invoice)
    db.commit()
    db.refresh(invoice)

    for item in data.items:
        tot_p = max(0.0, (item.quantity * item.unit_price) - item.discount)
        inv_item = FinInvoiceItem(
            invoice_id=invoice.id,
            service_name=item.service_name,
            description=item.description,
            quantity=item.quantity,
            unit=item.unit,
            unit_price=item.unit_price,
            discount=item.discount,
            tax_rate=item.tax_rate,
            total_price=round(tot_p, 2),
        )
        db.add(inv_item)
    db.commit()

    log_financial_action(
        db=db,
        actor_id=current_user.id,
        actor_email=current_user.email,
        action="create_invoice",
        entity_type="invoice",
        entity_id=invoice.id,
        new_values={"invoice_number": invoice.invoice_number, "grand_total": invoice.grand_total},
        transaction_ref=invoice.invoice_number,
    )

    # Notify client relationship manager
    if client.relationship_manager_id:
        notify_service.create_notification(
            db=db,
            user_ids=[client.relationship_manager_id],
            title="Invoice Issued",
            body=f"Invoice {invoice.invoice_number} ({invoice.currency} {invoice.grand_total:,.2f}) issued for {client.name}.",
            channel="in_app",
            event_type="finance",
            link="/admin/finance",
        )

    return {
        "status": "ok",
        "invoice_id": invoice.id,
        "invoice_number": invoice.invoice_number,
        "grand_total": invoice.grand_total,
        "outstanding_balance": invoice.outstanding_balance,
    }


@router.get("/invoices/{invoice_id}")
def get_invoice_detail(
    invoice_id: int,
    current_user: User = Depends(require_finance_access),
    db: Session = Depends(get_db),
):
    inv = db.get(FinInvoice, invoice_id)
    if not inv:
        raise HTTPException(status_code=404, detail="Invoice not found")

    items = db.execute(select(FinInvoiceItem).where(FinInvoiceItem.invoice_id == invoice_id)).scalars().all()
    payments = db.execute(select(FinPayment).where(FinPayment.invoice_id == invoice_id)).scalars().all()
    client = db.get(CrmClient, inv.client_id)

    return {
        "invoice": {
            "id": inv.id,
            "invoice_number": inv.invoice_number,
            "invoice_type": inv.invoice_type,
            "status": inv.status,
            "currency": inv.currency,
            "subtotal": inv.subtotal,
            "discount_amount": inv.discount_amount,
            "tax_rate": inv.tax_rate,
            "tax_amount": inv.tax_amount,
            "grand_total": inv.grand_total,
            "paid_amount": inv.paid_amount,
            "outstanding_balance": inv.outstanding_balance,
            "issue_date": inv.issue_date.isoformat() if inv.issue_date else None,
            "due_date": inv.due_date.isoformat() if inv.due_date else None,
            "payment_terms": inv.payment_terms,
            "payment_instructions": inv.payment_instructions,
            "notes": inv.notes,
        },
        "client": {
            "id": client.id,
            "name": client.name,
            "email": client.email,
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
        ],
        "payments": [
            {
                "id": p.id,
                "payment_ref": p.payment_ref,
                "amount": p.amount,
                "currency": p.currency,
                "payment_method": p.payment_method,
                "transaction_reference": p.transaction_reference,
                "verification_status": p.verification_status,
                "payment_date": p.payment_date.isoformat() if p.payment_date else None,
            }
            for p in payments
        ]
    }


@router.get("/invoices/{invoice_id}/document")
def get_invoice_document(
    invoice_id: int,
    current_user: User = Depends(require_finance_access),
    db: Session = Depends(get_db),
):
    """Generates a professional, branded printable HTML invoice for browser print / PDF export."""
    inv = db.get(FinInvoice, invoice_id)
    if not inv:
        raise HTTPException(status_code=404, detail="Invoice not found")
    client = db.get(CrmClient, inv.client_id)
    items = db.execute(select(FinInvoiceItem).where(FinInvoiceItem.invoice_id == invoice_id)).scalars().all()

    item_rows = "".join([
        f"""
        <tr>
            <td style="padding:12px; border-bottom:1px solid #24212D; color:#FFF;">{it.service_name}<br><small style="color:#94A3B8;">{it.description or ''}</small></td>
            <td style="padding:12px; border-bottom:1px solid #24212D; text-align:center;">{it.quantity} {it.unit}</td>
            <td style="padding:12px; border-bottom:1px solid #24212D; text-align:right;">{inv.currency} {it.unit_price:,.2f}</td>
            <td style="padding:12px; border-bottom:1px solid #24212D; text-align:right;">{inv.currency} {it.discount:,.2f}</td>
            <td style="padding:12px; border-bottom:1px solid #24212D; text-align:right; font-weight:700; color:#8B5CF6;">{inv.currency} {it.total_price:,.2f}</td>
        </tr>
        """
        for it in items
    ])

    html = f"""
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="utf-8">
        <title>Invoice {inv.invoice_number} — Lumen Forge Studios</title>
        <style>
            @page {{ size: A4; margin: 20mm; }}
            body {{ font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background:#08080D; color:#E2E8F0; margin:0; padding:24px; }}
            .container {{ max-width:850px; margin:0 auto; background:#101016; border:1px solid #24212D; border-radius:12px; padding:32px; }}
            .header {{ display:flex; justify-content:space-between; align-items:center; border-bottom:2px solid #7028E8; padding-bottom:20px; }}
            .logo {{ font-size:24px; font-weight:800; letter-spacing:0.08em; color:#FFF; }}
            .logo span {{ color:#8B5CF6; }}
            .badge {{ background:rgba(34,197,94,0.2); border:1px solid #22C55E; color:#4ADE80; padding:4px 12px; border-radius:999px; font-size:12px; font-weight:700; text-transform:uppercase; }}
            .details-grid {{ display:grid; grid-template-columns:1fr 1fr; gap:24px; margin:28px 0; }}
            table {{ width:100%; border-collapse:collapse; margin:24px 0; font-size:14px; }}
            th {{ background:#1A1825; padding:12px; text-align:left; color:#94A3B8; text-transform:uppercase; font-size:11px; letter-spacing:0.05em; border-bottom:1px solid #24212D; }}
            .totals {{ margin-left:auto; width:320px; margin-top:20px; }}
            .total-row {{ display:flex; justify-content:space-between; padding:8px 0; font-size:14px; color:#94A3B8; }}
            .grand-total {{ border-top:2px solid #7028E8; padding-top:12px; font-size:18px; font-weight:800; color:#FFF; }}
            .balance-due {{ border-top:1px solid #24212D; padding-top:8px; font-size:16px; font-weight:800; color:#EF4444; }}
            .instructions {{ margin-top:40px; padding:20px; background:#1A1825; border-radius:8px; border:1px solid #24212D; font-size:12px; color:#94A3B8; }}
            @media print {{
                body {{ background:#FFF !important; color:#000 !important; }}
                .container {{ background:#FFF !important; border:none !important; color:#000 !important; }}
                th {{ background:#F1F5F9 !important; color:#334155 !important; border-bottom:1px solid #CBD5E1 !important; }}
                td {{ border-bottom:1px solid #E2E8F0 !important; color:#000 !important; }}
                .logo, .grand-total {{ color:#000 !important; }}
                .instructions {{ background:#F8FAFC !important; border:1px solid #E2E8F0 !important; color:#475569 !important; }}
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
                    <small style="color:#94A3B8;">Official Tax Invoice</small>
                </div>
                <div style="text-align:right;">
                    <div class="badge">{inv.status}</div>
                    <h2 style="margin:8px 0 0 0; color:#FFF;">TAX INVOICE</h2>
                    <small style="color:#8B5CF6; font-weight:700;">#{inv.invoice_number}</small>
                </div>
            </div>

            <div class="details-grid">
                <div>
                    <small style="color:#7028E8; font-weight:700; text-transform:uppercase;">Billed To:</small>
                    <div style="font-size:16px; font-weight:700; color:#FFF; margin-top:4px;">{client.name if client else 'Client'}</div>
                    <div style="color:#94A3B8; font-size:13px; margin-top:4px;">{client.billing_address or ''}</div>
                    <div style="color:#94A3B8; font-size:13px;">Contact: {client.primary_contact_name if client else ''} ({client.email if client else ''})</div>
                    {f'<div style="color:#94A3B8; font-size:13px;">GSTIN: {client.gstin}</div>' if client and client.gstin else ''}
                </div>
                <div style="text-align:right;">
                    <div style="color:#94A3B8; font-size:13px;"><strong style="color:#E2E8F0;">Issue Date:</strong> {inv.issue_date.strftime('%d %B %Y')}</div>
                    <div style="color:#94A3B8; font-size:13px; margin-top:4px;"><strong style="color:#EF4444;">Due Date:</strong> {inv.due_date.strftime('%d %B %Y')}</div>
                    <div style="color:#94A3B8; font-size:13px; margin-top:4px;"><strong style="color:#E2E8F0;">Lumen Forge GSTIN:</strong> 07AAAAA0000A1Z5</div>
                </div>
            </div>

            <table>
                <thead>
                    <tr>
                        <th>Item Description</th>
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
                <div class="total-row"><span>Subtotal:</span><span>{inv.currency} {inv.subtotal:,.2f}</span></div>
                {f'<div class="total-row" style="color:#22C55E;"><span>Discount:</span><span>- {inv.currency} {inv.discount_amount:,.2f}</span></div>' if inv.discount_amount > 0 else ''}
                <div class="total-row"><span>GST / Tax ({inv.tax_rate}%):</span><span>{inv.currency} {inv.tax_amount:,.2f}</span></div>
                <div class="total-row grand-total"><span>Grand Total:</span><span>{inv.currency} {inv.grand_total:,.2f}</span></div>
                <div class="total-row" style="color:#22C55E;"><span>Paid Amount:</span><span>{inv.currency} {inv.paid_amount:,.2f}</span></div>
                <div class="total-row balance-due"><span>Outstanding Balance:</span><span>{inv.currency} {inv.outstanding_balance:,.2f}</span></div>
            </div>

            <div class="instructions">
                <strong style="color:#E2E8F0; text-transform:uppercase; letter-spacing:0.05em;">Payment Instructions:</strong><br>
                {inv.payment_instructions or 'Bank Transfer: HDFC Bank | A/C: 50200088991122 | IFSC: HDFC0001234'}
                <br><br>
                <strong style="color:#E2E8F0; text-transform:uppercase; letter-spacing:0.05em;">Payment Terms:</strong><br>
                {inv.payment_terms or 'Payment due within terms specified.'}
            </div>
        </div>
    </body>
    </html>
    """
    return Response(content=html, media_type="text/html")


# ============================================================================
# 3. PAYMENT COLLECTION & VERIFICATION
# ============================================================================

@router.get("/payments")
def list_payments(
    invoice_id: Optional[int] = Query(None),
    tournament_id: Optional[int] = Query(None),
    verification_status: Optional[str] = Query(None),
    payment_type: Optional[str] = Query(None),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    current_user: User = Depends(require_finance_access),
    db: Session = Depends(get_db),
):
    query = select(FinPayment)
    if invoice_id:
        query = query.where(FinPayment.invoice_id == invoice_id)
    if tournament_id:
        query = query.where(FinPayment.tournament_id == tournament_id)
    if verification_status:
        query = query.where(FinPayment.verification_status == verification_status)
    if payment_type:
        query = query.where(FinPayment.payment_type == payment_type)

    total = db.execute(select(func.count()).select_from(query.subquery())).scalar_one()
    payments = db.execute(query.order_by(desc(FinPayment.created_at)).offset(offset).limit(limit)).scalars().all()

    return {
        "total": total,
        "payments": [
            {
                "id": p.id,
                "payment_ref": p.payment_ref,
                "client_id": p.client_id,
                "invoice_id": p.invoice_id,
                "tournament_id": p.tournament_id,
                "team_id": p.team_id,
                "payment_type": p.payment_type,
                "amount": p.amount,
                "currency": p.currency,
                "payment_date": p.payment_date.isoformat() if p.payment_date else None,
                "payment_method": p.payment_method,
                "transaction_reference": p.transaction_reference,
                "verification_status": p.verification_status,
                "verified_at": p.verified_at.isoformat() if p.verified_at else None,
            }
            for p in payments
        ]
    }


@router.post("/payments")
def record_payment(
    data: PaymentRecordSchema,
    current_user: User = Depends(require_finance_access),
    db: Session = Depends(get_db),
):
    """
    Records a payment transaction (bank transfer, UPI, cash, or gateway capture).
    Duplicate transactions with identical transaction_reference are rejected.
    """
    # Prevent duplicate payment submission
    existing_dup = db.execute(
        select(FinPayment).where(
            FinPayment.transaction_reference == data.transaction_reference.strip(),
            FinPayment.verification_status != "rejected"
        )
    ).scalars().first()

    if existing_dup:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Duplicate payment reference detected: Transaction '{data.transaction_reference}' already recorded as Payment Ref: {existing_dup.payment_ref}."
        )

    # Validate invoice if provided
    invoice = None
    if data.invoice_id:
        invoice = db.get(FinInvoice, data.invoice_id)
        if not invoice:
            raise HTTPException(status_code=404, detail="Related Invoice not found")
        if invoice.status == "paid":
            raise HTTPException(status_code=400, detail="Invoice is already fully paid.")

    year = datetime.now().year
    count = db.execute(select(func.count(FinPayment.id))).scalar_one() + 1
    payment_ref = f"LF-PAY-{year}-{count:04d}"

    payment = FinPayment(
        payment_ref=payment_ref,
        client_id=data.client_id or (invoice.client_id if invoice else None),
        invoice_id=data.invoice_id,
        project_id=data.project_id or (invoice.project_id if invoice else None),
        tournament_id=data.tournament_id or (invoice.tournament_id if invoice else None),
        team_id=data.team_id,
        registration_id=data.registration_id,
        payment_type=data.payment_type,
        amount=data.amount,
        currency=data.currency,
        payment_date=data.payment_date or _utc_now(),
        payment_method=data.payment_method,
        transaction_reference=data.transaction_reference.strip(),
        proof_attachment_url=data.proof_attachment_url,
        verification_status="pending_verification",
        verification_notes=data.verification_notes,
        recorded_by_user_id=current_user.id,
        created_at=_utc_now(),
    )
    db.add(payment)
    db.commit()
    db.refresh(payment)

    log_financial_action(
        db=db,
        actor_id=current_user.id,
        actor_email=current_user.email,
        action="record_payment",
        entity_type="payment",
        entity_id=payment.id,
        new_values={"payment_ref": payment.payment_ref, "amount": payment.amount, "method": payment.payment_method},
        transaction_ref=payment.transaction_reference,
    )

    return {
        "status": "ok",
        "payment_id": payment.id,
        "payment_ref": payment.payment_ref,
        "amount": payment.amount,
        "verification_status": payment.verification_status,
        "message": "Payment recorded successfully and submitted for verification."
    }


@router.post("/payments/{payment_id}/verify")
def verify_payment(
    payment_id: int,
    verified: bool = Query(...),
    notes: Optional[str] = Query(None),
    current_user: User = Depends(require_finance_access),
    db: Session = Depends(get_db),
):
    """
    Officially verifies or rejects a recorded payment.
    When verified, atomically updates invoice paid_amount and outstanding_balance.
    """
    require_finance_access(current_user)
    payment = db.get(FinPayment, payment_id)
    if not payment:
        raise HTTPException(status_code=404, detail="Payment record not found")

    if payment.verification_status == "verified":
        raise HTTPException(status_code=400, detail="Payment has already been officially verified.")

    payment_notes = notes if isinstance(notes, str) else None
    old_status = payment.verification_status
    if verified:
        payment.verification_status = "verified"
        payment.verified_by_user_id = current_user.id
        payment.verified_at = _utc_now()
        if payment_notes:
            payment.verification_notes = payment_notes

        # Update linked invoice
        if payment.invoice_id:
            invoice = db.get(FinInvoice, payment.invoice_id)
            if invoice:
                invoice.paid_amount = round(invoice.paid_amount + payment.amount, 2)
                invoice.outstanding_balance = max(0.0, round(invoice.grand_total - invoice.paid_amount, 2))
                if invoice.outstanding_balance <= 0.01:
                    invoice.status = "paid"
                else:
                    invoice.status = "partially_paid"
                db.add(invoice)

        # Update linked tournament registration if applicable
        if payment.registration_id:
            reg = db.get(TournamentRegistration, payment.registration_id)
            if reg:
                reg.payment_status = "paid"
                db.add(reg)
    else:
        payment.verification_status = "rejected"
        payment.verified_by_user_id = current_user.id
        payment.verified_at = _utc_now()
        payment.verification_notes = payment_notes or "Payment rejected by finance reviewer."

    db.commit()

    log_financial_action(
        db=db,
        actor_id=current_user.id,
        actor_email=current_user.email,
        action="verify_payment" if verified else "reject_payment",
        entity_type="payment",
        entity_id=payment.id,
        old_values={"status": old_status},
        new_values={"status": payment.verification_status, "verified_by": current_user.email},
        reason=payment_notes,
        transaction_ref=payment.transaction_reference,
    )

    return {
        "status": "ok",
        "payment_ref": payment.payment_ref,
        "verification_status": payment.verification_status,
        "message": f"Payment successfully {'verified' if verified else 'rejected'}."
    }


# ============================================================================
# 4. EXPENSE MANAGEMENT
# ============================================================================

@router.get("/expenses")
def list_expenses(
    category: Optional[str] = Query(None),
    approval_status: Optional[str] = Query(None),
    project_id: Optional[int] = Query(None),
    tournament_id: Optional[int] = Query(None),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    current_user: User = Depends(require_finance_access),
    db: Session = Depends(get_db),
):
    query = select(FinExpense)
    if category:
        query = query.where(FinExpense.category == category)
    if approval_status:
        query = query.where(FinExpense.approval_status == approval_status)
    if project_id:
        query = query.where(FinExpense.project_id == project_id)
    if tournament_id:
        query = query.where(FinExpense.tournament_id == tournament_id)

    total = db.execute(select(func.count()).select_from(query.subquery())).scalar_one()
    expenses = db.execute(query.order_by(desc(FinExpense.expense_date)).offset(offset).limit(limit)).scalars().all()

    return {
        "total": total,
        "expenses": [
            {
                "id": e.id,
                "expense_ref": e.expense_ref,
                "description": e.description,
                "category": e.category,
                "amount": e.amount,
                "currency": e.currency,
                "expense_date": e.expense_date.isoformat() if e.expense_date else None,
                "vendor_payee": e.vendor_payee,
                "approval_status": e.approval_status,
                "is_paid": e.is_paid,
                "paid_at": e.paid_at.isoformat() if e.paid_at else None,
            }
            for e in expenses
        ]
    }


@router.post("/expenses")
def record_expense(
    data: ExpenseRecordSchema,
    current_user: User = Depends(require_finance_access),
    db: Session = Depends(get_db),
):
    count = db.execute(select(func.count(FinExpense.id))).scalar_one() + 1
    expense_ref = f"LF-EXP-{count:04d}"

    expense = FinExpense(
        expense_ref=expense_ref,
        description=data.description,
        category=data.category,
        amount=data.amount,
        currency=data.currency,
        expense_date=data.expense_date or _utc_now(),
        project_id=data.project_id,
        tournament_id=data.tournament_id,
        vendor_payee=data.vendor_payee,
        payment_method=data.payment_method,
        receipt_url=data.receipt_url,
        approval_status="submitted",
        submitted_by_user_id=current_user.id,
        is_paid=False,
        internal_notes=data.internal_notes,
        created_at=_utc_now(),
    )
    db.add(expense)
    db.commit()
    db.refresh(expense)

    log_financial_action(
        db=db,
        actor_id=current_user.id,
        actor_email=current_user.email,
        action="record_expense",
        entity_type="expense",
        entity_id=expense.id,
        new_values={"expense_ref": expense.expense_ref, "amount": expense.amount, "vendor": expense.vendor_payee},
    )

    return {"status": "ok", "expense_id": expense.id, "expense_ref": expense.expense_ref}


@router.post("/expenses/{expense_id}/approve")
def approve_expense(
    expense_id: int,
    approved: bool = Query(...),
    current_user: User = Depends(require_finance_access),
    db: Session = Depends(get_db),
):
    expense = db.get(FinExpense, expense_id)
    if not expense:
        raise HTTPException(status_code=404, detail="Expense not found")

    old_status = expense.approval_status
    expense.approval_status = "approved" if approved else "rejected"
    expense.approved_by_user_id = current_user.id
    expense.approved_at = _utc_now()
    db.commit()

    log_financial_action(
        db=db,
        actor_id=current_user.id,
        actor_email=current_user.email,
        action="approve_expense" if approved else "reject_expense",
        entity_type="expense",
        entity_id=expense.id,
        old_values={"status": old_status},
        new_values={"status": expense.approval_status},
    )

    return {"status": "ok", "expense_ref": expense.expense_ref, "approval_status": expense.approval_status}


@router.post("/expenses/{expense_id}/pay")
def mark_expense_as_paid(
    expense_id: int,
    current_user: User = Depends(require_finance_access),
    db: Session = Depends(get_db),
):
    """Marks an approved expense as paid."""
    expense = db.get(FinExpense, expense_id)
    if not expense:
        raise HTTPException(status_code=404, detail="Expense not found")

    if expense.approval_status != "approved":
        raise HTTPException(status_code=400, detail="Only approved expenses can be marked as paid.")

    expense.is_paid = True
    expense.paid_at = _utc_now()
    expense.approval_status = "paid"
    db.commit()

    log_financial_action(
        db=db,
        actor_id=current_user.id,
        actor_email=current_user.email,
        action="pay_expense",
        entity_type="expense",
        entity_id=expense.id,
        new_values={"is_paid": True, "paid_at": expense.paid_at.isoformat()},
    )

    return {"status": "ok", "expense_ref": expense.expense_ref, "message": "Expense marked as paid."}


pay_expense = mark_expense_as_paid


# ============================================================================
# 5. REFUNDS & ADJUSTMENTS
# ============================================================================

@router.post("/refunds")
def initiate_refund(
    data: RefundCreateSchema,
    current_user: User = Depends(require_finance_access),
    db: Session = Depends(get_db),
):
    """
    Initiates a refund against a verified payment.
    Enforces that refund amount cannot exceed original payment amount minus previous refunds.
    """
    payment = db.get(FinPayment, data.original_payment_id)
    if not payment:
        raise HTTPException(status_code=404, detail="Original payment not found")

    if payment.verification_status != "verified":
        raise HTTPException(status_code=400, detail="Cannot refund an unverified payment.")

    # Calculate previously approved refunds on this payment
    prior_refunds = db.execute(
        select(FinRefund).where(
            FinRefund.original_payment_id == payment.id,
            FinRefund.status.in_(["approved", "processed", "pending_approval"])
        )
    ).scalars().all()
    total_already_refunded = sum(r.amount for r in prior_refunds)

    max_refundable = round(payment.amount - total_already_refunded, 2)
    if data.amount > max_refundable:
        raise HTTPException(
            status_code=400,
            detail=f"Refund amount {data.currency} {data.amount:,.2f} exceeds maximum refundable amount {data.currency} {max_refundable:,.2f}."
        )

    count = db.execute(select(func.count(FinRefund.id))).scalar_one() + 1
    refund_ref = f"LF-REF-{count:04d}"

    refund = FinRefund(
        refund_ref=refund_ref,
        original_payment_id=payment.id,
        invoice_id=payment.invoice_id,
        amount=data.amount,
        currency=data.currency,
        reason=data.reason,
        status="pending_approval",
        initiated_by_user_id=current_user.id,
        created_at=_utc_now(),
    )
    db.add(refund)
    db.commit()
    db.refresh(refund)

    log_financial_action(
        db=db,
        actor_id=current_user.id,
        actor_email=current_user.email,
        action="initiate_refund",
        entity_type="refund",
        entity_id=refund.id,
        new_values={"refund_ref": refund.refund_ref, "amount": refund.amount},
        reason=data.reason,
        transaction_ref=payment.transaction_reference,
    )

    return {"status": "ok", "refund_id": refund.id, "refund_ref": refund.refund_ref}


@router.post("/refunds/{refund_id}/process")
def process_refund(
    refund_id: int,
    approve: bool = Query(...),
    current_user: User = Depends(require_finance_access),
    db: Session = Depends(get_db),
):
    refund = db.get(FinRefund, refund_id)
    if not refund:
        raise HTTPException(status_code=404, detail="Refund record not found")

    if refund.status == "processed":
        raise HTTPException(status_code=400, detail="Refund is already processed.")

    if approve:
        refund.status = "processed"
        refund.approved_by_user_id = current_user.id
        refund.processed_at = _utc_now()

        # Adjust invoice if linked
        if refund.invoice_id:
            invoice = db.get(FinInvoice, refund.invoice_id)
            if invoice:
                invoice.paid_amount = max(0.0, round(invoice.paid_amount - refund.amount, 2))
                invoice.outstanding_balance = min(invoice.grand_total, round(invoice.grand_total - invoice.paid_amount, 2))
                if invoice.paid_amount == 0:
                    invoice.status = "issued"
                else:
                    invoice.status = "partially_paid"
                db.add(invoice)
    else:
        refund.status = "rejected"

    db.commit()

    log_financial_action(
        db=db,
        actor_id=current_user.id,
        actor_email=current_user.email,
        action="process_refund" if approve else "reject_refund",
        entity_type="refund",
        entity_id=refund.id,
        new_values={"status": refund.status},
    )

    return {"status": "ok", "refund_ref": refund.refund_ref, "status": refund.status}


# ============================================================================
# 6. FINANCIAL AUDIT LOGS & RECONCILIATION
# ============================================================================

@router.get("/audit-logs")
def get_financial_audit_logs(
    entity_type: Optional[str] = Query(None),
    limit: int = Query(50, ge=1, le=200),
    current_user: User = Depends(require_finance_access),
    db: Session = Depends(get_db),
):
    require_finance_access(current_user)
    query = select(FinAuditLog)
    if isinstance(entity_type, str) and entity_type:
        query = query.where(FinAuditLog.entity_type == entity_type)

    limit_val = int(limit) if isinstance(limit, (int, str)) and str(limit).isdigit() else 50
    logs = db.execute(query.order_by(desc(FinAuditLog.created_at)).limit(limit_val)).scalars().all()
    return {
        "logs": [
            {
                "id": l.id,
                "actor_email": l.actor_email,
                "action": l.action,
                "entity_type": l.entity_type,
                "entity_id": l.entity_id,
                "new_values": l.new_values,
                "reason": l.reason,
                "transaction_ref": l.transaction_ref,
                "created_at": l.created_at.isoformat() if l.created_at else None,
            }
            for l in logs
        ]
    }


@router.get("/reconciliation")
def get_financial_reconciliation(
    current_user: User = Depends(require_finance_access),
    db: Session = Depends(get_db),
):
    """
    Reconciles all Invoices against Verified Payments, Outstanding Balances,
    Approved Expenses, and Tournament Registration Pools.
    """
    require_finance_access(current_user)
    invoices = db.execute(select(FinInvoice).where(FinInvoice.status != "cancelled")).scalars().all()
    payments = db.execute(select(FinPayment).where(FinPayment.verification_status == "verified")).scalars().all()
    expenses = db.execute(select(FinExpense).where(FinExpense.approval_status.in_(["approved", "paid"]))).scalars().all()

    inv_total = sum(i.grand_total for i in invoices)
    inv_paid = sum(i.paid_amount for i in invoices)
    inv_outstanding = sum(i.outstanding_balance for i in invoices)

    verified_service_payments = sum(p.amount for p in payments if p.payment_type == "client_service")
    verified_reg_payments = sum(p.amount for p in payments if p.payment_type == "tournament_registration")
    total_approved_expenses = sum(e.amount for e in expenses)

    return {
        "reconciliation": {
            "total_invoiced": round(inv_total, 2),
            "invoice_tracked_payments": round(inv_paid, 2),
            "invoice_outstanding": round(inv_outstanding, 2),
            "actual_verified_service_receipts": round(verified_service_payments, 2),
            "reconciliation_variance": round(verified_service_payments - inv_paid, 2),
            "tournament_registration_escrow": round(verified_reg_payments, 2),
            "operational_expenses_approved": round(total_approved_expenses, 2),
        }
    }


# ============================================================================
# 7. CLIENT-FACING FINANCIAL DOCUMENTS
# ============================================================================

@router.get("/client-documents")
def get_client_financial_documents(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Allows authenticated client accounts to view only their own invoices,
    quotations, and payments.
    """
    # Find client record matching user email
    client = db.execute(
        select(CrmClient).where(CrmClient.email == current_user.email.strip().lower())
    ).scalars().first()

    if not client:
        return {"documents": {"invoices": [], "quotations": [], "payments": []}}

    invoices = db.execute(select(FinInvoice).where(FinInvoice.client_id == client.id, FinInvoice.status != "draft")).scalars().all()
    quotations = db.execute(select(CrmQuotation).where(CrmQuotation.client_id == client.id, CrmQuotation.status.in_(["sent", "accepted"]))).scalars().all()
    payments = db.execute(select(FinPayment).where(FinPayment.client_id == client.id)).scalars().all()

    return {
        "client": {"name": client.name, "client_ref": client.client_ref},
        "documents": {
            "invoices": [
                {"id": i.id, "invoice_number": i.invoice_number, "grand_total": i.grand_total, "outstanding_balance": i.outstanding_balance, "status": i.status, "due_date": i.due_date.isoformat()}
                for i in invoices
            ],
            "quotations": [
                {"id": q.id, "quotation_number": q.quotation_number, "grand_total": q.grand_total, "status": q.status}
                for q in quotations
            ],
            "payments": [
                {"id": p.id, "payment_ref": p.payment_ref, "amount": p.amount, "status": p.verification_status, "date": p.payment_date.isoformat()}
                for p in payments
            ]
        }
    }
