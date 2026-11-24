"""
Lumen Forge Studios — Chunk 9 Verification Test Suite
Tests:
- Task 1: QR Check-In, Rules Configuration, Secure Token Generation, Anti-Replay Protection,
          Staff Scanner Processing, Exceptions/Overrides with Audit Trail,
          Attendance Dashboard & CSV Export, Pre-Match Roster Eligibility.
- Task 2: Match Room & Lobby Credential Management (BGMI, Free Fire, Valorant),
          Credential Isolation (Staff vs Participant vs Outsider), Publishing Workflow,
          Dispute Filing, Reference Code Generation (LF-DSP-YYYY-XXXX), Evidence Upload,
          Threaded Messaging (Internal Staff Notes Isolation), Official Rulings,
          and Independent Appeals Desk.

Run with: python test_chunk9_verification.py
"""
import sys
import os
import unittest
import uuid
from datetime import datetime, timezone, timedelta

os.chdir(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ".")

from fastapi import HTTPException
from app.core.database import SessionLocal, init_db
from app.models.user import User
from app.models.tms import (
    Organization,
    Tournament,
    TournamentRegistration,
    TournamentRosterMember,
    Team,
    Match,
)
from app.models.event_day import (
    TournamentCheckinConfig,
    TeamCheckin,
    PlayerCheckin,
    CheckinToken,
    CheckinException,
    MatchRoom,
    RoomAccessLog,
    Dispute,
    DisputeEvidence,
    DisputeMessage,
    DisputeDecision,
    DisputeAppeal,
)
from app.routes.event_day import (
    get_checkin_config,
    update_checkin_config,
    generate_checkin_token,
    process_checkin_scan,
    staff_checkin_override,
    get_tournament_attendance,
    export_attendance_csv,
    check_team_eligibility,
    list_tournament_match_rooms,
    get_match_room,
    create_or_update_match_room,
    publish_match_room,
    submit_dispute,
    list_tournament_disputes,
    get_dispute_details,
    add_dispute_evidence,
    add_dispute_message,
    update_dispute_status,
    record_dispute_decision,
    file_dispute_appeal,
    rule_on_appeal,
    CheckinConfigUpdate,
    CheckinScanRequest,
    CheckinOverrideRequest,
    MatchRoomCreateUpdate,
    DisputeCreate,
    DisputeEvidenceAdd,
    DisputeMessageAdd,
    DisputeDecisionCreate,
    DisputeAppealCreate,
    DisputeAppealRuling,
)
from app.core.security import hash_password


class DummyClient:
    host = "127.0.0.1"


class DummyRequest:
    client = DummyClient()
    headers = {"user-agent": "LumenForge-TestClient/1.0"}


dummy_request = DummyRequest()


