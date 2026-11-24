"""
Chunk 6 — Lumen Notify Verification Suite
Runs against the LIVE database (lumenforge.db) using the actual ORM and service layer.
No pytest required — run with: python test_chunk6_verification.py
"""
import sys
import os
import asyncio
import unittest
from datetime import datetime, timezone

# Make sure we run from backend/
os.chdir(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ".")

from app.core.database import SessionLocal, init_db
from app.models.tms import NotificationJob, NotificationRecipient
from app.models.notification_models import (
    NotificationTemplate,
    NotificationPreference,
    NotificationDeliveryLog,
    NotificationProviderSetting,
)
from app.models.user import User
from app.services import notify_service

# ─────────────────────────────────────────
#  Helpers
# ─────────────────────────────────────────

def get_first_user_id(db) -> int | None:
    u = db.query(User).first()
    return u.id if u else None

def get_second_user_id(db) -> int | None:
    users = db.query(User).limit(2).all()
    return users[1].id if len(users) >= 2 else None


# ─────────────────────────────────────────
#  Test Cases
# ─────────────────────────────────────────

class T01_CreateInAppNotification(unittest.TestCase):
    """T01 — create_notification writes job + recipient rows"""

    def setUp(self):
        init_db()
        self.db = SessionLocal()
        self.uid = get_first_user_id(self.db)

    def tearDown(self):
        self.db.close()

    def test_notification_job_created(self):
        self.assertIsNotNone(self.uid, "Need at least one seeded user")
        job = notify_service.create_notification(
            db=self.db,
            user_ids=[self.uid],
            title="T01: Account Created",
            body="Welcome to Lumen Forge Studios!",
            channel="in_app",
            event_type="account",
            link="/profile",
        )
        self.assertIsInstance(job, NotificationJob)
        self.assertGreater(job.id, 0)

    def test_recipient_row_persisted(self):
        self.assertIsNotNone(self.uid)
        job = notify_service.create_notification(
            db=self.db,
            user_ids=[self.uid],
            title="T01b: Persist Check",
            body="Persistence test",
            channel="in_app",
            event_type="account",
        )
        recs = self.db.query(NotificationRecipient).filter(
            NotificationRecipient.job_id == job.id
        ).all()
        self.assertEqual(len(recs), 1)
        self.assertEqual(recs[0].user_id, self.uid)
        self.assertFalse(recs[0].is_read)


class T02_UnreadCount(unittest.TestCase):
    """T02 — unread count increments and decrements correctly"""

    def setUp(self):
        init_db()
        self.db = SessionLocal()
        self.uid = get_first_user_id(self.db)

    def tearDown(self):
        self.db.close()

    def test_unread_count_increases(self):
        self.assertIsNotNone(self.uid)
        _, before = notify_service.get_user_notifications(self.db, self.uid)
        notify_service.create_notification(
            db=self.db,
            user_ids=[self.uid],
            title="T02: New notification",
            body="Unread count test",
            channel="in_app",
            event_type="system",
        )
        _, after = notify_service.get_user_notifications(self.db, self.uid)
        self.assertGreater(after, before)


class T03_MarkAsRead(unittest.TestCase):
    """T03 — mark a single notification as read"""

    def setUp(self):
        init_db()
        self.db = SessionLocal()
        self.uid = get_first_user_id(self.db)

    def tearDown(self):
        self.db.close()

    def test_mark_single_read(self):
        self.assertIsNotNone(self.uid)
        job = notify_service.create_notification(
            db=self.db, user_ids=[self.uid],
            title="T03: Mark read test", body="...",
            channel="in_app", event_type="system",
        )
        rec = self.db.query(NotificationRecipient).filter(
            NotificationRecipient.job_id == job.id
        ).first()
        self.assertFalse(rec.is_read)
        ok = notify_service.mark_notification_as_read(self.db, rec.id, self.uid)
        self.assertTrue(ok)
        self.db.refresh(rec)
        self.assertTrue(rec.is_read)


class T04_MarkAllAsRead(unittest.TestCase):
    """T04 — mark all notifications as read"""

    def setUp(self):
        init_db()
        self.db = SessionLocal()
        self.uid = get_first_user_id(self.db)

    def tearDown(self):
        self.db.close()

    def test_mark_all_read(self):
        self.assertIsNotNone(self.uid)
        # Create 3 unread notifications
        for i in range(3):
            notify_service.create_notification(
                db=self.db, user_ids=[self.uid],
                title=f"T04-{i}", body="bulk mark",
                channel="in_app", event_type="system",
            )
        _, before = notify_service.get_user_notifications(self.db, self.uid)
        self.assertGreater(before, 0)
        count = notify_service.mark_all_notifications_as_read(self.db, self.uid)
        self.assertGreater(count, 0)
        _, after = notify_service.get_user_notifications(self.db, self.uid)
        self.assertEqual(after, 0)


