"""
Test suite for Phase 4 (Team Registration & Rosters) and Phase 5 (Scoring, Matches & Standings).
"""
import sys
from sqlalchemy import select
from app.core.database import SessionLocal
from app.models.user import User
from app.models.tms import Tournament, TournamentRegistration, Team, TeamRoster, Match, MatchScore
from app.services.scoring_service import compute_total_points, aggregate_standings, BGMI_10PT

def run_tests():
    db = SessionLocal()
    print("--- 1. Testing Scoring Service Logic ---")
    ppts, total = compute_total_points(placement=1, kill_points=12, preset="standard_10pt", penalties=0)
    assert ppts == 10, f"Expected 10 placement pts, got {ppts}"
    assert total == 22, f"Expected 22 total pts, got {total}"
    print("✓ WWCD 1st place calculation: 10 placement + 12 kills = 22 total")

    ppts2, total2 = compute_total_points(placement=2, kill_points=5, preset="standard_10pt", penalties=0)
    assert ppts2 == 6, f"Expected 6 placement pts, got {ppts2}"
    assert total2 == 11, f"Expected 11 total pts, got {total2}"
    print("✓ 2nd place calculation: 6 placement + 5 kills = 11 total")

    # Tiebreaker test: Team A and Team B have 22 total points, but Team A has WWCD
    mock_scores = [
        {"team_id": 1, "team_name": "Team Alpha", "placement": 1, "kill_points": 12, "placement_points": 10, "total_points": 22, "wwcd": True},
        {"team_id": 2, "team_name": "Team Beta", "placement": 2, "kill_points": 16, "placement_points": 6, "total_points": 22, "wwcd": False},
    ]
    standings = aggregate_standings(mock_scores, "standard_10pt")
    assert standings[0]["team_id"] == 1, "Team Alpha should be #1 due to WWCD tiebreaker"
    assert standings[1]["team_id"] == 2, "Team Beta should be #2"
    print("✓ Tiebreaker logic: WWCD resolves points tie correctly")

    print("\n--- 2. Checking Tournaments in Database ---")
    tournaments = db.execute(select(Tournament)).scalars().all()
    print(f"Found {len(tournaments)} tournaments in database.")
    for t in tournaments:
        print(f"  - [{t.id}] {t.title} (slug: {t.slug}, status: {t.status}, game: {t.game})")

    assert len(tournaments) > 0, "No tournaments found"
    target_tourney = tournaments[0]

    print("\n--- 3. Testing Team Registration Workflow ---")
    user = db.execute(select(User).where(User.email == "admin@lumenforge.studio")).scalar_one_or_none()
    if not user:
        user = db.execute(select(User)).scalars().first()
    assert user is not None, "No test user found"

    # Clean up any existing test registrations for target_tourney to make test idempotent
    existing_regs = db.execute(select(TournamentRegistration).where(TournamentRegistration.tournament_id == target_tourney.id)).scalars().all()
    print(f"Existing registrations for {target_tourney.title}: {len(existing_regs)}")

    # Create / verify a test team
    test_team = db.execute(select(Team).where(Team.name == "Soul Gladiators")).scalar_one_or_none()
    if not test_team:
        test_team = Team(
            name="Soul Gladiators",
            tag="SOUL",
            captain_id=user.id,
        )
        db.add(test_team)
        db.commit()
        db.refresh(test_team)
        print(f"Created test team: {test_team.name} (id: {test_team.id})")

        # Add roster
        roster_data = [
            ("Mortal", "512345678", True, "starter"),
            ("Viper", "512345679", False, "starter"),
            ("Regaltos", "512345680", False, "starter"),
            ("Aman", "512345681", False, "starter"),
            ("Sangwan", "512345682", False, "substitute"),
        ]
        for name, ign, is_cap, role in roster_data:
            db.add(TeamRoster(
                team_id=test_team.id,
                player_name=name,
                in_game_id=ign,
                is_captain=is_cap,
                role=role,
                verified=True,
            ))
        db.commit()
        print("✓ Added 5 roster members to Soul Gladiators")

    # Check registration
    reg = db.execute(select(TournamentRegistration).where(
        TournamentRegistration.tournament_id == target_tourney.id,
        TournamentRegistration.team_id == test_team.id
    )).scalar_one_or_none()

    if not reg:
        reg = TournamentRegistration(
            tournament_id=target_tourney.id,
            team_id=test_team.id,
            slot_number=1,
            status="approved",
            payment_status="free",
        )
        db.add(reg)
        db.commit()
        db.refresh(reg)
        print(f"✓ Registered team {test_team.name} to {target_tourney.title} (Slot #{reg.slot_number}, Status: {reg.status})")
    else:
        reg.status = "approved"
        db.commit()
        print(f"✓ Team {test_team.name} already registered (Slot #{reg.slot_number}, Status: {reg.status})")

    print("\n--- 4. Testing Match & Score Recording Workflow ---")
    # Check or create Match 1
    match = db.execute(select(Match).where(
        Match.tournament_id == target_tourney.id,
        Match.match_number == 1
    )).scalar_one_or_none()

    if not match:
        match = Match(
            tournament_id=target_tourney.id,
            match_number=1,
            map_name="Erangel",
            status="completed",
            custom_room_id="ROOM-778899",
        )
        db.add(match)
        db.commit()
        db.refresh(match)
        print(f"✓ Created Match #{match.match_number} on {match.map_name}")
    else:
        print(f"✓ Match #{match.match_number} exists (Status: {match.status})")

    # Add score for Soul Gladiators
    existing_score = db.execute(select(MatchScore).where(
        MatchScore.match_id == match.id,
        MatchScore.team_id == test_team.id
    )).scalar_one_or_none()

    if not existing_score:
        ppts, total = compute_total_points(1, 14, target_tourney.scoring_preset, 0)
        score = MatchScore(
            match_id=match.id,
            team_id=test_team.id,
            placement=1,
            kill_points=14,
            placement_points=ppts,
            total_points=total,
            wwcd=True,
            verified=True,
        )
        db.add(score)
        db.commit()
        print(f"✓ Recorded WWCD score: Placement {score.placement} (pts: {score.placement_points}) + {score.kill_points} kills = {score.total_points} total")
    else:
        print(f"✓ Score already recorded: Placement {existing_score.placement}, Total {existing_score.total_points}")

    # Verify standings computation
    scores_raw = db.execute(
        select(MatchScore, Team)
        .join(Team, Team.id == MatchScore.team_id)
        .where(MatchScore.match_id == match.id)
    ).all()

    score_dicts = [
        {
            "team_id": sc.team_id,
            "team_name": tm.name,
            "team_tag": tm.tag,
            "placement": sc.placement,
            "kill_points": sc.kill_points,
            "placement_points": sc.placement_points,
            "total_points": sc.total_points,
            "wwcd": sc.wwcd,
            "match_id": sc.match_id,
        }
        for sc, tm in scores_raw
    ]
    standings_output = aggregate_standings(score_dicts, target_tourney.scoring_preset)
    print("\n--- 5. Computed Live Leaderboard Standings ---")
    for s in standings_output:
        print(f"  Rank #{s['rank']} | {s['team_name']} [{s.get('team_tag', '')}] | Total: {s['total_points']} pts | Place: {s['placement_points']} | Kills: {s['kill_points']} | WWCD: {s['wwcd']}")

    assert len(standings_output) > 0, "Standings aggregation returned empty"
    print("\n✅ ALL TESTS PASSED SUCCESSFULLY FOR PHASE 4 & PHASE 5!")
    db.close()

if __name__ == "__main__":
    run_tests()
