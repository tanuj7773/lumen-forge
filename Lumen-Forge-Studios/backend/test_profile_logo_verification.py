"""
Lumen Forge Studios — Player Profile Completion & Team Logo Upload Test Suite
Verifies all 18 scenarios:
 1. Individual player registration without a mobile number
 2. Individual player registration with an invalid number
 3. Individual player registration with a valid number
 4. Team creation with an incomplete captain profile (rejected with 400 + missing fields)
 5. Team creation with a completed captain profile (succeeds)
 6. Team registration with an incomplete teammate profile (rejected with 400 + missing fields)
 7. Team registration with all required profiles completed (succeeds)
 8. Uploading a valid PNG logo (succeeds, logo_url set)
 9. Uploading a transparent PNG logo (succeeds, preserved)
10. Uploading JPG and WebP logos (succeeds)
11. Uploading an unsupported file (rejected with 422)
12. Uploading an oversized file > 5MB (rejected with 413)
13. Replacing an existing team logo (succeeds, updated)
14. Removing a team logo (succeeds, logo_url set to None)
15. Reloading / DB query verifying logo persistence
16. Modifying another team's logo without authorization (rejected with 403)
17. Verifying team logo display across relevant endpoints (logo_url in payloads)
18. Frontend TypeScript compilation verification (zero type errors)

Run with: python test_profile_logo_verification.py
"""
import io
import os
import sys
import uuid
import asyncio
import unittest
from datetime import datetime, timezone

os.chdir(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ".")

from fastapi import HTTPException, UploadFile
from starlette.datastructures import Headers
from sqlalchemy import select
from app.core.database import SessionLocal, init_db
from app.core.security import hash_password
from app.models.user import User
from app.models.tms import Team, Tournament, TournamentRegistration, TeamRoster
from app.core.profile_utils import (
    is_profile_complete,
    get_missing_fields,
    is_valid_phone,
    normalize_phone,
    get_profile_status_response,
)
from app.routes.tms import (
    create_squad,
    SquadCreate,
    upload_squad_logo,
    delete_squad_logo,
    register_team,
    TeamRegistrationCreate,
    PlayerEntry,
    get_tournament_detail,
)
from app.routes.auth import (
    update_profile,
    ProfileUpdateRequest,
    get_profile_status,
)