class T05_RecipientIsolation(unittest.TestCase):
    """T05 — notification sent to user A does NOT appear for user B"""

    def setUp(self):
        init_db()
        self.db = SessionLocal()
        self.uid_a = get_first_user_id(self.db)
        self.uid_b = get_second_user_id(self.db)

    def tearDown(self):
        self.db.close()

    def test_isolation(self):
        if not self.uid_a or not self.uid_b:
            self.skipTest("Need at least 2 seeded users")
        job = notify_service.create_notification(
            db=self.db, user_ids=[self.uid_a],
            title="T05: Isolation", body="Only for user A",
            channel="in_app", event_type="security",
        )
        recs_b = self.db.query(NotificationRecipient).filter(
            NotificationRecipient.job_id == job.id,
            NotificationRecipient.user_id == self.uid_b,
        ).all()
        self.assertEqual(len(recs_b), 0, "User B received a notification meant only for User A")


class T06_NoDuplicateOnSameEvent(unittest.TestCase):
    """T06 — calling create_notification once does NOT create duplicates"""

    def setUp(self):
        init_db()
        self.db = SessionLocal()
        self.uid = get_first_user_id(self.db)

    def tearDown(self):
        self.db.close()

    def test_no_duplicate_recipients(self):
        self.assertIsNotNone(self.uid)
        # Passing the same uid twice should deduplicate
        job = notify_service.create_notification(
            db=self.db,
            user_ids=[self.uid, self.uid],
            title="T06: Dedup", body="Should be single recipient",
            channel="in_app", event_type="system",
        )
        recs = self.db.query(NotificationRecipient).filter(
            NotificationRecipient.job_id == job.id
        ).all()
        self.assertEqual(len(recs), 1, "Duplicate recipients created for the same user")


class T07_TeamRosterNotification(unittest.TestCase):
    """T07 — notify_team_roster dispatches to captain + roster members"""

    def setUp(self):
        init_db()
        self.db = SessionLocal()

    def tearDown(self):
        self.db.close()

    def test_team_roster_notify(self):
        from app.models.tms import Team, TeamRoster
        team = self.db.query(Team).first()
        if not team:
            self.skipTest("No seeded teams")
        job = notify_service.notify_team_roster(
            db=self.db,
            team_id=team.id,
            title="T07: Roster alert",
            body="Check your roster assignment.",
            event_type="roster",
            link=f"/squads/{team.id}",
        )
        self.assertIsNotNone(job)
        recs = self.db.query(NotificationRecipient).filter(
            NotificationRecipient.job_id == job.id
        ).all()
        self.assertGreater(len(recs), 0, "No recipients created for team roster notification")


class T08_PaginationWorks(unittest.TestCase):
    """T08 — get_user_notifications respects the limit parameter"""

    def setUp(self):
        init_db()
        self.db = SessionLocal()
        self.uid = get_first_user_id(self.db)

    def tearDown(self):
        self.db.close()

    def test_pagination_limit(self):
        self.assertIsNotNone(self.uid)
        for i in range(5):
            notify_service.create_notification(
                db=self.db, user_ids=[self.uid],
                title=f"T08-{i}", body="paging",
                channel="in_app", event_type="system",
            )
        notifs, _ = notify_service.get_user_notifications(self.db, self.uid, limit=3)
        self.assertLessEqual(len(notifs), 3)


class T09_UnreadFilterWorks(unittest.TestCase):
    """T09 — unread_only=True filters out already-read notifications"""

    def setUp(self):
        init_db()
        self.db = SessionLocal()
        self.uid = get_first_user_id(self.db)

    def tearDown(self):
        self.db.close()

    def test_unread_filter(self):
        self.assertIsNotNone(self.uid)
        # Mark all existing read first
        notify_service.mark_all_notifications_as_read(self.db, self.uid)
        # Create one new unread
        notify_service.create_notification(
            db=self.db, user_ids=[self.uid],
            title="T09: Unread filter", body="...",
            channel="in_app", event_type="system",
        )
        notifs, count = notify_service.get_user_notifications(self.db, self.uid, unread_only=True)
        self.assertGreater(count, 0)
        for n in notifs:
            self.assertFalse(n.is_read, "Read notification returned when unread_only=True")


class T10_ModelTableExistence(unittest.TestCase):
    """T10 — new notification model tables exist in the DB"""

    def setUp(self):
        init_db()
        self.db = SessionLocal()

    def tearDown(self):
        self.db.close()

    def test_tables_exist(self):
        from sqlalchemy import inspect
        inspector = inspect(self.db.bind)
        tables = inspector.get_table_names()
        for name in [
            "notification_jobs",
            "notification_recipients",
            "notification_templates",
            "notification_preferences",
            "notification_delivery_logs",
            "notification_provider_settings",
        ]:
            self.assertIn(name, tables, f"Table '{name}' not found in DB")


