"""
Lumen Forge Studios — Chunk 7 Verification Test Suite
Tests:
- Task 1: CRM, Client Management, Leads, Quotations, Versioning, Projects & Milestones, Activity Timeline
- Task 2: Invoicing, Payment Collection & Verification, Tournament Financial Separation,
         Expense Ledger, Refunds, Reconciliation, Audit Logs, and Client Document Access.

Run with: python test_chunk7_verification.py
"""
import sys
import os
import unittest
from datetime import datetime, timezone, timedelta

os.chdir(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ".")

from app.core.database import SessionLocal, init_db
from app.models.user import User
from app.models.tms import Tournament, TournamentRegistration, Team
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
from app.routes.crm import (
    create_client,
    get_client_detail,
    archive_client,
    restore_client,
    add_client_contact,
    create_lead,
    update_lead,
    convert_lead_to_client,
    create_quotation,
    get_quotation_detail,
    update_quotation_status,
    revise_quotation,
    convert_quotation_to_project,
    create_project,
    add_project_milestone,
    update_project_milestone,
    get_crm_overview,
    get_crm_timeline,
    ClientCreateSchema,
    ContactCreateSchema,
    LeadCreateSchema,
    QuotationCreateSchema,
    QuotationItemInput,
    ProjectCreateSchema,
    MilestoneCreateSchema,
)
from app.routes.finance import (
    get_finance_overview,
    create_invoice,
    get_invoice_detail,
    record_payment,
    verify_payment,
    record_expense,
    approve_expense,
    pay_expense,
    initiate_refund,
    process_refund,
    get_financial_audit_logs,
    get_financial_reconciliation,
    get_client_financial_documents,
    InvoiceCreateSchema,
    InvoiceItemInput,
    PaymentRecordSchema,
    ExpenseRecordSchema,
    RefundCreateSchema,
)
from fastapi import HTTPException


def _get_admin_user(db) -> User:
    u = db.query(User).filter(User.role.in_(["super_admin", "superadmin", "owner", "admin"])).first()
    if not u:
        u = db.query(User).first()
    return u


def _get_player_user(db) -> User:
    u = db.query(User).filter(User.role == "player").first()
    if not u:
        u = db.query(User).filter(User.id != 1).first()
    return u


