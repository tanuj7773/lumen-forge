"""
Phase 2 Lumen Notify & Operational Sync Verification Script.
"""
from sqlalchemy import select
from app.core.database import SessionLocal
from app.models.user import User
from app.models.tms import Team, TeamRoster, Tournament, Organization
from app.services import notify_service, sync_service


def test_phase2():
    print("=== Testing Phase 2: Lumen Notify & Operational Sync ===")
    with SessionLocal() as db:
        # 1. Fetch super admin user
        admin = db.execute(
            select(User).where(User.email == "admin@lumenforge.studio")
        ).scalar_one_or_none()
        assert admin is not None, "Admin user must exist"

        # 2. Test direct notification creation
        job = notify_service.create_notification(
            db=db,
            user_ids=[admin.id],
            title="Lumen Notify Operational Test",
            body="Transactional outbox is functioning properly.",
            channel="in_app",
            event_type="system",
            link="/dashboard",
        )
        print(f"[OK] Direct notification job created: id={job.id}")

        # 3. Retrieve notifications for admin
        notifs, unread_count = notify_service.get_user_notifications(db=db, user_id=admin.id)
        assert len(notifs) > 0, "Admin must have at least 1 notification"
        assert unread_count >= 1, "Unread count must be >= 1"
        print(f"[OK] Retrieved {len(notifs)} notification(s), unread count: {unread_count}")

        # 4. Test squad-wide notification (Captain + Roster teammates)
        # Check or create a demo team
        team = db.execute(select(Team).where(Team.name == "Lumen Prime Esports")).scalar_one_or_none()
        if not team:
            team = Team(
                name="Lumen Prime Esports",
                tag="LMN",
                captain_id=admin.id,
            )
            db.add(team)
            db.commit()
            db.refresh(team)

            # Add starter players to roster
            r1 = TeamRoster(
                team_id=team.id,
                user_id=admin.id,
                player_name="LumenCaptain",
                in_game_id="512345678",
                is_captain=True,
                role="starter",
            )
            r2 = TeamRoster(
                team_id=team.id,
                user_id=None,
                player_name="LumenSniper",
                in_game_id="598765432",
                email="admin@lumenforge.studio",  # maps to admin user
                is_captain=False,
                role="starter",
            )
            db.add_all([r1, r2])
            db.commit()
            print(f"[OK] Demo team created with roster: id={team.id}")

        # Dispatch squad-wide notification
        squad_job = notify_service.notify_team_roster(
            db=db,
            team_id=team.id,
            title="Match Schedule Confirmed",
            body="Your squad has been assigned Slot #4 in Group A. Check-in opens in 10 minutes.",
            event_type="match_schedule",
            link="/tournaments",
        )
        assert squad_job is not None, "Squad job should be created"
        print(f"[OK] Squad-wide notification successfully dispatched to captain & teammates: job_id={squad_job.id}")

        # 5. Test mark all as read
        marked = notify_service.mark_all_notifications_as_read(db=db, user_id=admin.id)
        print(f"[OK] Marked {marked} notifications as read")
        _, new_unread = notify_service.get_user_notifications(db=db, user_id=admin.id)
        assert new_unread == 0, "Unread count should now be 0"
        print(f"[OK] Verified unread count reset to {new_unread}")

        # 6. Test Google Sheets operational sync queue
        # Create a demo tournament if none exists
        org = db.execute(select(Organization).limit(1)).scalar_one_or_none()
        tourney = db.execute(select(Tournament).limit(1)).scalar_one_or_none()
        if not tourney and org:
            tourney = Tournament(
                org_id=org.id,
                title="Lumen Invitational 2026",
                slug="lumen-invitational-2026",
                game="bgmi",
                format="battle_royale",
                status="live",
            )
            db.add(tourney)
            db.commit()
            db.refresh(tourney)

        if tourney:
            sync_job = sync_service.queue_tournament_sync(db=db, tournament_id=tourney.id)
            print(f"[OK] Queued Google Sheets sync job: id={sync_job.id}")
            processed = sync_service.process_pending_sync_jobs(db=db)
            print(f"[OK] Processed {processed} sync jobs successfully")

    print("=== Phase 2 verification complete: All tests passed! ===")


if __name__ == "__main__":
    test_phase2()
