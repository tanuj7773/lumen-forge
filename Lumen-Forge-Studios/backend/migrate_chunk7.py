"""
Lumen Forge Studios — Chunk 7 Database Migration
Creates all CRM and Finance tables if they do not already exist.
"""
import os
import sys

os.chdir(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ".")

from app.core.database import engine, Base
from sqlalchemy import inspect
from app.models.crm import (
    CrmClient,
    CrmClientContact,
    CrmLead,
    CrmQuotation,
    CrmQuotationItem,
    CrmProject,
    CrmProjectMilestone,
    FinInvoice,
    FinInvoiceItem,
    FinPayment,
    FinExpense,
    FinRefund,
    CrmActivityTimeline,
    FinAuditLog,
)

inspector = inspect(engine)
existing = set(inspector.get_table_names())

models = [
    CrmClient,
    CrmClientContact,
    CrmLead,
    CrmQuotation,
    CrmQuotationItem,
    CrmProject,
    CrmProjectMilestone,
    FinInvoice,
    FinInvoiceItem,
    FinPayment,
    FinExpense,
    FinRefund,
    CrmActivityTimeline,
    FinAuditLog,
]

for model in models:
    tname = model.__tablename__
    if tname not in existing:
        model.__table__.create(engine)
        print(f"  [+] Created table: {tname}")
    else:
        print(f"  [=] Already exists: {tname}")

print("\nChunk 7 Migration Complete: All CRM and Financial tables verified.")
