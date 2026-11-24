"""
Gmail admin routes — connect, disconnect, test, logs.
All endpoints require admin role.
Credentials are NEVER returned to the client.
"""
from datetime import datetime, timezone, timedelta
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import select, desc
from pydantic import BaseModel
import httpx

from app.core.database import get_db
from app.core.security import require_admin
from app.core.config import settings
from app.models.gmail_config import GmailConfig
from app.models.email_log import EmailLog
from app.models.user import User
from app.services import gmail_service

router = APIRouter(prefix="/admin/gmail")

GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token"


# ─── Schemas ──────────────────────────────────────────────────────────────────

class GmailStatusOut(BaseModel):
    is_connected: bool
    studio_email: Optional[str]
    last_sent_at: Optional[str]
    last_error: Optional[str]
    google_client_configured: bool


class ConnectGmailRequest(BaseModel):
    """
    Admin provides a one-time authorization code obtained via the
    Google OAuth consent flow. The backend exchanges it for tokens.
    """
    authorization_code: str
    redirect_uri: str


class DisconnectRequest(BaseModel):
    pass


class TestEmailRequest(BaseModel):
    to_email: str


class SetRefreshTokenRequest(BaseModel):
    """Direct token injection — useful for initial setup via backend."""
    refresh_token: str
    studio_email: str


# ─── Helpers ──────────────────────────────────────────────────────────────────

def _get_or_create_config(db: Session) -> GmailConfig:
    cfg = db.get(GmailConfig, 1)
    if not cfg:
        cfg = GmailConfig(id=1)
        db.add(cfg)
        db.commit()
        db.refresh(cfg)
    return cfg


# ─── Endpoints ────────────────────────────────────────────────────────────────

@router.get("/status", response_model=GmailStatusOut)
def get_gmail_status(
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    cfg = _get_or_create_config(db)
    return GmailStatusOut(
        is_connected=cfg.is_connected,
        studio_email=cfg.studio_email,
        last_sent_at=cfg.last_sent_at.isoformat() if cfg.last_sent_at else None,
        last_error=cfg.last_error,
        google_client_configured=bool(settings.GOOGLE_CLIENT_ID and settings.GOOGLE_CLIENT_SECRET),
    )


@router.post("/connect")
def connect_gmail(
    data: ConnectGmailRequest,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    """
    Exchange an authorization code for refresh + access tokens.
    The admin runs the Google OAuth flow manually or via our
    /api/admin/gmail/auth-url endpoint, then pastes the code here.
    """
    if not settings.GOOGLE_CLIENT_ID or not settings.GOOGLE_CLIENT_SECRET:
        raise HTTPException(status_code=503, detail="GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET must be set in .env")

    try:
        resp = httpx.post(GOOGLE_TOKEN_URL, data={
            "code": data.authorization_code,
            "client_id": settings.GOOGLE_CLIENT_ID,
            "client_secret": settings.GOOGLE_CLIENT_SECRET,
            "redirect_uri": data.redirect_uri,
            "grant_type": "authorization_code",
        }, timeout=15)
        resp.raise_for_status()
        token_data = resp.json()
    except httpx.RequestError as exc:
        raise HTTPException(status_code=503, detail=f"Failed to reach Google: {exc}")
    except httpx.HTTPStatusError as exc:
        raise HTTPException(status_code=400, detail=f"Google token exchange failed: {exc.response.text}")

    refresh_token = token_data.get("refresh_token")
    access_token = token_data.get("access_token")
    expires_in = token_data.get("expires_in", 3600)

    if not refresh_token:
        raise HTTPException(
            status_code=400,
            detail="No refresh token returned. Ensure access_type=offline and prompt=consent in your OAuth URL."
        )

    # Get the Gmail address for this token
    try:
        profile_resp = httpx.get(
            "https://gmail.googleapis.com/gmail/v1/users/me/profile",
            headers={"Authorization": f"Bearer {access_token}"},
            timeout=10,
        )
        profile_resp.raise_for_status()
        studio_email = profile_resp.json().get("emailAddress", settings.GMAIL_SENDER_EMAIL)
    except Exception:
        studio_email = settings.GMAIL_SENDER_EMAIL

    cfg = _get_or_create_config(db)
    cfg.refresh_token = refresh_token
    cfg.access_token = access_token
    cfg.token_expiry = datetime.now(timezone.utc) + timedelta(seconds=expires_in - 60)
    cfg.studio_email = studio_email
    cfg.is_connected = True
    cfg.last_error = None
    db.commit()

    return {"message": f"Gmail connected successfully as {studio_email}"}


@router.post("/set-token")
def set_refresh_token(
    data: SetRefreshTokenRequest,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    """
    Direct token injection for initial setup.
    Admin pastes refresh token obtained from Google OAuth Playground.
    """
    cfg = _get_or_create_config(db)
    cfg.refresh_token = data.refresh_token
    cfg.studio_email = data.studio_email
    cfg.is_connected = True
    cfg.access_token = None
    cfg.token_expiry = None
    cfg.last_error = None
    db.commit()
    return {"message": f"Refresh token saved for {data.studio_email}"}


@router.delete("/disconnect")
def disconnect_gmail(
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    cfg = _get_or_create_config(db)
    cfg.refresh_token = None
    cfg.access_token = None
    cfg.token_expiry = None
    cfg.is_connected = False
    cfg.last_error = None
    db.commit()
    return {"message": "Gmail disconnected"}


@router.post("/test")
def send_test_email(
    data: TestEmailRequest,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    success = gmail_service.send_test_email(db=db, to_email=data.to_email)
    if not success:
        raise HTTPException(status_code=503, detail="Test email failed. Check Gmail connection status and logs.")
    return {"message": f"Test email sent to {data.to_email}"}


@router.get("/logs")
def get_email_logs(
    limit: int = 50,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    logs = db.execute(
        select(EmailLog).order_by(desc(EmailLog.sent_at)).limit(limit)
    ).scalars().all()
    return [
        {
            "id": log.id,
            "recipient_email": log.recipient_email,
            "subject": log.subject,
            "email_type": log.email_type,
            "status": log.status,
            "enquiry_id": log.enquiry_id,
            "error_message": log.error_message,
            "sent_at": log.sent_at.isoformat() if log.sent_at else None,
        }
        for log in logs
    ]


@router.get("/auth-url")
def get_auth_url(
    redirect_uri: str,
    _: User = Depends(require_admin),
):
    """Generate the Google OAuth consent URL for Gmail setup."""
    if not settings.GOOGLE_CLIENT_ID:
        raise HTTPException(status_code=503, detail="GOOGLE_CLIENT_ID not configured")

    scope = "https://www.googleapis.com/auth/gmail.send"
    url = (
        f"https://accounts.google.com/o/oauth2/v2/auth"
        f"?client_id={settings.GOOGLE_CLIENT_ID}"
        f"&redirect_uri={redirect_uri}"
        f"&response_type=code"
        f"&scope={scope}"
        f"&access_type=offline"
        f"&prompt=consent"
    )
    return {"auth_url": url}