class Chunk9VerificationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        init_db()
        cls.db = SessionLocal()
        cls.uid = uuid.uuid4().hex[:6]
        cls.dispute_id = None
        cls.active_token_a = None

        # 1. Users
        cls.admin_user = User(
            email=f"admin_{cls.uid}@lumenforge.gg",
            name=f"Admin {cls.uid}",
            password_hash=hash_password("Pass123!"),
            role="super_admin",
            status="active",
        )
        cls.captain_a = User(
            email=f"cap_a_{cls.uid}@alpha.gg",
            name=f"Captain Alpha {cls.uid}",
            password_hash=hash_password("Pass123!"),
            role="user",
            status="active",
        )
        cls.captain_b = User(
            email=f"cap_b_{cls.uid}@beta.gg",
            name=f"Captain Beta {cls.uid}",
            password_hash=hash_password("Pass123!"),
            role="user",
            status="active",
        )
        cls.outsider = User(
            email=f"out_{cls.uid}@random.gg",
            name=f"Outsider {cls.uid}",
            password_hash=hash_password("Pass123!"),
            role="user",
            status="active",
        )
        cls.db.add_all([cls.admin_user, cls.captain_a, cls.captain_b, cls.outsider])
        cls.db.commit()

        # 2. Organization & Tournament
        cls.org = Organization(
            name=f"Lumen Pro Org {cls.uid}",
            slug=f"lumen-pro-{cls.uid}",
            owner_id=cls.admin_user.id,
        )
        cls.db.add(cls.org)
        cls.db.commit()

        cls.tourney = Tournament(
            org_id=cls.org.id,
            title=f"Lumen Invitational Championship #{cls.uid}",
            slug=f"lumen-invitational-{cls.uid}",
            game="BGMI",
            format="battle_royale",
            status="registration_closed",
            required_starters=4,
            min_players_per_team=4,
            max_players_per_team=6,
            max_teams=16,
        )
        cls.db.add(cls.tourney)
        cls.db.commit()

        # 3. Teams & Registrations
        cls.team_a = Team(name=f"Alpha Esports {cls.uid}", tag="ALPHA", captain_id=cls.captain_a.id)
        cls.team_b = Team(name=f"Beta Gladiators {cls.uid}", tag="BETA", captain_id=cls.captain_b.id)
        cls.db.add_all([cls.team_a, cls.team_b])
        cls.db.commit()

        cls.reg_a = TournamentRegistration(
            tournament_id=cls.tourney.id,
            team_id=cls.team_a.id,
            status="approved",
            slot_number=1,
        )
        cls.reg_b = TournamentRegistration(
            tournament_id=cls.tourney.id,
            team_id=cls.team_b.id,
            status="approved",
            slot_number=2,
        )
        cls.db.add_all([cls.reg_a, cls.reg_b])
        cls.db.commit()

        # 4. Rosters (4 starters each)
        for i in range(1, 5):
            m = TournamentRosterMember(
                registration_id=cls.reg_a.id,
                team_id=cls.team_a.id,
                user_id=cls.captain_a.id if i == 1 else None,
                player_name=f"AlphaPlayer_{i}",
                in_game_id=f"51000{i}",
                role_in_tournament="starter",
                is_captain=(i == 1),
            )
            cls.db.add(m)

        for i in range(1, 5):
            m = TournamentRosterMember(
                registration_id=cls.reg_b.id,
                team_id=cls.team_b.id,
                user_id=cls.captain_b.id if i == 1 else None,
                player_name=f"BetaPlayer_{i}",
                in_game_id=f"62000{i}",
                role_in_tournament="starter",
                is_captain=(i == 1),
            )
            cls.db.add(m)
        cls.db.commit()

        # 5. Match
        cls.match_1 = Match(
            tournament_id=cls.tourney.id,
            team_a_id=cls.team_a.id,
            team_b_id=cls.team_b.id,
            match_number=101,
            status="scheduled",
        )
        cls.db.add(cls.match_1)
        cls.db.commit()

    @classmethod
    def tearDownClass(cls):
        cls.db.close()

    # ========================================================================
    # TASK 1: CHECK-IN & ATTENDANCE VERIFICATION
    # ========================================================================

    def test_01_checkin_config_derivation_and_update(self):
        """1.1 Check-in config derivations and staff updates"""
        cfg = get_checkin_config(self.tourney.id, self.db, self.admin_user)
        self.assertEqual(cfg["tournament_id"], self.tourney.id)
        self.assertTrue(cfg["is_enabled"])
        self.assertEqual(cfg["min_starters_required"], 4)

        # Update rules
        payload = CheckinConfigUpdate(
            checkin_type="team",
            min_starters_required=4,
            grace_period_minutes=25,
            late_policy="allow_with_flag",
            venue_name="Lumen Arena Stage 1",
            online_instructions="Enter discord check-in channel before lobby lock.",
        )
        res = update_checkin_config(self.tourney.id, payload, self.db, self.admin_user)
        self.assertIn("config_id", res)

        cfg_after = get_checkin_config(self.tourney.id, self.db, self.admin_user)
        self.assertEqual(cfg_after["grace_period_minutes"], 25)
        self.assertEqual(cfg_after["venue_name"], "Lumen Arena Stage 1")

    def test_02_qr_token_generation_and_revocation(self):
        """1.2 Captain generates secure QR check-in token with revocation of prior token"""
        res1 = generate_checkin_token(
            self.tourney.id,
            registration_id=self.reg_a.id,
            token_type="team",
            db=self.db,
            current_user=self.captain_a,
        )
        self.assertIn("token", res1)
        self.assertEqual(len(res1["token"]), 32)
        self.assertEqual(res1["team_id"], self.team_a.id)
        first_token = res1["token"]

        # Re-generating token revokes the first one
        res2 = generate_checkin_token(
            self.tourney.id,
            registration_id=self.reg_a.id,
            token_type="team",
            db=self.db,
            current_user=self.captain_a,
        )
        second_token = res2["token"]
        self.assertNotEqual(first_token, second_token)

        # Old token record is marked revoked in DB
        old_tok = self.db.query(CheckinToken).filter(CheckinToken.token == first_token).first()
        self.assertTrue(old_tok.is_revoked)

        # Save active token for scan test
        self.__class__.active_token_a = second_token

    def test_03_staff_qr_scanning_and_attendance_marking(self):
        """1.3 Staff scans active token, marks team checked_in, and counts starters"""
        scan_req = CheckinScanRequest(
            token=self.active_token_a,
            scanner_notes="Verified at Referee Station 2",
        )
        result = process_checkin_scan(scan_req, dummy_request, self.db, self.admin_user)
        self.assertTrue(result["success"])
        self.assertIn(result["status"], ("checked_in", "late"))
        self.assertEqual(result["team_id"], self.team_a.id)
        self.assertEqual(result["starters_present"], 4)

        # Verify team check-in record in DB
        chk = self.db.query(TeamCheckin).filter(TeamCheckin.registration_id == self.reg_a.id).first()
        self.assertIsNotNone(chk)
        self.assertEqual(chk.status, result["status"])
        self.assertEqual(chk.checkin_method, "qr_scan")
        self.assertEqual(chk.starters_present_count, 4)

    def test_04_anti_replay_and_tamper_protection(self):
        """1.4 Second scan with same token rejected as duplicate replay"""
        scan_req = CheckinScanRequest(token=self.active_token_a)
        with self.assertRaises(HTTPException) as ctx:
            process_checkin_scan(scan_req, dummy_request, self.db, self.admin_user)
        self.assertEqual(ctx.exception.status_code, 400)
        self.assertIn("Replay detected", ctx.exception.detail)

        # Bogus token returns 404
        with self.assertRaises(HTTPException) as ctx2:
            process_checkin_scan(CheckinScanRequest(token="fake_token_hex_1234"), dummy_request, self.db, self.admin_user)
        self.assertEqual(ctx2.exception.status_code, 404)

    def test_05_staff_manual_override_with_audit_trail(self):
        """1.5 Manual staff exception override generates immutable CheckinException"""
        override_req = CheckinOverrideRequest(
            registration_id=self.reg_b.id,
            new_status="late",
            exception_type="physical_presence",
            reason="Flight delay confirmed by team management.",
        )
        res = staff_checkin_override(self.tourney.id, override_req, self.db, self.admin_user)
        self.assertEqual(res["new_status"], "late")

        exc = self.db.query(CheckinException).filter(CheckinException.registration_id == self.reg_b.id).first()
        self.assertIsNotNone(exc)
        self.assertEqual(exc.new_status, "late")
        self.assertIn("Flight delay", exc.reason)
        self.assertEqual(exc.approved_by_user_id, self.admin_user.id)

    def test_06_attendance_dashboard_and_csv_export(self):
        """1.6 Attendance dashboard calculation and CSV download report"""
        att = get_tournament_attendance(self.tourney.id, self.db, self.admin_user)
        self.assertEqual(att["tournament_id"], self.tourney.id)
        self.assertGreaterEqual(att["attendance_rate_percent"], 50.0)
        self.assertEqual(len(att["teams"]), 2)

        # CSV Export
        csv_response = export_attendance_csv(self.tourney.id, self.db, self.admin_user)
        csv_body = csv_response.body.decode("utf-8")
        self.assertIn("Registration ID", csv_body)
        self.assertIn(self.team_a.name, csv_body)
        self.assertIn(self.team_b.name, csv_body)

    def test_07_pre_match_eligibility_validation(self):
        """1.7 Pre-match roster and check-in eligibility verification"""
        elig_a = check_team_eligibility(self.tourney.id, self.team_a.id, self.db, self.admin_user)
        self.assertTrue(elig_a["eligible"])
        self.assertEqual(elig_a["starters_present"], 4)

        # Unregistered team is ineligible
        elig_fake = check_team_eligibility(self.tourney.id, 88888, self.db, self.admin_user)
        self.assertFalse(elig_fake["eligible"])

    # ========================================================================
    # TASK 2 (PART A): MATCH ROOMS & LOBBY MANAGEMENT
    # ========================================================================

    def test_08_match_room_creation_and_credential_isolation(self):
        """2.1 Configure match room and enforce draft credential isolation"""
        payload = MatchRoomCreateUpdate(
            game="bgmi",
            room_number="992011",
            room_password="alpha_pass_2026",
            map_name="Erangel",
            series_format="BO1",
            status="draft",
            instructions="All slots assigned by tournament bracket seed.",
        )
        res = create_or_update_match_room(self.match_1.id, payload, self.db, self.admin_user)
        self.assertEqual(res["status"], "draft")

        # Staff can view credentials in draft
        staff_view = get_match_room(self.match_1.id, dummy_request, self.db, self.admin_user)
        self.assertTrue(staff_view["credentials_revealed"])
        self.assertEqual(staff_view["room_number"], "992011")

        # Outsider is denied with 403
        with self.assertRaises(HTTPException) as ctx:
            get_match_room(self.match_1.id, dummy_request, self.db, self.outsider)
        self.assertEqual(ctx.exception.status_code, 403)

        # Match Participant sees draft room with credentials HIDDEN
        cap_view = get_match_room(self.match_1.id, dummy_request, self.db, self.captain_a)
        self.assertFalse(cap_view["credentials_revealed"])
        self.assertIsNone(cap_view["room_number"])

    def test_09_match_room_publishing_and_participant_access_log(self):
        """2.2 Publishing credentials reveals them to participants and records access log"""
        res_pub = publish_match_room(self.match_1.id, self.db, self.admin_user)
        self.assertEqual(res_pub["status"], "published")

        # Participant now receives revealed credentials
        cap_view = get_match_room(self.match_1.id, dummy_request, self.db, self.captain_a)
        self.assertTrue(cap_view["credentials_revealed"])
        self.assertEqual(cap_view["room_number"], "992011")
        self.assertEqual(cap_view["room_password"], "alpha_pass_2026")

        # RoomAccessLog verifies access was recorded
        log = self.db.query(RoomAccessLog).filter(
            RoomAccessLog.match_id == self.match_1.id,
            RoomAccessLog.user_id == self.captain_a.id,
        ).first()
        self.assertIsNotNone(log)
        self.assertEqual(log.team_id, self.team_a.id)

    # ========================================================================
    # TASK 2 (PART B): DISPUTES & APPEALS MANAGEMENT
    # ========================================================================

    def test_10_dispute_submission_and_reference_generation(self):
        """3.1 Captain submits competitive dispute and receives LF-DSP reference"""
        disp_payload = DisputeCreate(
            match_id=self.match_1.id,
            team_id=self.team_a.id,
            category="result_disagreement",
            title="Match 1 Kill Points Discrepancy",
            description="Our squad scored 8 kills confirmed on stream; official score shows 6 kills.",
            involved_team_id=self.team_b.id,
            priority="high",
        )
        res = submit_dispute(self.tourney.id, disp_payload, self.db, self.captain_a)
        self.assertIn("dispute_ref", res)
        self.assertTrue(res["dispute_ref"].startswith("LF-DSP-"))
        self.assertEqual(res["status"], "submitted")

        self.__class__.dispute_id = res["dispute_id"]

    def test_11_dispute_evidence_and_message_privacy_isolation(self):
        """3.2 Evidence upload and message privacy (internal notes hidden from participants)"""
        # Upload evidence
        ev_payload = DisputeEvidenceAdd(
            file_url="https://storage.lumenforge.gg/disputes/score_proof_101.png",
            file_name="score_proof_101.png",
            mime_type="image/png",
            evidence_type="score_proof",
            description="Broadcast feed kill confirmation screenshot",
        )
        res_ev = add_dispute_evidence(self.dispute_id, ev_payload, self.db, self.captain_a)
        self.assertIn("evidence_id", res_ev)

        # Participant posts public update
        add_dispute_message(
            self.dispute_id,
            DisputeMessageAdd(message="Timestamp 1:12:45 on official stream."),
            self.db,
            self.captain_a,
        )

        # Staff posts private internal referee note
        add_dispute_message(
            self.dispute_id,
            DisputeMessageAdd(message="Stream timestamp checked: kill count was indeed 8.", is_internal=True),
            self.db,
            self.admin_user,
        )

        # Staff can inspect internal notes
        staff_d = get_dispute_details(self.dispute_id, self.db, self.admin_user)
        internal_count = len([m for m in staff_d["messages"] if m["is_internal"]])
        self.assertGreaterEqual(internal_count, 1)

        # Participant CANNOT see internal notes
        cap_d = get_dispute_details(self.dispute_id, self.db, self.captain_a)
        cap_internal = [m for m in cap_d["messages"] if m["is_internal"]]
        self.assertEqual(len(cap_internal), 0)

    def test_12_official_ruling_and_decision_recording(self):
        """3.3 Official ruling recorded with score correction and appeal deadline"""
        ruling = DisputeDecisionCreate(
            decision_type="result_correction",
            applicable_rule="Rule 5.2 Broadcast Evidence & Scoring Audit",
            reasoning="Referee VOD review substantiated 8 kills. Two additional points awarded.",
            score_correction_applied=True,
            correction_details="+2 Kill Points to Team Alpha",
            is_appealable=True,
        )
        res = record_dispute_decision(self.dispute_id, ruling, self.db, self.admin_user)
        self.assertEqual(res["decision_type"], "result_correction")
        self.assertEqual(res["dispute_status"], "resolved")

        # Verify dispute is resolved
        disp = self.db.query(Dispute).filter(Dispute.id == self.dispute_id).first()
        self.assertEqual(disp.status, "resolved")

    def test_13_independent_appeal_filing_and_final_ruling(self):
        """3.4 Appellant files appeal; Senior official issues final appeal determination"""
        app_payload = DisputeAppealCreate(
            appeal_reason="Requesting confirmation of recalculated stage standings."
        )
        res_app = file_dispute_appeal(self.dispute_id, app_payload, self.db, self.captain_a)
        self.assertEqual(res_app["status"], "submitted")

        # Senior official rules on appeal
        appeal_ruling = DisputeAppealRuling(
            status="upheld",
            appeal_ruling="Result correction confirmed and standings recalculation verified.",
        )
        res_rule = rule_on_appeal(self.dispute_id, appeal_ruling, self.db, self.admin_user)
        self.assertEqual(res_rule["status"], "upheld")

        # Dispute is finalized and closed
        final_d = get_dispute_details(self.dispute_id, self.db, self.admin_user)
        self.assertEqual(final_d["status"], "closed")
        self.assertEqual(final_d["appeal"]["status"], "upheld")


def main():
    suite = unittest.TestLoader().loadTestsFromTestCase(Chunk9VerificationTests)
    runner = unittest.TextTestRunner(verbosity=2)
    result = runner.run(suite)
    if not result.wasSuccessful():
        sys.exit(1)


if __name__ == "__main__":
    main()
