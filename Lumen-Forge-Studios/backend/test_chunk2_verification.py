"""
Comprehensive Verification Test Suite for Chunk 2:
TASK 1: Complete My Profile & Account Management
TASK 2: Role-Based Dashboards & Workspaces
"""
import sys
import os
from datetime import datetime, timezone
from sqlalchemy import select

# Add backend directory to sys.path
sys.path.insert(0, os.path.abspath(os.path.dirname(__file__)))

from app.core.database import SessionLocal
from app.models.user import User, UserSession
from app.models.tms import (
    Organization,
    OrganizationMembership,
    Team,
    TeamRoster,
    Tournament,
    TournamentRegistration,
)
from app.routes.auth import (
    update_profile,
    ProfileUpdateRequest,
    change_password,
    ChangePasswordRequest,
    request_account_deletion,
    list_active_sessions,
    revoke_all_sessions,
    get_player_history,
)
from app.routes.tms import get_my_roles_and_workspaces as get_my_role_profile
from app.core.security import hash_password, verify_password
from fastapi import HTTPException
from unittest.mock import MagicMock

passed = 0
failed = 0

def test(name: str, condition: bool, msg: str = ""):
    global passed, failed
    if condition:
        print(f"  [PASS] {name}")
        passed += 1
    else:
        print(f"  [FAIL] {name}: {msg}")
        failed += 1

print("=" * 75)
print("CHUNK 2: MANDATORY FINAL VERIFICATION SUITE")
print("=" * 75)

db = SessionLocal()

