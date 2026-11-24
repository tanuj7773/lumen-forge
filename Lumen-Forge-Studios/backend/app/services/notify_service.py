"""
Lumen Notify Engine.
Handles transactional outbox notification processing, omnichannel dispatch
(In-App, Email, Discord), and squad-wide notifications for captains and teammates.
"""
import logging
from datetime import datetime, timezone
from typing import Optional, List
from sqlalchemy.orm import Session
from sqlalchemy import select, func, update

from app.models.tms import (
    NotificationJob,
    NotificationRecipient,
    Team,
    TeamRoster,
    TournamentRegistration,
    Tournament,
)
from app.models.user import User

logger = logging.getLogger(__name__)


def create_notification(
    db: Session,
    user_ids: Optional[List[int]] = None,
    user_id: Optional[int] = None,
    title: str = "",
    body: str = "",
    channel: str = "in_app",
    event_type: str = "system",
    link: Optional[str] = None,
    data: Optional[dict] = None,
) -> NotificationJob:
    """
    Creates an outbox notification job and in-app recipient records for target users.
    Supports either user_ids list or a single user_id.
    """
    job = NotificationJob(
        channel=channel,
        event_type=event_type,
        title=title,
        body=body,
        data=data or {},
        status="delivered" if channel == "in_app" else "pending",
        created_at=datetime.now(timezone.utc),
    )
    db.add(job)
    db.flush()

    target_ids = []
    if user_id is not None:
        target_ids.append(user_id)
    if user_ids:
        target_ids.extend(user_ids)

    unique_user_ids = set(target_ids)
    for uid in unique_user_ids:
        rec = NotificationRecipient(
            job_id=job.id,
            user_id=uid,
            title=title,
            body=body,
            channel=channel,
            link=link,
            is_read=False,
            created_at=datetime.now(timezone.utc),
        )
        db.add(rec)

    db.commit()
    db.refresh(job)
    return job


def notify_team_roster(
    db: Session,
    team_id: int,
    title: str,
    body: str,
    event_type: str = "tournament",
    link: Optional[str] = None,
    data: Optional[dict] = None,
) -> Optional[NotificationJob]:
    """
    Crucial Esports Rule: Dispatches notifications to the team captain AND
    every registered starting teammate and substitute in the team roster.
    """
    team = db.execute(select(Team).where(Team.id == team_id)).scalar_one_or_none()
    if not team:
        return None

    target_user_ids = {team.captain_id}

    # Fetch all roster members who have an associated user account
    roster_members = db.execute(
        select(TeamRoster).where(TeamRoster.team_id == team_id)
    ).scalars().all()

    for m in roster_members:
        if m.user_id:
            target_user_ids.add(m.user_id)
        elif m.email:
            # Check if an account with this email exists
            u = db.execute(select(User).where(User.email == m.email.lower().strip())).scalar_one_or_none()
            if u:
                target_user_ids.add(u.id)

    return create_notification(
        db=db,
        user_ids=list(target_user_ids),
        title=title,
        body=body,
        channel="in_app",
        event_type=event_type,
        link=link,
        data=data,
    )


def notify_tournament_registered_teams(
    db: Session,
    tournament_id: int,
    title: str,
    body: str,
    event_type: str = "tournament",
    link: Optional[str] = None,
    data: Optional[dict] = None,
) -> int:
    """
    Dispatches notifications to all teams registered in a tournament.
    Returns the number of teams notified.
    """
    registrations = db.execute(
        select(TournamentRegistration).where(
            TournamentRegistration.tournament_id == tournament_id,
            TournamentRegistration.status.in_(["approved", "checked_in"]),
        )
    ).scalars().all()

    notified = 0
    for reg in registrations:
        notify_team_roster(
            db=db,
            team_id=reg.team_id,
            title=title,
            body=body,
            event_type=event_type,
            link=link or f"/tournaments/{tournament_id}",
            data=data,
        )
        notified += 1

    return notified


def get_user_notifications(
    db: Session,
    user_id: int,
    limit: int = 30,
    unread_only: bool = False,
) -> tuple[List[NotificationRecipient], int]:
    """
    Fetches recent notifications for a user and the count of unread notifications.
    """
    query = select(NotificationRecipient).where(NotificationRecipient.user_id == user_id)
    if unread_only:
        query = query.where(NotificationRecipient.is_read == False)
    query = query.order_by(NotificationRecipient.created_at.desc()).limit(limit)

    notifications = db.execute(query).scalars().all()

    unread_count = db.execute(
        select(func.count(NotificationRecipient.id)).where(
            NotificationRecipient.user_id == user_id,
            NotificationRecipient.is_read == False,
        )
    ).scalar_one()

    return list(notifications), unread_count


def mark_notification_as_read(db: Session, notification_id: int, user_id: int) -> bool:
    """Marks a single notification as read."""
    notif = db.execute(
        select(NotificationRecipient).where(
            NotificationRecipient.id == notification_id,
            NotificationRecipient.user_id == user_id,
        )
    ).scalar_one_or_none()
    if notif:
        notif.is_read = True
        db.commit()
        return True
    return False


def mark_all_notifications_as_read(db: Session, user_id: int) -> int:
    """Marks all notifications for a user as read."""
    result = db.execute(
        update(NotificationRecipient)
        .where(
            NotificationRecipient.user_id == user_id,
            NotificationRecipient.is_read == False,
        )
        .values(is_read=True)
    )
    db.commit()
    return result.rowcount