class T11_PreferencesRoundTrip(unittest.TestCase):
    """T11 — notification preferences can be inserted and queried"""

    def setUp(self):
        init_db()
        self.db = SessionLocal()
        self.uid = get_first_user_id(self.db)

    def tearDown(self):
        self.db.close()

    def test_preference_insert_and_query(self):
        self.assertIsNotNone(self.uid)
        # Clean up any existing pref for this test
        existing = self.db.query(NotificationPreference).filter(
            NotificationPreference.user_id == self.uid,
            NotificationPreference.channel == "email",
            NotificationPreference.category == "match",
        ).first()
        if not existing:
            pref = NotificationPreference(
                user_id=self.uid, channel="email", category="match", enabled=False
            )
            self.db.add(pref)
            self.db.commit()
        result = self.db.query(NotificationPreference).filter(
            NotificationPreference.user_id == self.uid,
            NotificationPreference.channel == "email",
            NotificationPreference.category == "match",
        ).first()
        self.assertIsNotNone(result)
        self.assertFalse(result.enabled)


class T12_TemplateInsert(unittest.TestCase):
    """T12 — notification templates can be inserted and queried"""

    def setUp(self):
        init_db()
        self.db = SessionLocal()

    def tearDown(self):
        self.db.close()

    def test_template_insert(self):
        existing = self.db.query(NotificationTemplate).filter(
            NotificationTemplate.name == "registration_approved",
            NotificationTemplate.channel == "in_app",
        ).first()
        if not existing:
            tmpl = NotificationTemplate(
                channel="in_app",
                name="registration_approved",
                subject=None,
                body="Your squad registration for {{tournament}} has been approved.",
            )
            self.db.add(tmpl)
            self.db.commit()
        result = self.db.query(NotificationTemplate).filter(
            NotificationTemplate.name == "registration_approved"
        ).first()
        self.assertIsNotNone(result)
        self.assertIn("{{tournament}}", result.body)


class T13_NotificationHistoryCategories(unittest.TestCase):
    """T13 — notifications with event_type are distinguishable by category"""

    def setUp(self):
        init_db()
        self.db = SessionLocal()
        self.uid = get_first_user_id(self.db)

    def tearDown(self):
        self.db.close()

    def test_different_event_types(self):
        self.assertIsNotNone(self.uid)
        for et in ["account", "squad", "tournament", "registration", "match"]:
            notify_service.create_notification(
                db=self.db, user_ids=[self.uid],
                title=f"T13: {et}", body=f"Event type {et}",
                channel="in_app", event_type=et,
            )
        from app.models.tms import NotificationRecipient
        for et in ["account", "squad", "tournament", "registration", "match"]:
            # Find job with this event_type
            job = self.db.query(NotificationJob).filter(
                NotificationJob.event_type == et,
                NotificationJob.title == f"T13: {et}",
            ).first()
            self.assertIsNotNone(job, f"No job found for event_type={et}")


class T14_UnauthorizedAccessBlocked(unittest.TestCase):
    """T14 — user B cannot mark user A's notification as read"""

    def setUp(self):
        init_db()
        self.db = SessionLocal()
        self.uid_a = get_first_user_id(self.db)
        self.uid_b = get_second_user_id(self.db)

    def tearDown(self):
        self.db.close()

    def test_cross_user_mark_blocked(self):
        if not self.uid_a or not self.uid_b:
            self.skipTest("Need at least 2 seeded users")
        job = notify_service.create_notification(
            db=self.db, user_ids=[self.uid_a],
            title="T14: Private", body="...",
            channel="in_app", event_type="security",
        )
        rec = self.db.query(NotificationRecipient).filter(
            NotificationRecipient.job_id == job.id
        ).first()
        # User B tries to mark User A's notification as read
        result = notify_service.mark_notification_as_read(self.db, rec.id, self.uid_b)
        self.assertFalse(result, "User B was allowed to mark user A's notification as read!")


class T15_EmailChannelJobCreated(unittest.TestCase):
    """T15 — email-channel jobs are created with status=pending (not auto-delivered)"""

    def setUp(self):
        init_db()
        self.db = SessionLocal()
        self.uid = get_first_user_id(self.db)

    def tearDown(self):
        self.db.close()

    def test_email_job_pending(self):
        self.assertIsNotNone(self.uid)
        job = notify_service.create_notification(
            db=self.db, user_ids=[self.uid],
            title="T15: Email pending",
            body="Please verify your email address.",
            channel="email",
            event_type="account",
        )
        self.assertEqual(job.status, "pending",
                         "Email channel job should start as 'pending', not auto-delivered")


if __name__ == "__main__":
    loader = unittest.TestLoader()
    suite = loader.loadTestsFromModule(__import__("__main__"))
    runner = unittest.TextTestRunner(verbosity=2)
    result = runner.run(suite)

    passed = result.testsRun - len(result.failures) - len(result.errors)
    print(f"\n{'='*60}")
    print(f"CHUNK 6 LUMEN NOTIFY VERIFICATION")
    print(f"Tests run:    {result.testsRun}")
    print(f"Passed:       {passed}")
    print(f"Failed:       {len(result.failures)}")
    print(f"Errors:       {len(result.errors)}")
    print(f"{'='*60}")
    if result.wasSuccessful():
        print("RESULT: TASK 1 COMPLETE (in-app layer)")
    else:
        print("RESULT: TASK INCOMPLETE — see failures above")
    sys.exit(0 if result.wasSuccessful() else 1)
