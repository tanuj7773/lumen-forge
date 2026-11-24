"""
Lumen Notify API Routes.
Provides endpoints for retrieving user notifications, marking them as read,
and testing notification dispatches.
"""
from typing import Optional, List
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.user import User
from app.services import notify_service

router = APIRouter(prefix="/notifications", tags=["Lumen Notify"])


class NotificationItemOut(BaseModel):
    id: int
    title: str
    body: str
    channel: str
    is_read: bool
    link: Optional[str] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class NotificationListResponse(BaseModel):
    notifications: List[NotificationItemOut]
    unread_count: int


class TestNotificationRequest(BaseModel):
    title: str = "Tournament Alert: Scrims Starting Soon"
    body: str = "Slot #4 has been confirmed for your squad. Room ID and password will be posted 15 minutes before match time."
    link: Optional[str] = "/tournaments"


@router.get("", response_model=NotificationListResponse)
def list_my_notifications(
    limit: int = Query(25, ge=1, le=100),
    unread_only: bool = Query(False),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Fetch notifications for the current authenticated user and the unread count."""
    notifs, unread_count = notify_service.get_user_notifications(
        db=db,
        user_id=current_user.id,
        limit=limit,
        unread_only=unread_only,
    )
    return NotificationListResponse(
        notifications=[NotificationItemOut.model_validate(n) for n in notifs],
        unread_count=unread_count,
    )


@router.put("/{notification_id}/read")
def mark_read(
    notification_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Mark a single notification as read."""
    success = notify_service.mark_notification_as_read(
        db=db,
        notification_id=notification_id,
        user_id=current_user.id,
    )
    if not success:
        raise HTTPException(status_code=404, detail="Notification not found")
    return {"status": "ok", "message": "Marked as read"}


@router.put("/read-all")
def mark_all_read(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Mark all notifications for the current user as read."""
    count = notify_service.mark_all_notifications_as_read(
        db=db,
        user_id=current_user.id,
    )
    return {"status": "ok", "marked_read_count": count}


@router.post("/test")
def send_test_notification(
    data: TestNotificationRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Create a test notification for the authenticated user."""
    job = notify_service.create_notification(
        db=db,
        user_ids=[current_user.id],
        title=data.title,
        body=data.body,
        channel="in_app",
        event_type="test",
        link=data.link,
    )
    return {"status": "ok", "job_id": job.id, "message": "Test notification created"}