try:
    # ── 1. Setup Test Users ──
    # Platform Admin / Owner
    admin_user = db.execute(select(User).where(User.role.in_(["super_admin", "admin", "owner"]))).scalars().first()
    if not admin_user:
        admin_user = db.execute(select(User)).scalars().first()
        admin_user.role = "super_admin"
        db.commit()

    # Normal Player User
    test_player = db.execute(select(User).where(User.email == "chunk2_player@lumenforge.com")).scalars().first()
    if not test_player:
        test_player = User(
            email="chunk2_player@lumenforge.com",
            name="Apex Striker",
            password_hash=hash_password("OldPassword123!"),
            role="client",
            status="active",
            phone="+91 99999 88888",
            first_name="Apex",
            last_name="Striker",
            display_name="StrikerOP",
            country="India",
            state="Maharashtra",
            city="Mumbai",
            preferred_language="English",
            in_game_name="STRIKER_99",
            game_uid="5987654321",
            primary_game="bgmi",
            preferred_role="Assaulter",
            email_verified=True,
        )
        db.add(test_player)
        db.commit()
        db.refresh(test_player)
    else:
        test_player.password_hash = hash_password("OldPassword123!")
        test_player.role = "client"
        test_player.account_deletion_requested = False
        db.commit()

    # Staff User
    staff_user = db.execute(select(User).where(User.email == "chunk2_staff@lumenforge.com")).scalars().first()
    if not staff_user:
        staff_user = User(
            email="chunk2_staff@lumenforge.com",
            name="Events Staff Member",
            password_hash=hash_password("StaffPass123!"),
            role="staff",
            status="active"
        )
        db.add(staff_user)
        db.commit()

    # Team Captain User
    captain_user = db.execute(select(User).where(User.email == "chunk2_captain@lumenforge.com")).scalars().first()
    if not captain_user:
        captain_user = User(
            email="chunk2_captain@lumenforge.com",
            name="Captain Phoenix",
            password_hash=hash_password("CaptainPass123!"),
            role="client",
            status="active"
        )
        db.add(captain_user)
        db.commit()
        db.refresh(captain_user)

    # Captain's Team
    captain_team = db.execute(select(Team).where(Team.name == "Phoenix Reborn Squad")).scalar_one_or_none()
    if not captain_team:
        captain_team = Team(
            name="Phoenix Reborn Squad",
            tag="PRS",
            captain_id=captain_user.id,
            game="bgmi"
        )
        db.add(captain_team)
        db.commit()
        db.refresh(captain_team)

    # ──────────────────────────────────────────────────────────────────────────
    # SECTION 1: TASK 1 — MY PROFILE & ACCOUNT MANAGEMENT
    # ──────────────────────────────────────────────────────────────────────────
    print("\n--- [TASK 1] My Profile & Account Management Tests ---")

    # 1.1 Update Profile: Personal details & composite name sync
    update_data = ProfileUpdateRequest(
        first_name="Rohan",
        last_name="Sharma",
        display_name="RohanOP",
        phone="+91 98765 00001",
        country="India",
        state="Karnataka",
        city="Bengaluru",
        preferred_language="Hindi",
        discord_id="rohan#1234",
        in_game_name="SOUL_ROHAN",
        game_uid="5112233445",
        primary_game="bgmi",
        preferred_role="IGL",
        gaming_profile_links="https://tracker.gg/profile/rohan",
        notification_preferences='{"tournament_alerts":true,"match_fixtures":true}',
    )

    updated_u = update_profile(update_data, current_user=test_player, db=db)
    test("1.1 First and last name updated", updated_u.first_name == "Rohan" and updated_u.last_name == "Sharma")
    test("1.2 Composite full name synchronized automatically", updated_u.name == "Rohan Sharma")
    test("1.3 Display name and location persisted", updated_u.display_name == "RohanOP" and updated_u.city == "Bengaluru")
    test("1.4 Preferred language persisted", updated_u.preferred_language == "Hindi")
    test("1.5 In-Game Name and UID persisted", updated_u.in_game_name == "SOUL_ROHAN" and updated_u.game_uid == "5112233445")
    test("1.6 Preferred tactical role persisted", updated_u.preferred_role == "IGL")
    test("1.7 Gaming profile links and notification preferences persisted", (
        updated_u.gaming_profile_links == "https://tracker.gg/profile/rohan" and
        "tournament_alerts" in (updated_u.notification_preferences or "")
    ))

    # 1.8 Security: Privilege Escalation Prevention
    # Verify that attempting to pass role or verification fields is blocked by schema and handler
    role_field_blocked = False
    try:
        ProfileUpdateRequest(first_name="Rohan", role="super_admin")
    except Exception:
        role_field_blocked = True
    test("1.8 User cannot pass role in profile update request (schema rejects it)", role_field_blocked)

    # 1.9 Password Change: Incorrect current password rejected
    wrong_pw_caught = False
    try:
        change_password(
            ChangePasswordRequest(current_password="WrongPassword123", new_password="BrandNewPassword123!"),
            current_user=test_player,
            db=db,
        )
    except HTTPException as e:
        wrong_pw_caught = (e.status_code == 400 and "incorrect" in e.detail.lower())
    test("1.9 Incorrect current password rejected with HTTP 400", wrong_pw_caught)

    # 1.10 Password Change: Short password (<8 chars) rejected
    short_pw_caught = False
    try:
        change_password(
            ChangePasswordRequest(current_password="OldPassword123!", new_password="short"),
            current_user=test_player,
            db=db,
        )
    except HTTPException as e:
        short_pw_caught = (e.status_code == 400 and "8 characters" in e.detail.lower())
    test("1.10 Short password rejected with HTTP 400", short_pw_caught)

    # 1.11 Password Change: Valid password updated and hash verified
    pw_res = change_password(
        ChangePasswordRequest(current_password="OldPassword123!", new_password="BrandNewPassword123!"),
        current_user=test_player,
        db=db,
    )
    db.refresh(test_player)
    test("1.11 Valid password successfully changed and hashed", (
        pw_res["message"] == "Password changed successfully" and
        verify_password("BrandNewPassword123!", test_player.password_hash)
    ))

    # 1.12 Active Sessions & Revocation
    # Insert a dummy session for test_player
    sess = UserSession(
        user_id=test_player.id,
        device_info="Chrome on Windows 11",
        ip_address="192.168.1.100",
        last_active=datetime.now(timezone.utc),
        is_revoked=False,
    )
    db.add(sess)
    db.commit()

    mock_req = MagicMock()
    mock_req.client.host = "192.168.1.100"
    mock_req.headers.get.return_value = "Chrome / Windows"

    sessions_res = list_active_sessions(request=mock_req, current_user=test_player, db=db)
    test("1.12 Active sessions listed accurately", len(sessions_res["sessions"]) > 0)

    # Revoke sessions
    revoke_res = revoke_all_sessions(current_user=test_player, db=db)
    sessions_after_revoke = list_active_sessions(request=mock_req, current_user=test_player, db=db)
    test("1.13 All sessions revoked successfully", len(sessions_after_revoke["sessions"]) == 0)

    # 1.14 Account Deletion Request Flag
    del_res = request_account_deletion(current_user=test_player, db=db)
    db.refresh(test_player)
    test("1.14 Account deletion request sets flag and timestamp", (
        test_player.account_deletion_requested is True and
        test_player.account_deletion_requested_at is not None
    ))

    # 1.15 Real Tournament History (No Fabrications)
    # Ensure a registration exists for captain_team
    test_tourney = db.execute(select(Tournament)).scalars().first()
    if test_tourney:
        existing_reg = db.execute(
            select(TournamentRegistration).where(
                TournamentRegistration.tournament_id == test_tourney.id,
                TournamentRegistration.team_id == captain_team.id
            )
        ).scalar_one_or_none()
        if not existing_reg:
            existing_reg = TournamentRegistration(
                tournament_id=test_tourney.id,
                team_id=captain_team.id,
                slot_number=5,
                status="confirmed"
            )
            db.add(existing_reg)
            db.commit()

    captain_history = get_player_history(current_user=captain_user, db=db)
    test("1.15 Real tournament history retrieved from database", (
        "tournaments" in captain_history and
        captain_history["stats"]["total_tournaments"] >= 1 and
        captain_history["primary_squad"]["name"] == "Phoenix Reborn Squad"
    ))

    # 1.16 Re-query from Fresh Database Session (Persistence Check)
    player_id_val = test_player.id
    staff_user_id_val = staff_user.id
    admin_user_id_val = admin_user.id
    captain_user_id_val = captain_user.id
    db.close()

    fresh_db = SessionLocal()
    fresh_user = fresh_db.execute(select(User).where(User.id == player_id_val)).scalar_one()
    fresh_admin = fresh_db.execute(select(User).where(User.id == admin_user_id_val)).scalar_one()
    fresh_captain = fresh_db.execute(select(User).where(User.id == captain_user_id_val)).scalar_one()
    fresh_staff = fresh_db.execute(select(User).where(User.id == staff_user_id_val)).scalar_one()
    test("1.16 Fresh DB session reload: All profile changes persist in database", (
        fresh_user.first_name == "Rohan" and
        fresh_user.last_name == "Sharma" and
        fresh_user.preferred_role == "IGL" and
        fresh_user.preferred_language == "Hindi" and
        fresh_user.in_game_name == "SOUL_ROHAN" and
        fresh_user.account_deletion_requested is True
    ))

    # ──────────────────────────────────────────────────────────────────────────
    # SECTION 2: TASK 2 — ROLE-BASED DASHBOARDS & WORKSPACES
    # ──────────────────────────────────────────────────────────────────────────
    print("\n--- [TASK 2] Role-Based Dashboards & Workspaces Tests ---")

    # 2.1 Owner / Super Admin Workspace Profile
    admin_profile = get_my_role_profile(current_user=fresh_admin, db=fresh_db)
    admin_types = [w.type for w in admin_profile.workspaces]
    test("2.1 Owner has Owner Control Centre workspace (platform_admin)", "platform_admin" in admin_types)
    test("2.2 Owner has universal access across organizations", any(w.type == "organization" for w in admin_profile.workspaces))

    # 2.2 Normal Player Workspace Profile
    player_profile = get_my_role_profile(current_user=fresh_user, db=fresh_db)
    player_types = [w.type for w in player_profile.workspaces]
    test("2.3 Player has Esports Player Hub workspace", "player" in player_types)
    test("2.4 Normal player CANNOT access Owner Control Centre", "platform_admin" not in player_types)
    test("2.5 Normal player does NOT receive internal staff operations", "event_staff" not in player_types)

    # 2.3 Team Captain Workspace Profile
    cap_profile = get_my_role_profile(current_user=fresh_captain, db=fresh_db)
    cap_types = [w.type for w in cap_profile.workspaces]
    test("2.6 Team Captain receives Captain Headquarters workspace", "captain" in cap_types)

    # 2.4 Event Staff Workspace Profile
    staff_profile = get_my_role_profile(current_user=fresh_staff, db=fresh_db)
    staff_types = [w.type for w in staff_profile.workspaces]
    test("2.7 Staff user receives Event Operations Console workspace", "event_staff" in staff_types)
    test("2.8 Staff user CANNOT access Owner Control Centre", "platform_admin" not in staff_types)

    # 2.5 Multi-Role Account Switching
    # Grant staff_user captaincy of another team to test multi-role workspace generation
    staff_team = fresh_db.execute(select(Team).where(Team.name == "Staff Tacticians")).scalar_one_or_none()
    if not staff_team:
        staff_team = Team(name="Staff Tacticians", tag="STF", captain_id=fresh_staff.id, game="bgmi")
        fresh_db.add(staff_team)
        fresh_db.commit()

    multi_profile = get_my_role_profile(current_user=fresh_staff, db=fresh_db)
    multi_types = [w.type for w in multi_profile.workspaces]
    test("2.9 Multi-role user has both staff and captain workspaces available", (
        "event_staff" in multi_types and "captain" in multi_types
    ))

    fresh_db.close()

except Exception as ex:
    print(f"Exception during verification: {ex}")
    import traceback
    traceback.print_exc()
    failed += 1

print("\n" + "=" * 75)
print(f"VERIFICATION SUMMARY: {passed} PASSED | {failed} FAILED")
print("=" * 75)

if failed > 0:
    sys.exit(1)
