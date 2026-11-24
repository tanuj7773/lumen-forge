"""
Lumen Forge Studios — Stabilization Verification Test Suite
Direct In-Process Route Invocation Suite.
Verifies:
- Task A: Geographic Intelligence drilldown & player discovery API
- Task B: Organizer Console access, context switching & permission enforcement
- Task C: Gmail API status, logs & test email error handling
"""
import sys
import os
import unittest
from datetime import datetime, timezone

os.chdir(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ".")

from fastapi import HTTPException
from app.core.database import SessionLocal
from app.core.security import hash_password
from app.models.user import User
from app.models.tms import Organization, OrganizationMembership, Team, TeamRoster
from sqlalchemy import select

from app.routes.intelligence import get_geographic_intelligence, get_geographic_players
from app.routes.tms import get_organization_stats, list_organization_members
from app.routes.gmail import get_gmail_status, get_email_logs, send_test_email, TestEmailRequest


class TestStabilizationVerification(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.db = SessionLocal()

        # Admin user
        cls.admin_user = cls.db.execute(select(User).where(User.role == "super_admin")).scalars().first()
        if not cls.admin_user:
            cls.admin_user = cls.db.execute(select(User).where(User.role == "admin")).scalars().first()
        assert cls.admin_user is not None, "Admin user must exist"

        # Regular client user
        cls.client_user = cls.db.execute(select(User).where(User.email == "regular_player_test@lumenforge.studio")).scalars().first()
        if not cls.client_user:
            cls.client_user = User(
                name="Regular Player",
                email="regular_player_test@lumenforge.studio",
                password_hash=hash_password("TestPass123!"),
                role="client",
                country="India",
                state="Maharashtra",
                city="Mumbai",
                in_game_name="LumenNinja",
                game_uid="1234567890",
                primary_game="bgmi",
            )
            cls.db.add(cls.client_user)
            cls.db.commit()
            cls.db.refresh(cls.client_user)

        # Explicitly set country to "Unspecified" via query to bypass model default
        cls.unspecified_user = cls.db.execute(select(User).where(User.email == "unspecified_user_test@lumenforge.studio")).scalars().first()
        if not cls.unspecified_user:
            cls.unspecified_user = User(
                name="Unspecified Location User",
                email="unspecified_user_test@lumenforge.studio",
                password_hash=hash_password("TestPass123!"),
                role="client",
                country="Unspecified",
                state=None,
                city=None,
                in_game_name="GhostOperative",
                game_uid="999888777",
                primary_game="valorant",
            )
            cls.db.add(cls.unspecified_user)
            cls.db.commit()
            cls.db.refresh(cls.unspecified_user)
        else:
            cls.unspecified_user.country = "Unspecified"
            cls.unspecified_user.state = None
            cls.unspecified_user.city = None
            cls.db.commit()

        # Organization
        cls.org = cls.db.execute(select(Organization)).scalars().first()
        if not cls.org:
            cls.org = Organization(
                name="Apex Esports League",
                slug="apex-esports-league",
                owner_id=cls.admin_user.id,
                verified=True,
            )
            cls.db.add(cls.org)
            cls.db.commit()
            cls.db.refresh(cls.org)

    @classmethod
    def tearDownClass(cls):
        cls.db.close()

    # ──────────────────────────────────────────────────────────────────────────
    # TASK A: GEOGRAPHIC INTELLIGENCE & PLAYER DISCOVERY
    # ──────────────────────────────────────────────────────────────────────────

    def test_01_geographic_distribution(self):
        """Test geographic distribution summary returns countries, states, and cities."""
        res = get_geographic_intelligence(
            preset="all_time",
            country=None,
            state=None,
            game=None,
            current_user=self.admin_user,
            db=self.db,
        )
        self.assertIn("countries", res)
        self.assertIn("states", res)
        self.assertIn("cities", res)
        self.assertTrue(len(res["countries"]) > 0)
        print(f"  ✓ test_01_geographic_distribution: {len(res['countries'])} countries, {len(res['states'])} states, {len(res['cities'])} cities.")

    def test_02_geographic_players_all(self):
        """Test geographic players listing returns paginated results."""
        res = get_geographic_players(
            country=None,
            state=None,
            city=None,
            game=None,
            search=None,
            page=1,
            page_size=15,
            current_user=self.admin_user,
            db=self.db,
        )
        self.assertIn("players", res)
        self.assertIn("total", res)
        self.assertGreaterEqual(res["total"], 1)
        self.assertLessEqual(len(res["players"]), 15)
        print(f"  ✓ test_02_geographic_players_all: {res['total']} total players discovered.")

    def test_03_geographic_players_country_filter(self):
        """Test geographic players filtered by country."""
        res = get_geographic_players(
            country="India",
            state=None,
            city=None,
            game=None,
            search=None,
            page=1,
            page_size=15,
            current_user=self.admin_user,
            db=self.db,
        )
        for p in res["players"]:
            self.assertEqual(p["country"], "India")
        print(f"  ✓ test_03_geographic_players_country_filter: verified {len(res['players'])} India players.")

    def test_04_geographic_players_unspecified_bucket(self):
        """Test geographic players with Unspecified location handling."""
        res = get_geographic_players(
            country="Unspecified",
            state=None,
            city=None,
            game=None,
            search=None,
            page=1,
            page_size=15,
            current_user=self.admin_user,
            db=self.db,
        )
        self.assertGreaterEqual(res["total"], 1)
        matching = [p for p in res["players"] if p["id"] == self.unspecified_user.id]
        self.assertEqual(len(matching), 1)
        self.assertEqual(matching[0]["country"], "Unspecified")
        print(f"  ✓ test_04_geographic_players_unspecified_bucket: correctly routed unspecified user #{self.unspecified_user.id}.")

    def test_05_geographic_players_search_filter(self):
        """Test searching players by IGN."""
        res = get_geographic_players(
            country=None,
            state=None,
            city=None,
            game=None,
            search=self.client_user.in_game_name,
            page=1,
            page_size=15,
            current_user=self.admin_user,
            db=self.db,
        )
        self.assertGreaterEqual(res["total"], 1)
        matching = [p for p in res["players"] if p["in_game_name"] == self.client_user.in_game_name]
        self.assertEqual(len(matching), 1)
        print(f"  ✓ test_05_geographic_players_search_filter: successfully matched IGN '{self.client_user.in_game_name}'.")

    # ──────────────────────────────────────────────────────────────────────────
    # TASK B: ORGANIZER CONSOLE PERMISSIONS
    # ──────────────────────────────────────────────────────────────────────────

    def test_06_platform_owner_can_access_org_members(self):
        """Platform Owner/Super Admin can inspect members of any organization."""
        members = list_organization_members(
            org_id=self.org.id,
            current_user=self.admin_user,
            db=self.db,
        )
        self.assertIsInstance(members, list)
        print(f"  ✓ test_06_platform_owner_can_access_org_members: Platform Owner accessed {len(members)} members for org {self.org.slug}.")

    def test_07_platform_owner_can_access_org_stats(self):
        """Platform Owner can access reports and stats of any organization."""
        stats = get_organization_stats(
            org_id=self.org.id,
            current_user=self.admin_user,
            db=self.db,
        )
        self.assertIn("total_tournaments", stats)
        print(f"  ✓ test_07_platform_owner_can_access_org_stats: stats retrieved ({stats['total_tournaments']} tournaments).")

    def test_08_non_member_forbidden_from_org_members(self):
        """Non-member user is denied access to organization members."""
        if self.org.owner_id != self.client_user.id:
            with self.assertRaises(HTTPException) as ctx:
                list_organization_members(
                    org_id=self.org.id,
                    current_user=self.client_user,
                    db=self.db,
                )
            self.assertEqual(ctx.exception.status_code, 403)
            print("  ✓ test_08_non_member_forbidden_from_org_members: HTTP 403 successfully raised for unauthorized user.")

    # ──────────────────────────────────────────────────────────────────────────
    # TASK C: GMAIL API INTEGRATION AUDIT
    # ──────────────────────────────────────────────────────────────────────────

    def test_09_gmail_status(self):
        """Gmail status endpoint returns valid config metadata."""
        status = get_gmail_status(
            db=self.db,
            _=self.admin_user,
        )
        self.assertIsNotNone(status)
        self.assertIsInstance(status.is_connected, bool)
        self.assertIsInstance(status.google_client_configured, bool)
        print(f"  ✓ test_09_gmail_status: connected={status.is_connected}, google_client_configured={status.google_client_configured}.")

    def test_10_gmail_logs(self):
        """Gmail logs endpoint returns recent send audit records."""
        logs = get_email_logs(
            limit=10,
            db=self.db,
            _=self.admin_user,
        )
        self.assertIsInstance(logs, list)
        print(f"  ✓ test_10_gmail_logs: retrieved {len(logs)} log records.")

    def test_11_test_email_error_handling(self):
        """Test email endpoint handles disconnected or simulated network failures gracefully."""
        status = get_gmail_status(db=self.db, _=self.admin_user)
        req = TestEmailRequest(to_email="qa_test@lumenforge.studio")
        try:
            res = send_test_email(data=req, db=self.db, _=self.admin_user)
            self.assertIn("message", res)
            print("  ✓ test_11_test_email_error_handling: Live test email successfully sent.")
        except HTTPException as exc:
            self.assertEqual(exc.status_code, 503)
            print("  ✓ test_11_test_email_error_handling: Correctly returned HTTP 503 for invalid/offline token without unhandled crash.")


if __name__ == "__main__":
    unittest.main(verbosity=2)
