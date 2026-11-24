"""
Phase 3 Tournament Creation & Management Verification Script.
"""
from sqlalchemy import select
from app.core.database import SessionLocal
from app.models.user import User
from app.models.tms import Organization, Tournament, TournamentStage, TournamentGroup


def test_phase3():
    print("=== Testing Phase 3: Tournament Creation & Management ===")
    with SessionLocal() as db:
        # 1. Fetch super admin and org
        admin = db.execute(select(User).where(User.email == "admin@lumenforge.studio")).scalar_one_or_none()
        assert admin is not None
        org = db.execute(select(Organization).limit(1)).scalar_one_or_none()
        assert org is not None

        # 2. Test tournament creation
        tourney_slug = "lumen-bgmi-masters-2026"
        tourney = db.execute(select(Tournament).where(Tournament.slug == tourney_slug)).scalar_one_or_none()
        if not tourney:
            tourney = Tournament(
                org_id=org.id,
                title="Lumen BGMI Masters 2026",
                slug=tourney_slug,
                game="bgmi",
                format="battle_royale",
                description="The premier South Asian battle royale invitational with INR 5,00,000 prize pool.",
                prize_pool=500000,
                currency="INR",
                max_teams=32,
                min_players_per_team=4,
                max_players_per_team=6,
                status="registration_open",
                scoring_preset="standard_10pt",
                rules="1. Standard BGMI Esports Ruleset.\n2. Emulators strictly forbidden.\n3. All players must record POV.",
            )
            db.add(tourney)
            db.commit()
            db.refresh(tourney)

            # Stages
            s1 = TournamentStage(
                tournament_id=tourney.id,
                name="Qualifiers",
                order_index=1,
                stage_type="groups",
                status="upcoming",
            )
            s2 = TournamentStage(
                tournament_id=tourney.id,
                name="Grand Finals",
                order_index=2,
                stage_type="groups",
                status="upcoming",
            )
            db.add_all([s1, s2])
            db.commit()
            db.refresh(s1)

            # Group
            g1 = TournamentGroup(stage_id=s1.id, name="Group Alpha")
            g2 = TournamentGroup(stage_id=s1.id, name="Group Beta")
            db.add_all([g1, g2])
            db.commit()
            print(f"[OK] Created championship tournament: {tourney.title} (id={tourney.id})")
        else:
            print(f"[OK] Verified existing tournament: {tourney.title} (id={tourney.id})")

        # 3. Verify tournament query with relationships
        stages = db.execute(
            select(TournamentStage).where(TournamentStage.tournament_id == tourney.id)
        ).scalars().all()
        assert len(stages) >= 2, "Tournament must have at least 2 stages"
        print(f"[OK] Verified stages: {[s.name for s in stages]}")

    print("=== Phase 3 backend verification complete: All tests passed! ===")


if __name__ == "__main__":
    test_phase3()