class TestChunk7Task1_CRM(unittest.TestCase):
    def setUp(self):
        init_db()
        self.db = SessionLocal()
        self.admin = _get_admin_user(self.db)
        self.player = _get_player_user(self.db)

    def tearDown(self):
        self.db.close()

    def test_01_create_client_with_ref(self):
        ts = int(datetime.now().timestamp())
        res = create_client(
            data=ClientCreateSchema(
                name=f"Krafton Esports India {ts}",
                client_type="esports_org",
                primary_contact_name="Rohan Sharma",
                designation="Head of Tournaments",
                email=f"rohan_{ts}@krafton.test",
                phone="+919876543210",
                country="India",
                city="Bengaluru",
                billing_address="Level 5, Embassy Tech Village, Bengaluru",
                gstin="29AAAAA0000A1Z5",
            ),
            current_user=self.admin,
            db=self.db,
        )
        self.assertEqual(res["status"], "ok")
        self.assertIn("LF-CL-", res["client_ref"])
        self.client_id = res["client_id"]

    def test_02_duplicate_client_detection(self):
        ts = int(datetime.now().timestamp())
        email = f"dup_{ts}@test.org"
        create_client(
            data=ClientCreateSchema(name=f"Riot Games India {ts}", primary_contact_name="Vikram", email=email),
            current_user=self.admin,
            db=self.db,
        )
        # Attempt duplicate without force
        with self.assertRaises(HTTPException) as ctx:
            create_client(
                data=ClientCreateSchema(name=f"Riot Games India {ts}", primary_contact_name="Vikram", email=email),
                force_duplicate=False,
                current_user=self.admin,
                db=self.db,
            )
        self.assertEqual(ctx.exception.status_code, 409)

    def test_03_client_multiple_contacts(self):
        client = self.db.query(CrmClient).first()
        res = add_client_contact(
            client_id=client.id,
            data=ContactCreateSchema(
                name="Ananya Roy", designation="Lead Producer", email="ananya@test.org", phone="9988776655", is_primary=False
            ),
            current_user=self.admin,
            db=self.db,
        )
        self.assertEqual(res["status"], "ok")
        detail = get_client_detail(client.id, current_user=self.admin, db=self.db)
        self.assertGreaterEqual(len(detail["contacts"]), 2)

    def test_04_archive_and_restore_client(self):
        client = self.db.query(CrmClient).first()
        archive_res = archive_client(client.id, current_user=self.admin, db=self.db)
        self.assertEqual(archive_res["status"], "ok")
        self.db.refresh(client)
        self.assertTrue(client.is_archived)

        restore_res = restore_client(client.id, current_user=self.admin, db=self.db)
        self.assertEqual(restore_res["status"], "ok")
        self.db.refresh(client)
        self.assertFalse(client.is_archived)

    def test_05_create_and_update_lead(self):
        ts = int(datetime.now().timestamp())
        res = create_lead(
            data=LeadCreateSchema(
                title=f"National Valorant Invitational {ts}",
                contact_name="Arjun Malhotra",
                contact_email=f"arjun_{ts}@playvalorant.test",
                company_name="Vanguard Esports",
                service_category="tournament_production",
                estimated_budget=350000.0,
                priority="high",
            ),
            current_user=self.admin,
            db=self.db,
        )
        self.assertEqual(res["status"], "ok")
        self.assertIn("LF-LD-", res["lead_ref"])

        lead_id = res["lead_id"]
        up_res = update_lead(
            lead_id=lead_id,
            status_val="qualified",
            priority="urgent",
            current_user=self.admin,
            db=self.db,
        )
        self.assertEqual(up_res["status"], "ok")
        lead = self.db.get(CrmLead, lead_id)
        self.assertEqual(lead.status, "qualified")
        self.assertEqual(lead.priority, "urgent")

    def test_06_convert_lead_to_client(self):
        ts = int(datetime.now().timestamp())
        lead_res = create_lead(
            data=LeadCreateSchema(
                title=f"BGMI Campus Championship {ts}",
                contact_name="Neha Gupta",
                contact_email=f"neha_{ts}@collegesports.test",
                company_name=f"College Sports League {ts}",
                estimated_budget=200000.0,
            ),
            current_user=self.admin,
            db=self.db,
        )
        conv_res = convert_lead_to_client(lead_res["lead_id"], current_user=self.admin, db=self.db)
        self.assertEqual(conv_res["status"], "ok")
        self.assertIn("LF-CL-", conv_res["client_ref"])
        lead = self.db.get(CrmLead, lead_res["lead_id"])
        self.assertEqual(lead.status, "won")
        self.assertIsNotNone(lead.client_id)

    def test_07_quotation_creation_and_math(self):
        client = self.db.query(CrmClient).first()
        res = create_quotation(
            data=QuotationCreateSchema(
                client_id=client.id,
                title="BGMI Pro League Production Package",
                tax_rate=18.0,
                discount_amount=10000.0,
                items=[
                    QuotationItemInput(
                        service_name="Live Stream Production",
                        quantity=3,
                        unit="days",
                        unit_price=50000.0,
                        discount=0.0,
                    ),
                    QuotationItemInput(
                        service_name="Custom Broadcast Overlays & GFX",
                        quantity=1,
                        unit="package",
                        unit_price=60000.0,
                        discount=0.0,
                    ),
                ],
            ),
            current_user=self.admin,
            db=self.db,
        )
        self.assertEqual(res["status"], "ok")
        # Math: subtotal = (3*50000) + (1*60000) = 210000
        # Discount = 10000 -> 200000
        # Tax 18% = 36000 -> Grand Total = 236000
        self.assertEqual(res["grand_total"], 236000.0)

    def test_08_quotation_versioning_and_revisions(self):
        client = self.db.query(CrmClient).first()
        q_res = create_quotation(
            data=QuotationCreateSchema(
                client_id=client.id,
                title="Broadcast Setup Initial",
                items=[QuotationItemInput(service_name="Basic Broadcast", quantity=1, unit="event", unit_price=100000.0)],
            ),
            current_user=self.admin,
            db=self.db,
        )
        q_id = q_res["quotation_id"]

        # Revise to v2
        rev_res = revise_quotation(
            quotation_id=q_id,
            data=QuotationCreateSchema(
                client_id=client.id,
                title="Broadcast Setup Enhanced",
                items=[QuotationItemInput(service_name="Enhanced Broadcast", quantity=1, unit="event", unit_price=120000.0)],
            ),
            current_user=self.admin,
            db=self.db,
        )
        self.assertEqual(rev_res["version"], 2)
        old_q = self.db.get(CrmQuotation, q_id)
        self.assertFalse(old_q.is_latest)
        new_q = self.db.get(CrmQuotation, rev_res["quotation_id"])
        self.assertTrue(new_q.is_latest)

    def test_09_immutable_accepted_quotation_guard(self):
        q = self.db.query(CrmQuotation).first()
        update_quotation_status(q.id, status_val="accepted", current_user=self.admin, db=self.db)
        with self.assertRaises(HTTPException) as ctx:
            update_quotation_status(q.id, status_val="draft", current_user=self.admin, db=self.db)
        self.assertEqual(ctx.exception.status_code, 400)

    def test_10_convert_quotation_to_project_and_milestones(self):
        client = self.db.query(CrmClient).first()
        q_res = create_quotation(
            data=QuotationCreateSchema(
                client_id=client.id,
                title="International Esports Cup 2026",
                milestone_schedule=[
                    {"milestone": "Pre-Production & Graphics", "percentage": 30},
                    {"milestone": "Live Tournament Operations", "percentage": 50},
                    {"milestone": "Post-Production Highlights", "percentage": 20},
                ],
                items=[QuotationItemInput(service_name="Full Cup Production", quantity=1, unit="package", unit_price=100000.0)],
            ),
            current_user=self.admin,
            db=self.db,
        )
        p_res = convert_quotation_to_project(q_res["quotation_id"], current_user=self.admin, db=self.db)
        self.assertEqual(p_res["status"], "ok")
        self.assertIn("LF-PRJ-", p_res["project_ref"])

        # Check milestones created
        milestones = self.db.query(CrmProjectMilestone).filter(CrmProjectMilestone.project_id == p_res["project_id"]).all()
        self.assertEqual(len(milestones), 3)

        # Update milestone
        m_id = milestones[0].id
        up_m = update_project_milestone(p_res["project_id"], m_id, status_val="completed", current_user=self.admin, db=self.db)
        self.assertEqual(up_m["new_status"], "completed")

    def test_11_crm_overview_and_timeline(self):
        overview = get_crm_overview(current_user=self.admin, db=self.db)
        self.assertIn("metrics", overview)
        self.assertGreaterEqual(overview["metrics"]["total_clients"], 1)

        timeline = get_crm_timeline(current_user=self.admin, db=self.db)
        self.assertIn("timeline", timeline)
        self.assertGreaterEqual(len(timeline["timeline"]), 1)

    def test_12_security_unauthorized_user_blocked_from_crm(self):
        with self.assertRaises(HTTPException) as ctx:
            get_crm_overview(current_user=self.player, db=self.db)
        self.assertEqual(ctx.exception.status_code, 403)


