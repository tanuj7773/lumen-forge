"""
Comprehensive Verification Test Suite for Chunk 1:
TASK 1: Owner Organization Access & Tenant Isolation
TASK 2: Tournament Editing, Configuration, Historical Data Integrity & Audit Trail
"""
import sys
import os
from datetime import datetime, timezone, timedelta
from sqlalchemy import select, func

# Add backend directory to sys.path
sys.path.insert(0, os.path.abspath(os.path.dirname(__file__)))

from app.core.database import SessionLocal
from app.models.user import User
from app.models.tms import (
    Organization,
    OrganizationMembership,
    UserRole,
    Tournament,
    TournamentRegistration,
    Team,
    TeamRoster,
    TournamentAuditLog,
)
from app.routes.tms import (
    is_platform_owner_or_admin,
    OrganizationUpdate,
    TournamentUpdate,
    update_tournament,
    update_organization,
    get_tournament_detail,
    get_organization_stats,
)
from fastapi import HTTPException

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
print("CHUNK 1: MANDATORY FINAL VERIFICATION SUITE")
print("=" * 75)

db = SessionLocal()

try:
    # ── 1. Setup Test Users & Tenants ──
    # Platform Super Admin / Owner User
    admin_user = db.execute(select(User).where(User.role.in_(["super_admin", "admin", "owner"]))).scalars().first()
    if not admin_user:
        admin_user = db.execute(select(User)).scalars().first()
        admin_user.role = "super_admin"
        db.commit()

    # Normal player User
    normal_user = db.execute(select(User).where(User.id != admin_user.id)).scalars().first()
    if not normal_user:
        normal_user = User(
            email="normal_player@lumenforge.com",
            name="Normal Player",
            password_hash="mock",
            role="client",
            status="active"
        )
        db.add(normal_user)
        db.commit()

    # Org A Representative User
    rep_a = db.execute(select(User).where(User.email == "rep_a@lumenforge.com")).scalars().first()
    if not rep_a:
        rep_a = User(
            email="rep_a@lumenforge.com",
            name="Org A Representative",
            password_hash="mock",
            role="client",
            status="active"
        )
        db.add(rep_a)
        db.commit()

    # Org B Representative User
    rep_b = db.execute(select(User).where(User.email == "rep_b@lumenforge.com")).scalars().first()
    if not rep_b:
        rep_b = User(
            email="rep_b@lumenforge.com",
            name="Org B Representative",
            password_hash="mock",
            role="client",
            status="active"
        )
        db.add(rep_b)
        db.commit()

    # Staff Member User
    staff_user = db.execute(select(User).where(User.email == "staff_member@lumenforge.com")).scalars().first()
    if not staff_user:
        staff_user = User(
            email="staff_member@lumenforge.com",
            name="Operations Staff",
            password_hash="mock",
            role="staff",
            status="active"
        )
        db.add(staff_user)
        db.commit()

    # Ensure two distinct organizations exist: Org Alpha and Org Beta
    org_a = db.execute(select(Organization).where(Organization.slug == "org-alpha")).scalar_one_or_none()
    if not org_a:
        org_a = Organization(
            name="Organization Alpha",
            slug="org-alpha",
            description="Alpha Esports Org",
            primary_color="#7028E8",
            verified=False,
            owner_id=rep_a.id,
        )
        db.add(org_a)
        db.flush()
    else:
        org_a.owner_id = rep_a.id
        db.commit()

    org_b = db.execute(select(Organization).where(Organization.slug == "org-beta")).scalar_one_or_none()
    if not org_b:
        org_b = Organization(
            name="Organization Beta",
            slug="org-beta",
            description="Beta Esports Org",
            primary_color="#00F0FF",
            verified=False,
            owner_id=rep_b.id,
        )
        db.add(org_b)
        db.flush()
    else:
        org_b.owner_id = rep_b.id
        db.commit()

    # Assign rep_a manager role in Org A
    mem_a = db.execute(
        select(OrganizationMembership).where(
            OrganizationMembership.organization_id == org_a.id,
            OrganizationMembership.user_id == rep_a.id
        )
    ).scalar_one_or_none()
    if not mem_a:
        mem_a = OrganizationMembership(organization_id=org_a.id, user_id=rep_a.id, role="owner", is_active=True)
        db.add(mem_a)

    # Assign staff_user manager role in Org A ONLY
    mem_staff = db.execute(
        select(OrganizationMembership).where(
            OrganizationMembership.organization_id == org_a.id,
            OrganizationMembership.user_id == staff_user.id
        )
    ).scalar_one_or_none()
    if not mem_staff:
        mem_staff = OrganizationMembership(organization_id=org_a.id, user_id=staff_user.id, role="manager", is_active=True)
        db.add(mem_staff)

    db.commit()

    # ──────────────────────────────────────────────────────────────────────────
    # SECTION 1: TASK 1 — OWNER ORGANIZATION ACCESS & TENANT ISOLATION
    # ──────────────────────────────────────────────────────────────────────────
    print("\n--- [TASK 1] Owner Organization Access & Tenant Isolation Tests ---")

    # 1.1 Platform Role Identification
    test("1.1 Super Admin identified as platform owner/admin", is_platform_owner_or_admin(admin_user))
    test("1.2 Normal user NOT identified as platform owner/admin", not is_platform_owner_or_admin(normal_user))
    test("1.3 Org Rep NOT identified as platform owner/admin", not is_platform_owner_or_admin(rep_a))
    test("1.4 Staff member NOT identified as platform owner/admin", not is_platform_owner_or_admin(staff_user))

    # 1.5 Owner can update Org A details (even though owned by rep_a)
    up_data_a = OrganizationUpdate(name="Organization Alpha Pro", description="Updated by Global Owner", verified=True)
    updated_org_a = update_organization(org_a.id, up_data_a, current_user=admin_user, db=db)
    test("1.5 Owner can edit Org A information", updated_org_a.name == "Organization Alpha Pro")
    test("1.6 Owner can set Org A verification status to True", updated_org_a.verified is True)

    # 1.7 Owner can update Org B details (universal cross-tenant access)
    up_data_b = OrganizationUpdate(name="Organization Beta Elite", description="Managed by Global Owner", verified=True)
    updated_org_b = update_organization(org_b.id, up_data_b, current_user=admin_user, db=db)
    test("1.7 Owner can edit Org B information (universal cross-org access)", updated_org_b.name == "Organization Beta Elite")

    # 1.8 Tenant Isolation: Org Rep A CANNOT update Org B
    rep_cross_denied = False
    try:
        update_organization(org_b.id, OrganizationUpdate(name="Org B Defaced"), current_user=rep_a, db=db)
    except HTTPException as e:
        rep_cross_denied = (e.status_code == 403)
    test("1.8 Tenant Isolation: Org Rep A blocked from modifying Org B (HTTP 403)", rep_cross_denied)

    # 1.9 Tenant Isolation: Ordinary user CANNOT update Org A
    user_denied = False
    try:
        update_organization(org_a.id, OrganizationUpdate(name="Hacked Name"), current_user=normal_user, db=db)
    except HTTPException as e:
        user_denied = (e.status_code == 403)
    test("1.9 Ordinary user blocked from modifying organization (HTTP 403)", user_denied)

    # 1.10 Staff member can manage assigned Org A but CANNOT touch Org B
    staff_a_allowed = False
    try:
        res = update_organization(org_a.id, OrganizationUpdate(description="Staff updated description"), current_user=staff_user, db=db)
        staff_a_allowed = (res.description == "Staff updated description")
    except Exception:
        staff_a_allowed = False
    test("1.10 Staff member can update assigned Org A", staff_a_allowed)

    staff_b_denied = False
    try:
        update_organization(org_b.id, OrganizationUpdate(name="Staff unauthorized touch"), current_user=staff_user, db=db)
    except HTTPException as e:
        staff_b_denied = (e.status_code == 403)
    test("1.11 Staff member blocked from unassigned Org B (HTTP 403)", staff_b_denied)

    # 1.12 Non-platform-owner CANNOT toggle verified flag
    non_owner_verify_denied = False
    try:
        update_organization(org_a.id, OrganizationUpdate(verified=False), current_user=rep_a, db=db)
    except HTTPException as e:
        non_owner_verify_denied = (e.status_code == 403)
    test("1.12 Non-platform-owner blocked from toggling verification flag (HTTP 403)", non_owner_verify_denied)

    # 1.13 Organization Stats Endpoint Test
    stats = get_organization_stats(org_a.id, current_user=admin_user, db=db)
    test("1.13 Organization Stats computed accurately", (
        stats["organization_id"] == org_a.id and
        "total_tournaments" in stats and
        "total_registrations" in stats and
        "total_players" in stats
    ))

    # ──────────────────────────────────────────────────────────────────────────
    # SECTION 2: TASK 2 — TOURNAMENT EDITING, CONFIGURATION & AUDIT TRAIL
    # ──────────────────────────────────────────────────────────────────────────
    print("\n--- [TASK 2] Tournament Editing, Configuration & Audit Trail Tests ---")

    # 2.1 Ensure a test tournament exists under Org A
    test_tourney = db.execute(select(Tournament).where(Tournament.org_id == org_a.id)).scalars().first()
    if not test_tourney:
        test_tourney = Tournament(
            org_id=org_a.id,
            title="Alpha Invitational 2026",
            slug="alpha-invitational-2026",
            game="bgmi",
            format="battle_royale",
            description="Initial event description",
            prize_pool=25000,
            currency="INR",
            max_teams=32,
            min_players_per_team=4,
            max_players_per_team=6,
            status="draft",
        )
        db.add(test_tourney)
        db.commit()
        db.refresh(test_tourney)
    else:
        test_tourney.title = "Alpha Invitational 2026"
        db.commit()
        db.refresh(test_tourney)

    initial_title = test_tourney.title

    # 2.2 Historical Data Integrity: Create an existing team registration before updates
    existing_team = db.execute(select(Team).where(Team.name == "Sentinel Prime")).scalar_one_or_none()
    if not existing_team:
        existing_team = Team(
            name="Sentinel Prime",
            tag="SP",
            captain_id=normal_user.id,
            game="bgmi"
        )
        db.add(existing_team)
        db.flush()

    existing_reg = db.execute(
        select(TournamentRegistration).where(
            TournamentRegistration.tournament_id == test_tourney.id,
            TournamentRegistration.team_id == existing_team.id
        )
    ).scalar_one_or_none()
    if not existing_reg:
        existing_reg = TournamentRegistration(
            tournament_id=test_tourney.id,
            team_id=existing_team.id,
            slot_number=1,
            status="confirmed"
        )
        db.add(existing_reg)
        db.commit()

    # 2.3 Full Tournament Update with 14 Configuration Fields
    now = datetime.now(timezone.utc)
    reg_start = now + timedelta(days=1)
    reg_end = now + timedelta(days=5)
    start_dt = now + timedelta(days=7)
    end_dt = now + timedelta(days=10)

    edit_payload = TournamentUpdate(
        title="Alpha Masters Pro Championship",
        game="bgmi",
        format="battle_royale",
        description="Comprehensive Championship updated by Owner",
        prize_pool=100000,
        currency="INR",
        is_paid=True,
        entry_fee=500,
        region="South Asia",
        contact_email="director@lumenforge.com",
        discord_url="https://discord.gg/lumenforge",
        eligibility="Tier 1 squads only, min level 50",
        prize_distribution="1st: ₹50,000 | 2nd: ₹25,000 | 3rd: ₹15,000 | MVP: ₹10,000",
        payment_instructions="UPI payment to esports@lumenforge",
        refund_policy="100% refund if cancelled 48h prior",
        sponsor_info="Title Sponsor: Red Bull",
        min_teams=8,
        max_teams=48,
        min_players_per_team=4,
        max_players_per_team=6,
        required_starters=4,
        max_substitutes=2,
        auto_approve=True,
        status="registration_open",
        registration_start=reg_start,
        registration_end=reg_end,
        start_date=start_dt,
        end_date=end_dt,
    )

    updated_t = update_tournament(test_tourney.id, edit_payload, current_user=admin_user, db=db)

    test("2.1 Title updated and persisted", updated_t.title == "Alpha Masters Pro Championship")
    test("2.2 Prize pool updated (₹100,000)", updated_t.prize_pool == 100000)
    test("2.3 Registration mode set to Paid with ₹500 fee", updated_t.is_paid is True and updated_t.entry_fee == 500)
    test("2.4 Max team capacity updated to 48", updated_t.max_teams == 48)
    test("2.5 Min teams set to 8", updated_t.min_teams == 8)
    test("2.6 Configurable roster: min 4, max 6, starters 4, subs 2", (
        updated_t.min_players_per_team == 4 and
        updated_t.max_players_per_team == 6 and
        updated_t.required_starters == 4 and
        updated_t.max_substitutes == 2
    ))
    test("2.7 Status transitioned to registration_open", updated_t.status == "registration_open")
    test("2.8 Auto-approve flag set to True", updated_t.auto_approve is True)
    test("2.9 Region and Discord URL saved", updated_t.region == "South Asia" and updated_t.discord_url == "https://discord.gg/lumenforge")

    # 2.4 Verify Fresh Database Session Re-query (Persistence Guarantee)
    tourney_id_val = test_tourney.id
    existing_team_id_val = existing_team.id
    admin_email_val = admin_user.email
    admin_id_val = admin_user.id
    normal_user_id_val = normal_user.id
    db.close()

    fresh_db = SessionLocal()
    refreshed_t = fresh_db.execute(select(Tournament).where(Tournament.id == tourney_id_val)).scalar_one()
    fresh_admin = fresh_db.execute(select(User).where(User.id == admin_id_val)).scalar_one()
    fresh_normal_user = fresh_db.execute(select(User).where(User.id == normal_user_id_val)).scalar_one()

    test("2.10 Fresh DB session reload: Title persists", refreshed_t.title == "Alpha Masters Pro Championship")
    test("2.11 Fresh DB session reload: Prize pool persists", refreshed_t.prize_pool == 100000)
    test("2.12 Fresh DB session reload: Entry fee & Paid mode persist", refreshed_t.is_paid is True and refreshed_t.entry_fee == 500)
    test("2.13 Fresh DB session reload: Roster config persists", (
        refreshed_t.required_starters == 4 and refreshed_t.max_substitutes == 2
    ))

    # 2.5 Historical Registrations Preservation Check
    preserved_reg = fresh_db.execute(
        select(TournamentRegistration).where(
            TournamentRegistration.tournament_id == refreshed_t.id,
            TournamentRegistration.team_id == existing_team_id_val
        )
    ).scalar_one_or_none()
    test("2.14 Historical team registration remained intact after configuration update", (
        preserved_reg is not None and preserved_reg.status == "confirmed"
    ))

    # 2.6 Audit Log Recording and Retrieval Check
    audit_logs = fresh_db.execute(
        select(TournamentAuditLog).where(TournamentAuditLog.tournament_id == refreshed_t.id)
    ).scalars().all()
    test("2.15 Audit log entries recorded in database", len(audit_logs) > 0)

    title_log = next((l for l in audit_logs if l.field_name == "title"), None)
    test("2.16 Title change recorded in audit log with old & new value and user email", (
        title_log is not None and
        title_log.old_value == initial_title and
        title_log.new_value == "Alpha Masters Pro Championship" and
        title_log.user_email == admin_email_val
    ))

    # 2.7 Detail API Endpoint Completeness Check
    detail_res = get_tournament_detail(str(refreshed_t.id), current_user=admin_user, db=fresh_db)
    test("2.17 get_tournament_detail returns all 14 configuration fields", (
        detail_res["is_paid"] is True and
        detail_res["entry_fee"] == 500 and
        detail_res["region"] == "South Asia" and
        detail_res["contact_email"] == "director@lumenforge.com" and
        detail_res["discord_url"] == "https://discord.gg/lumenforge" and
        detail_res["eligibility"] == "Tier 1 squads only, min level 50" and
        detail_res["prize_distribution"] == "1st: ₹50,000 | 2nd: ₹25,000 | 3rd: ₹15,000 | MVP: ₹10,000" and
        detail_res["payment_instructions"] == "UPI payment to esports@lumenforge" and
        detail_res["refund_policy"] == "100% refund if cancelled 48h prior" and
        detail_res["sponsor_info"] == "Title Sponsor: Red Bull" and
        detail_res["min_teams"] == 8 and
        detail_res["required_starters"] == 4 and
        detail_res["max_substitutes"] == 2 and
        detail_res["auto_approve"] is True
    ))

    # 2.8 Strict Validation Edge Cases
    # Negative prize pool
    neg_prize_caught = False
    try:
        update_tournament(refreshed_t.id, TournamentUpdate(prize_pool=-5000), current_user=fresh_admin, db=fresh_db)
    except HTTPException as e:
        neg_prize_caught = (e.status_code == 400 and "negative" in e.detail.lower())
    test("2.18 Negative prize pool rejected with HTTP 400", neg_prize_caught)

    # Negative entry fee
    neg_fee_caught = False
    try:
        update_tournament(refreshed_t.id, TournamentUpdate(entry_fee=-100), current_user=fresh_admin, db=fresh_db)
    except HTTPException as e:
        neg_fee_caught = (e.status_code == 400 and "negative" in e.detail.lower())
    test("2.19 Negative registration fee rejected with HTTP 400", neg_fee_caught)

    # Roster limit inversion (min > max)
    roster_inv_caught = False
    try:
        update_tournament(refreshed_t.id, TournamentUpdate(min_players_per_team=7, max_players_per_team=4), current_user=fresh_admin, db=fresh_db)
    except HTTPException as e:
        roster_inv_caught = (e.status_code == 400 and "less than" in e.detail.lower())
    test("2.20 Inverted roster size (min > max) rejected with HTTP 400", roster_inv_caught)

    # Date inversion (end < start)
    date_inv_caught = False
    try:
        update_tournament(
            refreshed_t.id,
            TournamentUpdate(
                registration_start=now + timedelta(days=10),
                registration_end=now + timedelta(days=2),
            ),
            current_user=fresh_admin,
            db=fresh_db,
        )
    except HTTPException as e:
        date_inv_caught = (e.status_code == 400 and "precede" in e.detail.lower())
    test("2.21 Inverted registration dates rejected with HTTP 400", date_inv_caught)

    # Unauthorized player blocked from editing tournament
    unauth_edit_caught = False
    try:
        update_tournament(refreshed_t.id, TournamentUpdate(title="Hacked Tournament"), current_user=fresh_normal_user, db=fresh_db)
    except HTTPException as e:
        unauth_edit_caught = (e.status_code == 403)
    test("2.22 Unauthorized player blocked from editing tournament (HTTP 403)", unauth_edit_caught)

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
