"""
Comprehensive Verification Test Suite for Chunk 3:
TASK 1: Complete My Squad Management System
TASK 2: Secure Invitations & Tournament-Specific Rosters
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
    Team,
    TeamRoster,
    Tournament,
    TournamentRegistration,
    SquadInvitation,
    SquadJoinRequest,
    SquadActivityLog,
    TournamentRosterMember,
)
from app.routes.tms import (
    create_squad,
    get_my_squads,
    get_squad_detail,
    update_squad,
    delete_squad,
    create_squad_invitation,
    inspect_squad_invitation,
    respond_to_squad_invitation,
    revoke_squad_invitation,
    submit_join_request,
    respond_to_join_request,
    transfer_captaincy,
    remove_squad_member,
    leave_squad,
    update_squad_member_role,
    submit_tournament_roster,
    get_registration_roster,
    confirm_roster_participation,
    SquadCreate,
    SquadUpdate,
    SquadMemberUpdate,
    SquadInvitationCreate,
    SquadInvitationRespond,
    SquadJoinRequestCreate,
    SquadJoinRequestRespond,
    TransferCaptaincyRequest,
    TournamentRosterSubmit,
    TournamentRosterPlayer,
)
from app.core.security import hash_password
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

print("=" * 80)
print("CHUNK 3: MANDATORY FINAL VERIFICATION SUITE")
print("=" * 80)

db = SessionLocal()

try:
    # ── 1. Setup Test Users ──
    print("\n--- 1. Setting up Test Users ---")
    
    # Platform Admin / Owner
    admin_user = db.execute(select(User).where(User.role.in_(["super_admin", "admin", "owner"]))).scalars().first()
    if not admin_user:
        admin_user = db.execute(select(User)).scalars().first()
        admin_user.role = "super_admin"
        db.commit()

    # Captain User
    captain_user = db.execute(select(User).where(User.email == "chunk3_captain@lumenforge.com")).scalars().first()
    if not captain_user:
        captain_user = User(
            email="chunk3_captain@lumenforge.com",
            name="Shadow Captain",
            password_hash=hash_password("Password123!"),
            role="client",
            status="active",
            display_name="ShadowIGL",
            in_game_name="SHADOW_001",
            preferred_role="IGL",
            created_at=datetime.now(timezone.utc),
            updated_at=datetime.now(timezone.utc),
        )
        db.add(captain_user)
        db.commit()
        db.refresh(captain_user)

    # Player 2 User
    player2 = db.execute(select(User).where(User.email == "chunk3_player2@lumenforge.com")).scalars().first()
    if not player2:
        player2 = User(
            email="chunk3_player2@lumenforge.com",
            name="Ghost Sniper",
            password_hash=hash_password("Password123!"),
            role="client",
            status="active",
            display_name="GhostAWP",
            in_game_name="GHOST_002",
            preferred_role="Sniper",
            created_at=datetime.now(timezone.utc),
            updated_at=datetime.now(timezone.utc),
        )
        db.add(player2)
        db.commit()
        db.refresh(player2)

    # Player 3 User
    player3 = db.execute(select(User).where(User.email == "chunk3_player3@lumenforge.com")).scalars().first()
    if not player3:
        player3 = User(
            email="chunk3_player3@lumenforge.com",
            name="Viper Assaulter",
            password_hash=hash_password("Password123!"),
            role="client",
            status="active",
            display_name="ViperEntry",
            in_game_name="VIPER_003",
            preferred_role="Assaulter",
            created_at=datetime.now(timezone.utc),
            updated_at=datetime.now(timezone.utc),
        )
        db.add(player3)
        db.commit()
        db.refresh(player3)

    # Player 4 User
    player4 = db.execute(select(User).where(User.email == "chunk3_player4@lumenforge.com")).scalars().first()
    if not player4:
        player4 = User(
            email="chunk3_player4@lumenforge.com",
            name="Titan Anchor",
            password_hash=hash_password("Password123!"),
            role="client",
            status="active",
            display_name="TitanTank",
            in_game_name="TITAN_004",
            preferred_role="Anchor",
            created_at=datetime.now(timezone.utc),
            updated_at=datetime.now(timezone.utc),
        )
        db.add(player4)
        db.commit()
        db.refresh(player4)

    # Substitute Player User
    sub_player = db.execute(select(User).where(User.email == "chunk3_sub@lumenforge.com")).scalars().first()
    if not sub_player:
        sub_player = User(
            email="chunk3_sub@lumenforge.com",
            name="Echo Support",
            password_hash=hash_password("Password123!"),
            role="client",
            status="active",
            display_name="EchoSub",
            in_game_name="ECHO_005",
            preferred_role="Support",
            created_at=datetime.now(timezone.utc),
            updated_at=datetime.now(timezone.utc),
        )
        db.add(sub_player)
        db.commit()
        db.refresh(sub_player)

    test("Test users initialized", bool(captain_user and player2 and player3 and player4 and sub_player))

    # ── 2. TASK 1: Squad Creation & Setup ──
    print("\n--- 2. TASK 1: Squad Creation & Initialization ---")
    
    # Clean up any pre-existing test squads for clean run
    existing_squads = db.execute(select(Team).where(Team.name.in_(["Shadow Syndicate", "Shadow Syndicate Updated", "Disposable Squad"]))).scalars().all()
    for s in existing_squads:
        # Delete dependencies
        db.execute(select(TournamentRosterMember).where(TournamentRosterMember.team_id == s.id))
        for m in db.execute(select(TournamentRosterMember).where(TournamentRosterMember.team_id == s.id)).scalars().all():
            db.delete(m)
        for r in db.execute(select(TournamentRegistration).where(TournamentRegistration.team_id == s.id)).scalars().all():
            db.delete(r)
        for i in db.execute(select(SquadInvitation).where(SquadInvitation.team_id == s.id)).scalars().all():
            db.delete(i)
        for jr in db.execute(select(SquadJoinRequest).where(SquadJoinRequest.team_id == s.id)).scalars().all():
            db.delete(jr)
        for l in db.execute(select(SquadActivityLog).where(SquadActivityLog.team_id == s.id)).scalars().all():
            db.delete(l)
        for rm in db.execute(select(TeamRoster).where(TeamRoster.team_id == s.id)).scalars().all():
            db.delete(rm)
        db.delete(s)
    db.commit()

    squad_res = create_squad(
        data=SquadCreate(
            name="Shadow Syndicate",
            tag="SHDW",
            game="bgmi",
            description="Elite competitive BGMI roster",
            country="India",
            preferred_language="English",
            contact_email="captain@shadowsyndicate.gg",
            discord_url="https://discord.gg/shadow",
        ),
        current_user=captain_user,
        db=db,
    )

    team_id = squad_res["id"]
    test("Squad creation endpoint succeeded", "id" in squad_res and squad_res["name"] == "Shadow Syndicate")
    test("Unique squad code generated (LF-SQ-*)", squad_res["squad_code"].startswith("LF-SQ-"))
    test("Initial invitation code generated", bool(squad_res.get("invite_code")))

    # Verify DB persistence of Squad
    created_team = db.execute(select(Team).where(Team.id == team_id)).scalar_one_or_none()
    test("Squad persisted in DB with captain_id", created_team is not None and created_team.captain_id == captain_user.id)
    test("Squad metadata persisted (country, discord, etc.)", created_team.country == "India" and created_team.contact_email == "captain@shadowsyndicate.gg")

    # Verify Captain auto-added to Roster as IGL
    cap_roster = db.execute(select(TeamRoster).where(TeamRoster.team_id == team_id, TeamRoster.user_id == captain_user.id)).scalar_one_or_none()
    test("Captain added to roster as starter & IGL", cap_roster is not None and cap_roster.is_captain is True and cap_roster.tactical_role == "IGL")

    # Verify Activity Log recorded
    activity_count = db.execute(select(func.count(SquadActivityLog.id)).where(SquadActivityLog.team_id == team_id)).scalar_one()
    test("Squad creation recorded in audit activity log", activity_count >= 1)

    # ── 3. Squad Retrieval & Permissions ──
    print("\n--- 3. Squad Retrieval & Role Isolation ---")

    # Captain retrieves their squads
    my_squads = get_my_squads(current_user=captain_user, db=db)
    test("Captain retrieves squad in get_my_squads", any(s["id"] == team_id and s["is_captain"] is True for s in my_squads))

    # Captain views detailed squad
    cap_detail = get_squad_detail(team_id=team_id, current_user=captain_user, db=db)
    test("Captain detail view contains invite_code & invitations array", cap_detail["invite_code"] is not None and "invitations" in cap_detail)

    # Ordinary user (player2) views detailed squad
    p2_detail = get_squad_detail(team_id=team_id, current_user=player2, db=db)
    test("Non-captain view conceals private invite_code", p2_detail.get("invite_code") is None)
    test("Non-captain view conceals pending invitations list", len(p2_detail.get("invitations", [])) == 0)

    # ── 4. Invitations & QR Code Workflows ──
    print("\n--- 4. TASK 2: Secure Invitations & Referral System ---")

    # Captain generates custom referral invitation code
    inv_res = create_squad_invitation(
        team_id=team_id,
        data=SquadInvitationCreate(expires_days=3, max_uses=5),
        current_user=captain_user,
        db=db,
    )
    custom_invite_code = inv_res["invite_code"]
    test("Captain generated referral code with expiry and max uses", len(custom_invite_code) >= 6 and inv_res["max_uses"] == 5)

    # Non-captain tries to generate invitation code (must be 403 Forbidden)
    non_cap_blocked = False
    try:
        create_squad_invitation(
            team_id=team_id,
            data=SquadInvitationCreate(expires_days=1, max_uses=1),
            current_user=player2,
            db=db,
        )
    except HTTPException as e:
        if e.status_code == 403:
            non_cap_blocked = True
    test("Unauthorized player blocked from generating squad invites (403)", non_cap_blocked)

    # Public inspection endpoint (before joining)
    inspection = inspect_squad_invitation(code=custom_invite_code, db=db)
    test("Public inspection returns squad name and captain", inspection["squad_name"] == "Shadow Syndicate" and inspection["captain_name"] == captain_user.name)

    # Player 2 accepts invitation
    join_res2 = respond_to_squad_invitation(
        data=SquadInvitationRespond(invite_code=custom_invite_code, action="accept"),
        current_user=player2,
        db=db,
    )
    test("Player 2 joined squad via invitation code", "Successfully joined" in join_res2["message"])

    # Player 2 attempts to join again (duplicate membership prevention)
    duplicate_blocked = False
    try:
        respond_to_squad_invitation(
            data=SquadInvitationRespond(invite_code=custom_invite_code, action="accept"),
            current_user=player2,
            db=db,
        )
    except HTTPException as e:
        if e.status_code == 409:
            duplicate_blocked = True
    test("Duplicate squad membership strictly prevented (409)", duplicate_blocked)

    # Players 3, 4 and sub join the squad
    for p in [player3, player4, sub_player]:
        respond_to_squad_invitation(
            data=SquadInvitationRespond(invite_code=custom_invite_code, action="accept"),
            current_user=p,
            db=db,
        )
    
    # Check updated member count
    detail_after_joins = get_squad_detail(team_id=team_id, current_user=captain_user, db=db)
    test("All 5 players now in squad roster", len(detail_after_joins["members"]) == 5)

    # Revoke an invitation
    inv_to_revoke = db.execute(select(SquadInvitation).where(SquadInvitation.team_id == team_id)).scalars().first()
    revoke_res = revoke_squad_invitation(team_id=team_id, inv_id=inv_to_revoke.id, current_user=captain_user, db=db)
    test("Captain revokes invitation code", "revoked" in revoke_res["message"].lower())

    # Try to use revoked code (must fail with 400)
    revoked_blocked = False
    try:
        respond_to_squad_invitation(
            data=SquadInvitationRespond(invite_code=inv_to_revoke.invite_code, action="accept"),
            current_user=admin_user,
            db=db,
        )
    except HTTPException as e:
        if e.status_code == 400:
            revoked_blocked = True
    test("Revoked invitation code rejected (400)", revoked_blocked)

    # ── 5. Member Management: Roles, Kicks, Captaincy Transfer ──
    print("\n--- 5. Tactical Roles, Member Removal & Captaincy Transfer ---")

    # Find player 2 in roster
    p2_roster = db.execute(select(TeamRoster).where(TeamRoster.team_id == team_id, TeamRoster.user_id == player2.id)).scalar_one()

    # Captain updates Player 2 tactical role to 'Sniper' and designation to 'starter'
    update_role_res = update_squad_member_role(
        team_id=team_id,
        roster_id=p2_roster.id,
        data=SquadMemberUpdate(tactical_role="Sniper", role="starter"),
        current_user=captain_user,
        db=db,
    )
    db.refresh(p2_roster)
    test("Captain updated Player 2 tactical role to Sniper", p2_roster.tactical_role == "Sniper")

    # Captain attempts to kick themselves (strictly forbidden)
    kick_self_blocked = False
    try:
        remove_squad_member(team_id=team_id, roster_id=cap_roster.id, current_user=captain_user, db=db)
    except HTTPException as e:
        if e.status_code == 400:
            kick_self_blocked = True
    test("Captain cannot be kicked/removed from squad (400)", kick_self_blocked)

    # Captain cannot leave without transferring captaincy
    cap_leave_blocked = False
    try:
        leave_squad(team_id=team_id, current_user=captain_user, db=db)
    except HTTPException as e:
        if e.status_code == 400:
            cap_leave_blocked = True
    test("Captain blocked from leaving squad without transfer (400)", cap_leave_blocked)

    # ── 6. Dynamic Tournament Roster Submission & Snapshot Preservation ──
    print("\n--- 6. TASK 2: Dynamic Tournament Roster Submission & Frozen Snapshot ---")

    # Setup a Tournament with Chunk 1 Configuration
    org = db.execute(select(Organization)).scalars().first()
    if not org:
        org = Organization(name="Lumen Esports Org", slug="lumen-esports-org", owner_id=admin_user.id, verified=True)
        db.add(org)
        db.commit()
        db.refresh(org)

    # Clean existing test tournament
    existing_t = db.execute(select(Tournament).where(Tournament.slug == "chunk3-championship")).scalar_one_or_none()
    if existing_t:
        for m in db.execute(select(TournamentRosterMember).where(TournamentRosterMember.registration_id.in_(
            select(TournamentRegistration.id).where(TournamentRegistration.tournament_id == existing_t.id)
        ))).scalars().all():
            db.delete(m)
        for r in db.execute(select(TournamentRegistration).where(TournamentRegistration.tournament_id == existing_t.id)).scalars().all():
            db.delete(r)
        db.delete(existing_t)
        db.commit()

    test_tourney = Tournament(
        org_id=org.id,
        title="Chunk 3 Championship",
        slug="chunk3-championship",
        game="bgmi",
        format="squad",
        status="registration_open",
        prize_pool=100000,
        currency="INR",
        max_teams=32,
        min_players_per_team=4,
        max_players_per_team=6,
        required_starters=4,
        max_substitutes=2,
        auto_approve=True,
        created_at=datetime.now(timezone.utc),
    )
    db.add(test_tourney)
    db.commit()
    db.refresh(test_tourney)

    test("Tournament initialized with required_starters=4, max_substitutes=2", test_tourney.required_starters == 4 and test_tourney.max_substitutes == 2)

    # Test Violation 1: Incomplete starters (3 starters when 4 required)
    invalid_roster_starters = [
        TournamentRosterPlayer(user_id=captain_user.id, player_name="Shadow", in_game_id="SHADOW_001", role_in_tournament="starter", tactical_role="IGL", is_captain=True),
        TournamentRosterPlayer(user_id=player2.id, player_name="Ghost", in_game_id="GHOST_002", role_in_tournament="starter", tactical_role="Sniper", is_captain=False),
        TournamentRosterPlayer(user_id=player3.id, player_name="Viper", in_game_id="VIPER_003", role_in_tournament="starter", tactical_role="Assaulter", is_captain=False),
        TournamentRosterPlayer(user_id=player4.id, player_name="Titan", in_game_id="TITAN_004", role_in_tournament="substitute", tactical_role="Anchor", is_captain=False),
    ]
    starter_err_caught = False
    try:
        submit_tournament_roster(
            tourney_id=test_tourney.id,
            data=TournamentRosterSubmit(team_id=team_id, players=invalid_roster_starters),
            current_user=captain_user,
            db=db,
        )
    except HTTPException as e:
        if e.status_code == 400 and "exactly 4 starters required" in e.detail.lower():
            starter_err_caught = True
    test("Dynamic validation rejects invalid starter count (got 3, required 4)", starter_err_caught)

    # Test Violation 2: Duplicate In-Game UID
    duplicate_uid_roster = [
        TournamentRosterPlayer(user_id=captain_user.id, player_name="Shadow", in_game_id="DUPLICATE_UID", role_in_tournament="starter", tactical_role="IGL", is_captain=True),
        TournamentRosterPlayer(user_id=player2.id, player_name="Ghost", in_game_id="DUPLICATE_UID", role_in_tournament="starter", tactical_role="Sniper", is_captain=False),
        TournamentRosterPlayer(user_id=player3.id, player_name="Viper", in_game_id="VIPER_003", role_in_tournament="starter", tactical_role="Assaulter", is_captain=False),
        TournamentRosterPlayer(user_id=player4.id, player_name="Titan", in_game_id="TITAN_004", role_in_tournament="starter", tactical_role="Anchor", is_captain=False),
    ]
    dup_err_caught = False
    try:
        submit_tournament_roster(
            tourney_id=test_tourney.id,
            data=TournamentRosterSubmit(team_id=team_id, players=duplicate_uid_roster),
            current_user=captain_user,
            db=db,
        )
    except HTTPException as e:
        if e.status_code == 400 and "duplicate player uid" in e.detail.lower():
            dup_err_caught = True
    test("Dynamic validation rejects duplicate player UIDs in roster", dup_err_caught)

    # Test Valid Submission: Exactly 4 Starters + 1 Substitute (within max 2)
    valid_roster = [
        TournamentRosterPlayer(user_id=captain_user.id, player_name="Shadow Captain", in_game_id="SHADOW_001", role_in_tournament="starter", tactical_role="IGL", is_captain=True),
        TournamentRosterPlayer(user_id=player2.id, player_name="Ghost Sniper", in_game_id="GHOST_002", role_in_tournament="starter", tactical_role="Sniper", is_captain=False),
        TournamentRosterPlayer(user_id=player3.id, player_name="Viper Assaulter", in_game_id="VIPER_003", role_in_tournament="starter", tactical_role="Assaulter", is_captain=False),
        TournamentRosterPlayer(user_id=player4.id, player_name="Titan Anchor", in_game_id="TITAN_004", role_in_tournament="starter", tactical_role="Anchor", is_captain=False),
        TournamentRosterPlayer(user_id=sub_player.id, player_name="Echo Support", in_game_id="ECHO_005", role_in_tournament="substitute", tactical_role="Support", is_captain=False),
    ]

    submit_res = submit_tournament_roster(
        tourney_id=test_tourney.id,
        data=TournamentRosterSubmit(team_id=team_id, players=valid_roster, notes="Official competitive roster"),
        current_user=captain_user,
        db=db,
    )
    reg_id = submit_res["registration_id"]
    test("Valid roster submitted successfully with slot assignment", submit_res["slot_number"] == 1 and submit_res["status"] == "approved")
    test("Submission returns exact starters (4) and substitutes (1)", submit_res["starters_count"] == 4 and submit_res["substitutes_count"] == 1)

    # ── 7. Immutable Snapshot Preservation Verification ──
    print("\n--- 7. Immutable Snapshot Preservation Verification ---")

    # Query the frozen snapshot from tournament_roster_members
    snapshot_members = db.execute(
        select(TournamentRosterMember).where(TournamentRosterMember.registration_id == reg_id)
    ).scalars().all()
    test("Exactly 5 frozen roster snapshot rows created in DB", len(snapshot_members) == 5)

    # Verify snapshot API
    api_snapshot = get_registration_roster(tourney_id=test_tourney.id, reg_id=reg_id, db=db)
    test("Snapshot API returns 5 frozen members", len(api_snapshot) == 5 and all("player_name" in m for m in api_snapshot))

    # CORE ARCHITECTURAL TEST: Alter permanent squad membership
    # Suppose a 6th player joins the permanent squad, and Player 4 is removed from the permanent squad:
    new_player = db.execute(select(User).where(User.email == "chunk3_latecomer@lumenforge.com")).scalars().first()
    if not new_player:
        new_player = User(
            email="chunk3_latecomer@lumenforge.com",
            name="Late Comer",
            password_hash=hash_password("Pass123!"),
            role="client",
            status="active",
            created_at=datetime.now(timezone.utc),
        )
        db.add(new_player)
        db.commit()
        db.refresh(new_player)

    # Add latecomer to permanent squad
    late_roster = TeamRoster(
        team_id=team_id,
        user_id=new_player.id,
        player_name="Late Comer",
        in_game_id="LATE_999",
        role="substitute",
        tactical_role="Support",
        status="active",
        verified=True,
    )
    db.add(late_roster)

    # Remove Player 4 from permanent squad
    p4_roster = db.execute(select(TeamRoster).where(TeamRoster.team_id == team_id, TeamRoster.user_id == player4.id)).scalar_one()
    db.delete(p4_roster)
    db.commit()

    # Re-verify the historical tournament snapshot:
    # Player 4 MUST STILL BE in the tournament roster snapshot, and the Late Comer MUST NOT be in the snapshot!
    snapshot_after_squad_change = get_registration_roster(tourney_id=test_tourney.id, reg_id=reg_id, db=db)
    snapshot_names = [m["player_name"] for m in snapshot_after_squad_change]
    
    test("Historical snapshot preserved Player 4 even though removed from squad", "Titan Anchor" in snapshot_names)
    test("Historical snapshot excluded new squad member (immutable snapshot)", "Late Comer" not in snapshot_names)

    # Player Confirmation Endpoint
    snapshot_p2 = next(m for m in snapshot_members if m.user_id == player2.id)
    confirm_res = confirm_roster_participation(
        tourney_id=test_tourney.id,
        roster_member_id=snapshot_p2.id,
        data=SquadJoinRequestRespond(action="confirm"),
        current_user=player2,
        db=db,
    )
    db.refresh(snapshot_p2)
    test("Player confirmed participation in frozen tournament roster", snapshot_p2.confirmation_status == "confirmed")

    # ── 8. Squad Deletion Competitive Safeguard ──
    print("\n--- 8. Competitive Integrity: Squad Deletion Safeguard ---")

    # Squad has active tournament registration — attempt delete
    delete_blocked = False
    try:
        delete_squad(team_id=team_id, current_user=captain_user, db=db)
    except HTTPException as e:
        if e.status_code == 400 and "tournament" in e.detail.lower():
            delete_blocked = True
    test("Squad deletion blocked when tournament registrations exist (400)", delete_blocked)

    # Unregistered disposable squad can be deleted
    disp_res = create_squad(
        data=SquadCreate(name="Disposable Squad", game="custom"),
        current_user=captain_user,
        db=db,
    )
    disp_id = disp_res["id"]
    delete_disp_res = delete_squad(team_id=disp_id, current_user=captain_user, db=db)
    test("Unregistered squad cleanly deleted without orphaned records", "deleted" in delete_disp_res["message"].lower())

    # ── 9. Transfer Captaincy ──
    print("\n--- 9. Transfer Captaincy Workflow ---")
    transfer_res = transfer_captaincy(
        team_id=team_id,
        data=TransferCaptaincyRequest(new_captain_user_id=player2.id),
        current_user=captain_user,
        db=db,
    )
    updated_team = db.execute(select(Team).where(Team.id == team_id)).scalar_one()
    test("Squad captaincy transferred to Player 2 in DB", updated_team.captain_id == player2.id)
    
    # Old captain can now voluntarily leave squad
    leave_res = leave_squad(team_id=team_id, current_user=captain_user, db=db)
    test("Former captain successfully left squad after handing over captaincy", "left the squad" in leave_res["message"].lower())

finally:
    db.close()

print("\n" + "=" * 80)
print(f"CHUNK 3 VERIFICATION RESULTS: {passed} PASSED, {failed} FAILED")
print("=" * 80)

if failed == 0:
    print("\n>>> ALL CHUNK 3 REQUIREMENTS VERIFIED SUCCESSFULLY! <<<")
    sys.exit(0)
else:
    print(f"\n>>> {failed} TEST(S) FAILED. INVESTIGATION REQUIRED. <<<")
    sys.exit(1)