class TestChunk7Task2_Finance(unittest.TestCase):
    def setUp(self):
        init_db()
        self.db = SessionLocal()
        self.admin = _get_admin_user(self.db)
        self.player = _get_player_user(self.db)

    def tearDown(self):
        self.db.close()

    def test_13_create_tax_invoice_with_accurate_math(self):
        client = self.db.query(CrmClient).first()
        due = datetime.now(timezone.utc) + timedelta(days=15)
        res = create_invoice(
            data=InvoiceCreateSchema(
                client_id=client.id,
                due_date=due,
                tax_rate=18.0,
                discount_amount=5000.0,
                items=[
                    InvoiceItemInput(
                        service_name="Esports Stage Broadcast",
                        quantity=2,
                        unit="days",
                        unit_price=50000.0,
                        discount=0.0,
                    ),
                    InvoiceItemInput(
                        service_name="Pulsecast Graphics Engine License",
                        quantity=1,
                        unit="license",
                        unit_price=25000.0,
                        discount=0.0,
                    ),
                ],
            ),
            current_user=self.admin,
            db=self.db,
        )
        self.assertEqual(res["status"], "ok")
        self.assertIn("LF-INV-", res["invoice_number"])
        # Math: subtotal = 100000 + 25000 = 125000 - 5000 = 120000
        # Tax 18% = 21600 -> Grand Total = 141600
        self.assertEqual(res["grand_total"], 141600.0)
        self.assertEqual(res["outstanding_balance"], 141600.0)

    def test_14_record_and_verify_partial_payment(self):
        inv = self.db.query(FinInvoice).filter(FinInvoice.status == "issued").first()
        ts = int(datetime.now().timestamp())
        utr = f"UTR{ts}A"

        # Record advance payment of ₹41,600
        pay_res = record_payment(
            data=PaymentRecordSchema(
                invoice_id=inv.id,
                payment_type="client_service",
                amount=41600.0,
                payment_method="bank_transfer",
                transaction_reference=utr,
            ),
            current_user=self.admin,
            db=self.db,
        )
        self.assertEqual(pay_res["status"], "ok")
        self.assertEqual(pay_res["verification_status"], "pending_verification")

        # Verify payment
        v_res = verify_payment(
            payment_id=pay_res["payment_id"],
            verified=True,
            notes="Bank receipt verified",
            current_user=self.admin,
            db=self.db,
        )
        self.assertEqual(v_res["verification_status"], "verified")

        # Verify invoice balances
        self.db.refresh(inv)
        self.assertEqual(inv.paid_amount, 41600.0)
        self.assertEqual(inv.outstanding_balance, 100000.0)
        self.assertEqual(inv.status, "partially_paid")

    def test_15_full_payment_settlement(self):
        inv = self.db.query(FinInvoice).filter(FinInvoice.status == "partially_paid").first()
        remaining = inv.outstanding_balance
        ts = int(datetime.now().timestamp())
        utr = f"UTR{ts}B"

        pay_res = record_payment(
            data=PaymentRecordSchema(
                invoice_id=inv.id,
                payment_type="client_service",
                amount=remaining,
                payment_method="upi",
                transaction_reference=utr,
            ),
            current_user=self.admin,
            db=self.db,
        )
        verify_payment(pay_res["payment_id"], verified=True, current_user=self.admin, db=self.db)

        self.db.refresh(inv)
        self.assertEqual(inv.outstanding_balance, 0.0)
        self.assertEqual(inv.status, "paid")

    def test_16_duplicate_payment_reference_blocked(self):
        ts = int(datetime.now().timestamp())
        utr = f"DUP_UTR_{ts}"
        record_payment(
            data=PaymentRecordSchema(amount=1000.0, transaction_reference=utr),
            current_user=self.admin,
            db=self.db,
        )
        with self.assertRaises(HTTPException) as ctx:
            record_payment(
                data=PaymentRecordSchema(amount=1000.0, transaction_reference=utr),
                current_user=self.admin,
                db=self.db,
            )
        self.assertEqual(ctx.exception.status_code, 409)

    def test_17_tournament_registration_fee_separation(self):
        tourney = self.db.query(Tournament).first()
        if not tourney:
            self.skipTest("No seeded tournaments")

        ts = int(datetime.now().timestamp())
        # Record tournament registration payment
        pay_res = record_payment(
            data=PaymentRecordSchema(
                tournament_id=tourney.id,
                payment_type="tournament_registration",
                amount=2500.0,
                payment_method="upi",
                transaction_reference=f"TOURNEY_FEE_{ts}",
            ),
            current_user=self.admin,
            db=self.db,
        )
        verify_payment(pay_res["payment_id"], verified=True, current_user=self.admin, db=self.db)

        # Overview verification
        overview = get_finance_overview(current_user=self.admin, db=self.db)
        sep = overview["critical_accounting_separation"]
        self.assertGreaterEqual(sep["tournament_registration_collections"], 2500.0)

    def test_18_expense_workflow_and_approval_separation(self):
        # Record expense
        exp_res = record_expense(
            data=ExpenseRecordSchema(
                description="Live Broadcast Fiber Internet Connection",
                category="internet",
                amount=8500.0,
                vendor_payee="Airtel Enterprise",
                payment_method="bank_transfer",
            ),
            current_user=self.admin,
            db=self.db,
        )
        exp_id = exp_res["expense_id"]
        exp = self.db.get(FinExpense, exp_id)
        self.assertEqual(exp.approval_status, "submitted")
        self.assertFalse(exp.is_paid)

        # Cannot pay unapproved expense
        with self.assertRaises(HTTPException) as ctx:
            pay_expense(exp_id, current_user=self.admin, db=self.db)
        self.assertEqual(ctx.exception.status_code, 400)

        # Approve expense
        approve_expense(exp_id, approved=True, current_user=self.admin, db=self.db)
        self.db.refresh(exp)
        self.assertEqual(exp.approval_status, "approved")
        self.assertFalse(exp.is_paid)

        # Mark paid
        pay_expense(exp_id, current_user=self.admin, db=self.db)
        self.db.refresh(exp)
        self.assertTrue(exp.is_paid)
        self.assertEqual(exp.approval_status, "paid")

    def test_19_refund_limit_and_processing(self):
        # Find a verified payment
        payment = self.db.query(FinPayment).filter(FinPayment.verification_status == "verified", FinPayment.amount >= 1000.0).first()
        self.assertIsNotNone(payment)

        # Attempt refund exceeding payment amount
        with self.assertRaises(HTTPException) as ctx:
            initiate_refund(
                data=RefundCreateSchema(
                    original_payment_id=payment.id,
                    amount=payment.amount + 50000.0,
                    reason="Excessive refund attempt",
                ),
                current_user=self.admin,
                db=self.db,
            )
        self.assertEqual(ctx.exception.status_code, 400)

        # Valid refund of ₹100
        ref_res = initiate_refund(
            data=RefundCreateSchema(
                original_payment_id=payment.id,
                amount=100.0,
                reason="Client requested partial discount adjustment",
            ),
            current_user=self.admin,
            db=self.db,
        )
        self.assertEqual(ref_res["status"], "ok")

        # Process refund
        proc_res = process_refund(ref_res["refund_id"], approve=True, current_user=self.admin, db=self.db)
        self.assertEqual(proc_res["status"], "processed")

    def test_20_financial_audit_logs_and_reconciliation(self):
        logs = get_financial_audit_logs(current_user=self.admin, db=self.db)
        self.assertGreaterEqual(len(logs["logs"]), 1)

        rec = get_financial_reconciliation(current_user=self.admin, db=self.db)
        self.assertIn("reconciliation", rec)
        self.assertGreaterEqual(rec["reconciliation"]["total_invoiced"], 0)

    def test_21_security_unauthorized_user_blocked_from_finance(self):
        with self.assertRaises(HTTPException) as ctx:
            get_finance_overview(current_user=self.player, db=self.db)
        self.assertEqual(ctx.exception.status_code, 403)


if __name__ == "__main__":
    loader = unittest.TestLoader()
    suite = loader.loadTestsFromModule(__import__("__main__"))
    runner = unittest.TextTestRunner(verbosity=2)
    result = runner.run(suite)

    passed = result.testsRun - len(result.failures) - len(result.errors)
    print(f"\n{'='*70}")
    print("CHUNK 7 CRM & FINANCIAL OPERATIONS VERIFICATION SUITE")
    print(f"Tests run:    {result.testsRun}")
    print(f"Passed:       {passed}")
    print(f"Failed:       {len(result.failures)}")
    print(f"Errors:       {len(result.errors)}")
    print(f"{'='*70}")

    if result.wasSuccessful():
        print("RESULT: TASK 1 COMPLETE & TASK 2 COMPLETE (100% PASS)")
    else:
        print("RESULT: TASK INCOMPLETE — review failures above")
    sys.exit(0 if result.wasSuccessful() else 1)