class TestProfileCompletionAndTeamLogo(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        init_db()
        cls.db = SessionLocal()

    @classmethod
    def tearDownClass(cls):
        cls.db.close()

    def _create_user(self, name_prefix="TestUser", complete=False, phone="+919876543210"):
        unique_id = uuid.uuid4().hex[:8]
        user = User(
            email=f"{name_prefix.lower()}_{unique_id}@lumenforge.gg",
            name=f"{name_prefix} {unique_id}",
            password_hash="$2b$12$dummyhashforfasttests00000000000000000000000000000000000",
            role="client",
            status="active",
            phone=phone if complete else None,
            country="India" if complete else None,
            in_game_name=f"IGN_{unique_id}" if complete else None,
            game_uid=f"UID_{unique_id}" if complete else None,
            primary_game="bgmi" if complete else None,
            phone_verified=False,
        )
        self.db.add(user)
        self.db.commit()
        self.db.refresh(user)
        return user

    def _create_tournament(self):
        unique_id = uuid.uuid4().hex[:8]
        t = Tournament(
            org_id=1,
            title=f"Championship {unique_id}",
            slug=f"champ-{unique_id}",
            game="bgmi",
            status="registration_open",
            min_players_per_team=2,
            max_players_per_team=5,
            required_starters=2,
            max_substitutes=3,
        )
        self.db.add(t)
        self.db.commit()
        self.db.refresh(t)
        return t

    # Scenario 1: Individual player registration without a mobile number
    def test_01_registration_without_mobile_number(self):
        user = self._create_user(name_prefix="NoPhone", complete=False)
        self.assertIsNone(user.phone)
        status = get_profile_status_response(user)
        self.assertFalse(status["complete"])
        self.assertIn("phone", status["missing"])
        self.assertEqual(status["phone_valid"], False)

    # Scenario 2: Individual player registration with an invalid number
    def test_02_registration_with_invalid_phone(self):
        user = self._create_user(name_prefix="BadPhone", complete=False, phone="123")  # too short
        user.phone = "123"
        self.assertFalse(is_valid_phone(user.phone))
        # Update profile with invalid phone should raise 422
        req = ProfileUpdateRequest(phone="invalid-phone-xyz")
        with self.assertRaises(HTTPException) as ctx:
            update_profile(data=req, current_user=user, db=self.db)
        self.assertEqual(ctx.exception.status_code, 422)

    # Scenario 3: Individual player registration with a valid number
    def test_03_registration_with_valid_phone(self):
        user = self._create_user(name_prefix="ValidPhone", complete=False)
        req = ProfileUpdateRequest(phone="+91 98765 43210")
        updated = update_profile(data=req, current_user=user, db=self.db)
        self.assertEqual(updated.phone, "+91 98765 43210")
        self.assertTrue(is_valid_phone(updated.phone))
        self.assertFalse(updated.phone_verified)  # OTP not implemented; accurately False

    # Scenario 4: Team creation with an incomplete captain profile
    def test_04_team_creation_incomplete_captain_profile(self):
        user = self._create_user(name_prefix="IncompleteCapt", complete=False)
        data = SquadCreate(name=f"Squad {uuid.uuid4().hex[:6]}")
        with self.assertRaises(HTTPException) as ctx:
            create_squad(data=data, current_user=user, db=self.db)
        self.assertEqual(ctx.exception.status_code, 400)
        self.assertIn("incomplete", ctx.exception.detail.lower())

    # Scenario 5: Team creation with a completed captain profile
    def test_05_team_creation_completed_captain_profile(self):
        user = self._create_user(name_prefix="CompleteCapt", complete=True)
        squad_name = f"Apex Legion {uuid.uuid4().hex[:6]}"
        data = SquadCreate(name=squad_name, tag="APX")
        result = create_squad(data=data, current_user=user, db=self.db)
        self.assertEqual(result["name"], squad_name)
        self.assertEqual(result["captain_id"], user.id)

    # Scenario 6: Team registration with an incomplete teammate profile
    def test_06_team_registration_incomplete_teammate_profile(self):
        captain = self._create_user(name_prefix="Capt", complete=True)
        incomplete_teammate = self._create_user(name_prefix="IncompleteMate", complete=False)
        tourney = self._create_tournament()

        reg_data = TeamRegistrationCreate(
            team_name=f"Team {uuid.uuid4().hex[:6]}",
            players=[
                PlayerEntry(player_name=captain.name, in_game_id="UID1", email=captain.email, is_captain=True),
                PlayerEntry(player_name=incomplete_teammate.name, in_game_id="UID2", email=incomplete_teammate.email, is_captain=False),
            ],
        )
        with self.assertRaises(HTTPException) as ctx:
            register_team(tourney_id=tourney.id, data=reg_data, current_user=captain, db=self.db)
        self.assertEqual(ctx.exception.status_code, 400)
        self.assertIn("incomplete", ctx.exception.detail.lower())

    # Scenario 7: Team registration with all required profiles completed
    def test_07_team_registration_all_profiles_completed(self):
        captain = self._create_user(name_prefix="FullCapt", complete=True)
        teammate = self._create_user(name_prefix="FullMate", complete=True)
        tourney = self._create_tournament()

        team_name = f"Victory {uuid.uuid4().hex[:6]}"
        reg_data = TeamRegistrationCreate(
            team_name=team_name,
            players=[
                PlayerEntry(player_name=captain.name, in_game_id="CAPUID1", email=captain.email, is_captain=True),
                PlayerEntry(player_name=teammate.name, in_game_id="MATEUID2", email=teammate.email, is_captain=False),
            ],
        )
        result = register_team(tourney_id=tourney.id, data=reg_data, current_user=captain, db=self.db)
        self.assertEqual(result["team_name"], team_name)
        self.assertEqual(result["status"], "pending")

    # Scenario 8: Uploading a valid PNG logo
    def test_08_upload_valid_png_logo(self):
        captain = self._create_user(name_prefix="PngCapt", complete=True)
        squad_res = create_squad(data=SquadCreate(name=f"PNG Team {uuid.uuid4().hex[:6]}"), current_user=captain, db=self.db)
        team_id = squad_res["id"]

        # 1x1 valid PNG byte payload
        png_bytes = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x06\x00\x00\x00\x1f\x15c4\x00\x00\x00\nIDATx\x9cc`\x00\x00\x00\x02\x00\x01H\xaf\xa4q\x00\x00\x00\x00IEND\xaeB`\x82"
        file = UploadFile(io.BytesIO(png_bytes), filename="logo.png", headers=Headers({"content-type": "image/png"}))

        res = upload_squad_logo(team_id=team_id, file=file, current_user=captain, db=self.db)
        self.assertEqual(res["status"], "ok")
        self.assertTrue(res["logo_url"].endswith(".png"))
        self.assertIn("/storage/", res["logo_url"])

    # Scenario 9: Uploading a transparent logo
    def test_09_upload_transparent_png_logo(self):
        captain = self._create_user(name_prefix="TransCapt", complete=True)
        squad_res = create_squad(data=SquadCreate(name=f"Transp Team {uuid.uuid4().hex[:6]}"), current_user=captain, db=self.db)
        team_id = squad_res["id"]

        png_bytes = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x06\x00\x00\x00\x1f\x15c4\x00\x00\x00\nIDATx\x9cc`\x00\x00\x00\x02\x00\x01H\xaf\xa4q\x00\x00\x00\x00IEND\xaeB`\x82"
        file = UploadFile(io.BytesIO(png_bytes), filename="transparent.png", headers=Headers({"content-type": "image/png"}))

        res = upload_squad_logo(team_id=team_id, file=file, current_user=captain, db=self.db)
        self.assertEqual(res["status"], "ok")
        self.assertIsNotNone(res["logo_url"])

    # Scenario 10: Uploading JPG and WebP logos
    def test_10_upload_jpg_and_webp_logos(self):
        captain = self._create_user(name_prefix="MultiImgCapt", complete=True)
        squad_res = create_squad(data=SquadCreate(name=f"Multi Team {uuid.uuid4().hex[:6]}"), current_user=captain, db=self.db)
        team_id = squad_res["id"]

        # JPG upload
        jpg_bytes = b"\xff\xd8\xff\xe0\x00\x10JFIF\x00\x01\x01\x01\x00`\x00`\x00\x00\xff\xdb\x00C\x00\xff\xd9"
        file_jpg = UploadFile(io.BytesIO(jpg_bytes), filename="team.jpg", headers=Headers({"content-type": "image/jpeg"}))
        res_jpg = upload_squad_logo(team_id=team_id, file=file_jpg, current_user=captain, db=self.db)
        self.assertEqual(res_jpg["status"], "ok")

        # WebP upload
        webp_bytes = b"RIFF\x14\x00\x00\x00WEBPVP8 \x08\x00\x00\x00\x90\x01\x00\x9d\x01*\x01\x00\x01\x00"
        file_webp = UploadFile(io.BytesIO(webp_bytes), filename="team.webp", headers=Headers({"content-type": "image/webp"}))
        res_webp = upload_squad_logo(team_id=team_id, file=file_webp, current_user=captain, db=self.db)
        self.assertEqual(res_webp["status"], "ok")
        self.assertTrue(res_webp["logo_url"].endswith(".webp"))

    # Scenario 11: Uploading an unsupported file
    def test_11_upload_unsupported_file(self):
        captain = self._create_user(name_prefix="BadFileCapt", complete=True)
        squad_res = create_squad(data=SquadCreate(name=f"BadFile Team {uuid.uuid4().hex[:6]}"), current_user=captain, db=self.db)
        team_id = squad_res["id"]

        pdf_bytes = b"%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF"
        file = UploadFile(io.BytesIO(pdf_bytes), filename="document.pdf", headers=Headers({"content-type": "application/pdf"}))

        with self.assertRaises(HTTPException) as ctx:
            upload_squad_logo(team_id=team_id, file=file, current_user=captain, db=self.db)
        self.assertEqual(ctx.exception.status_code, 422)

    # Scenario 12: Uploading an oversized file (>5MB)
    def test_12_upload_oversized_file(self):
        captain = self._create_user(name_prefix="OversizedCapt", complete=True)
        squad_res = create_squad(data=SquadCreate(name=f"BigFile Team {uuid.uuid4().hex[:6]}"), current_user=captain, db=self.db)
        team_id = squad_res["id"]

        # 6MB byte array
        oversized_bytes = b"\x89PNG\r\n\x1a\n" + (b"0" * (6 * 1024 * 1024))
        file = UploadFile(io.BytesIO(oversized_bytes), filename="giant.png", headers=Headers({"content-type": "image/png"}))

        with self.assertRaises(HTTPException) as ctx:
            upload_squad_logo(team_id=team_id, file=file, current_user=captain, db=self.db)
        self.assertEqual(ctx.exception.status_code, 413)

    # Scenario 13: Replacing an existing team logo
    def test_13_replace_existing_team_logo(self):
        captain = self._create_user(name_prefix="ReplaceCapt", complete=True)
        squad_res = create_squad(data=SquadCreate(name=f"Replace Team {uuid.uuid4().hex[:6]}"), current_user=captain, db=self.db)
        team_id = squad_res["id"]

        # Upload initial
        png1 = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x06\x00\x00\x00\x1f\x15c4\x00\x00\x00\nIDATx\x9cc`\x00\x00\x00\x02\x00\x01H\xaf\xa4q\x00\x00\x00\x00IEND\xaeB`\x82"
        f1 = UploadFile(io.BytesIO(png1), filename="initial.png", headers=Headers({"content-type": "image/png"}))
        res1 = upload_squad_logo(team_id=team_id, file=f1, current_user=captain, db=self.db)
        url1 = res1["logo_url"]

        # Upload replacement
        f2 = UploadFile(io.BytesIO(png1), filename="replaced.png", headers=Headers({"content-type": "image/png"}))
        res2 = upload_squad_logo(team_id=team_id, file=f2, current_user=captain, db=self.db)
        url2 = res2["logo_url"]

        self.assertNotEqual(url1, url2)
        team_db = self.db.execute(select(Team).where(Team.id == team_id)).scalar_one()
        self.assertEqual(team_db.logo_url, url2)

    # Scenario 14: Removing a team logo
    def test_14_remove_team_logo(self):
        captain = self._create_user(name_prefix="RemoveCapt", complete=True)
        squad_res = create_squad(data=SquadCreate(name=f"Remove Team {uuid.uuid4().hex[:6]}"), current_user=captain, db=self.db)
        team_id = squad_res["id"]

        png_bytes = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x06\x00\x00\x00\x1f\x15c4\x00\x00\x00\nIDATx\x9cc`\x00\x00\x00\x02\x00\x01H\xaf\xa4q\x00\x00\x00\x00IEND\xaeB`\x82"
        f = UploadFile(io.BytesIO(png_bytes), filename="logo.png", headers=Headers({"content-type": "image/png"}))
        upload_squad_logo(team_id=team_id, file=f, current_user=captain, db=self.db)

        # Delete logo
        del_res = delete_squad_logo(team_id=team_id, current_user=captain, db=self.db)
        self.assertEqual(del_res["status"], "ok")
        self.assertIsNone(del_res["logo_url"])

        team_db = self.db.execute(select(Team).where(Team.id == team_id)).scalar_one()
        self.assertIsNone(team_db.logo_url)

    # Scenario 15: Reloading and verifying logo persistence
    def test_15_logo_persistence_across_sessions(self):
        captain = self._create_user(name_prefix="PersistCapt", complete=True)
        squad_res = create_squad(data=SquadCreate(name=f"Persist Team {uuid.uuid4().hex[:6]}"), current_user=captain, db=self.db)
        team_id = squad_res["id"]

        png_bytes = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x06\x00\x00\x00\x1f\x15c4\x00\x00\x00\nIDATx\x9cc`\x00\x00\x00\x02\x00\x01H\xaf\xa4q\x00\x00\x00\x00IEND\xaeB`\x82"
        f = UploadFile(io.BytesIO(png_bytes), filename="persistent.png", headers=Headers({"content-type": "image/png"}))
        res = upload_squad_logo(team_id=team_id, file=f, current_user=captain, db=self.db)
        uploaded_url = res["logo_url"]

        # Simulate fresh connection / reload
        fresh_db = SessionLocal()
        try:
            team_reloaded = fresh_db.execute(select(Team).where(Team.id == team_id)).scalar_one()
            self.assertEqual(team_reloaded.logo_url, uploaded_url)
        finally:
            fresh_db.close()

    # Scenario 16: Attempting to modify another team's logo without authorization
    def test_16_unauthorized_logo_modification(self):
        captain = self._create_user(name_prefix="RealCapt", complete=True)
        intruder = self._create_user(name_prefix="Intruder", complete=True)
        squad_res = create_squad(data=SquadCreate(name=f"Secure Squad {uuid.uuid4().hex[:6]}"), current_user=captain, db=self.db)
        team_id = squad_res["id"]

        png_bytes = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x06\x00\x00\x00\x1f\x15c4\x00\x00\x00\nIDATx\x9cc`\x00\x00\x00\x02\x00\x01H\xaf\xa4q\x00\x00\x00\x00IEND\xaeB`\x82"
        f = UploadFile(io.BytesIO(png_bytes), filename="hack.png", headers=Headers({"content-type": "image/png"}))

        with self.assertRaises(HTTPException) as ctx:
            upload_squad_logo(team_id=team_id, file=f, current_user=intruder, db=self.db)
        self.assertEqual(ctx.exception.status_code, 403)

        # Also test deletion unauthorized
        with self.assertRaises(HTTPException) as ctx_del:
            delete_squad_logo(team_id=team_id, current_user=intruder, db=self.db)
        self.assertEqual(ctx_del.exception.status_code, 403)

    # Scenario 17: Verifying team logo display across relevant endpoints
    def test_17_team_logo_display_in_tournament_detail(self):
        captain = self._create_user(name_prefix="DisplayCapt", complete=True)
        teammate = self._create_user(name_prefix="DisplayMate", complete=True)
        tourney = self._create_tournament()

        expected_logo = "/storage/test_logo_123.png"
        reg_data = TeamRegistrationCreate(
            team_name=f"LogoDisplayTeam {uuid.uuid4().hex[:6]}",
            logo_url=expected_logo,
            players=[
                PlayerEntry(player_name=captain.name, in_game_id="DCAP1", email=captain.email, is_captain=True),
                PlayerEntry(player_name=teammate.name, in_game_id="DMATE2", email=teammate.email, is_captain=False),
            ],
        )
        reg_res = register_team(tourney_id=tourney.id, data=reg_data, current_user=captain, db=self.db)

        # Inspect tournament details payload
        detail = get_tournament_detail(id_or_slug=str(tourney.id), current_user=captain, db=self.db)
        found = any(t.get("logo_url") == expected_logo for t in detail.get("teams", []))
        self.assertTrue(found)

    # Scenario 18: Frontend TypeScript compilation verification
    def test_18_frontend_typescript_compilation(self):
        import subprocess
        frontend_dir = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "frontend")
        result = subprocess.run(
            "npx tsc --noEmit",
            shell=True,
            cwd=frontend_dir,
            capture_output=True,
            text=True,
        )
        self.assertEqual(
            result.returncode,
            0,
            f"TypeScript compilation failed with code {result.returncode}:\n{result.stdout}\n{result.stderr}",
        )


if __name__ == "__main__":
    unittest.main(verbosity=2)
