"""
Gmail API service for Lumen Forge Studios.

All Gmail operations happen server-side only.
Credentials are NEVER exposed to the frontend.

This service:
  1. Loads OAuth2 credentials from the gmail_config DB row
  2. Refreshes access tokens automatically
  3. Sends emails via the Gmail API (gmail.send scope)
  4. Logs every send attempt to email_logs table

If Gmail is not configured, operations gracefully return failure
so the caller can mark the log as 'pending' or 'failed' without
crashing the main request flow.
"""

from __future__ import annotations

import base64
import json
import logging
from datetime import datetime, timezone, timedelta
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from typing import Optional

import httpx
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.gmail_config import GmailConfig
from app.models.email_log import EmailLog

logger = logging.getLogger(__name__)

GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token"


# ─── Token helpers ──────────────────────────────────────────────────────────

def _get_or_create_config(db: Session) -> GmailConfig:
    cfg = db.get(GmailConfig, 1)
    if not cfg:
        cfg = GmailConfig(id=1)
        db.add(cfg)
        db.commit()
        db.refresh(cfg)
    return cfg


def _refresh_access_token(cfg: GmailConfig, db: Session) -> Optional[str]:
    """Exchange the stored refresh_token for a new access_token."""
    if not cfg.refresh_token:
        return None
    try:
        resp = httpx.post(GOOGLE_TOKEN_URL, data={
            "client_id": settings.GOOGLE_CLIENT_ID,
            "client_secret": settings.GOOGLE_CLIENT_SECRET,
            "refresh_token": cfg.refresh_token,
            "grant_type": "refresh_token",
        }, timeout=10)
        resp.raise_for_status()
        token_data = resp.json()
        access_token = token_data.get("access_token")
        expires_in = token_data.get("expires_in", 3600)
        cfg.access_token = access_token
        cfg.token_expiry = datetime.now(timezone.utc) + timedelta(seconds=expires_in - 60)
        db.commit()
        return access_token
    except Exception as exc:
        logger.error("Gmail token refresh failed: %s", exc)
        cfg.last_error = str(exc)
        db.commit()
        return None


def _get_valid_token(cfg: GmailConfig, db: Session) -> Optional[str]:
    """Return a valid access token, refreshing if near expiry."""
    now = datetime.now(timezone.utc)
    if cfg.access_token and cfg.token_expiry and cfg.token_expiry > now:
        return cfg.access_token
    return _refresh_access_token(cfg, db)


# ─── Core send ──────────────────────────────────────────────────────────────

def send_email(
    *,
    db: Session,
    to_email: str,
    subject: str,
    html_body: str,
    text_body: str = "",
    email_type: str = "general",
    enquiry_id: Optional[int] = None,
) -> bool:
    """
    Send an email via Gmail API.
    Returns True on success, False on failure.
    Always writes an EmailLog row.
    """
    log = EmailLog(
        recipient_email=to_email,
        subject=subject,
        email_type=email_type,
        status="pending",
        enquiry_id=enquiry_id,
    )
    db.add(log)
    db.commit()
    db.refresh(log)

    cfg = _get_or_create_config(db)

    if not cfg.is_connected or not cfg.refresh_token:
        log.status = "failed"
        log.error_message = "Gmail not connected — no refresh token stored."
        db.commit()
        logger.warning("Gmail not connected. Email to %s not sent.", to_email)
        return False

    access_token = _get_valid_token(cfg, db)
    if not access_token:
        log.status = "failed"
        log.error_message = "Could not obtain a valid Gmail access token."
        db.commit()
        return False

    # Build MIME message
    msg = MIMEMultipart("alternative")
    sender_email = cfg.studio_email or settings.GMAIL_SENDER_EMAIL
    display_name = settings.STUDIO_EMAIL_DISPLAY_NAME
    msg["From"] = f"{display_name} <{sender_email}>"
    msg["To"] = to_email
    msg["Subject"] = subject
    if text_body:
        msg.attach(MIMEText(text_body, "plain", "utf-8"))
    msg.attach(MIMEText(html_body, "html", "utf-8"))

    raw = base64.urlsafe_b64encode(msg.as_bytes()).decode()

    try:
        resp = httpx.post(
            "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
            headers={"Authorization": f"Bearer {access_token}", "Content-Type": "application/json"},
            content=json.dumps({"raw": raw}),
            timeout=15,
        )
        resp.raise_for_status()
        log.status = "sent"
        cfg.last_sent_at = datetime.now(timezone.utc)
        cfg.last_error = None
        db.commit()
        logger.info("Email sent to %s (type=%s)", to_email, email_type)
        return True
    except Exception as exc:
        err_msg = str(exc)
        log.status = "failed"
        log.error_message = err_msg[:500]
        cfg.last_error = err_msg[:500]
        db.commit()
        logger.error("Gmail send failed to %s: %s", to_email, exc)
        return False


# ─── Branded HTML builder ────────────────────────────────────────────────────

def _base_html(title: str, body_content: str) -> str:
    return f"""<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{title}</title>
  <style>
    body {{ margin:0; padding:0; background:#08080D; font-family:'Inter',sans-serif; color:#E2E8F0; }}
    .container {{ max-width:600px; margin:0 auto; padding:40px 24px; }}
    .header {{ text-align:center; padding-bottom:32px; border-bottom:1px solid #24212D; }}
    .logo-text {{ font-size:22px; font-weight:800; letter-spacing:0.06em; color:#FFFFFF; }}
    .logo-sub {{ font-size:11px; letter-spacing:0.2em; color:#8B5CF6; font-weight:600; }}
    .content {{ padding:32px 0; }}
    .badge {{ display:inline-block; padding:4px 14px; border-radius:999px; font-size:11px; font-weight:700;
               letter-spacing:0.08em; text-transform:uppercase; }}
    .badge-purple {{ background:rgba(112,40,232,0.15); color:#A78BFA; border:1px solid rgba(139,92,246,0.3); }}
    .badge-green {{ background:rgba(34,197,94,0.1); color:#22C55E; border:1px solid rgba(34,197,94,0.25); }}
    .card {{ background:rgba(17,17,24,0.8); border:1px solid #24212D; border-radius:12px; padding:24px; margin:20px 0; }}
    .row {{ display:flex; justify-content:space-between; padding:8px 0; border-bottom:1px solid rgba(255,255,255,0.05); }}
    .row:last-child {{ border-bottom:none; }}
    .label {{ font-size:12px; color:#96939F; font-weight:600; text-transform:uppercase; letter-spacing:0.06em; }}
    .value {{ font-size:13px; color:#E2E8F0; font-weight:500; text-align:right; max-width:60%; word-break:break-word; }}
    .btn {{ display:inline-block; padding:14px 28px; border-radius:10px; background:linear-gradient(135deg,#7028E8,#8B5CF6);
             color:#FFFFFF; font-weight:700; font-size:14px; text-decoration:none; letter-spacing:0.04em; }}
    .footer {{ text-align:center; padding-top:32px; border-top:1px solid #24212D; font-size:11px; color:#64748B; }}
    h1 {{ font-size:24px; font-weight:700; color:#FFFFFF; margin:0 0 8px; }}
    p {{ font-size:14px; line-height:1.7; color:#94A3B8; margin:0 0 16px; }}
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div class="logo-text">LUMEN FORGE</div>
      <div class="logo-sub">STUDIOS</div>
    </div>
    <div class="content">{body_content}</div>
    <div class="footer">
      <p>Lumen Forge Studios · Premium Esports Broadcast &amp; Creative Production</p>
      <p style="margin-top:4px;">This is an automated message — please do not reply directly to this email.</p>
    </div>
  </div>
</body>
</html>"""


# ─── Specific email senders ──────────────────────────────────────────────────

def send_enquiry_notification(*, db: Session, enquiry) -> bool:
    """Send a studio notification about a new enquiry."""
    cfg = _get_or_create_config(db)
    studio_email = cfg.studio_email or settings.GMAIL_SENDER_EMAIL
    if not studio_email:
        return False

    body = _base_html("New Enquiry — Lumen Forge Studios", f"""
    <span class="badge badge-purple">NEW ENQUIRY</span>
    <h1 style="margin-top:16px;">New Client Enquiry Received</h1>
    <p>A new enquiry has been submitted through the Lumen Forge Studios website.</p>
    <div class="card">
      <div class="row"><span class="label">Enquiry ID</span><span class="value">#{enquiry.id}</span></div>
      <div class="row"><span class="label">Name</span><span class="value">{enquiry.name}</span></div>
      <div class="row"><span class="label">Email</span><span class="value">{enquiry.email}</span></div>
      {"<div class='row'><span class='label'>Phone</span><span class='value'>" + (enquiry.phone or "—") + "</span></div>" if hasattr(enquiry, 'phone') else ""}
      <div class="row"><span class="label">Organisation</span><span class="value">{enquiry.organization or '—'}</span></div>
      <div class="row"><span class="label">Service</span><span class="value">{enquiry.service_required or '—'}</span></div>
      <div class="row"><span class="label">Budget</span><span class="value">{enquiry.estimated_budget or '—'}</span></div>
      <div class="row"><span class="label">Message</span><span class="value">{(enquiry.message or '')[:300]}</span></div>
      <div class="row"><span class="label">Submitted</span><span class="value">{enquiry.created_at.strftime('%d %b %Y, %H:%M UTC') if enquiry.created_at else '—'}</span></div>
    </div>
    <p style="text-align:center;margin-top:24px;">
      <a class="btn" href="{settings.BACKEND_URL.replace(':8000', ':5173')}/admin/enquiries">View in Admin Panel</a>
    </p>
    """)
    return send_email(
        db=db,
        to_email=studio_email,
        subject=f"New Enquiry #{enquiry.id} from {enquiry.name} — Lumen Forge Studios",
        html_body=body,
        email_type="enquiry_notification",
        enquiry_id=enquiry.id,
    )


def send_enquiry_acknowledgement(*, db: Session, enquiry) -> bool:
    """Send a confirmation email to the client who submitted an enquiry."""
    body = _base_html("Enquiry Received — Lumen Forge Studios", f"""
    <span class="badge badge-green">ENQUIRY CONFIRMED</span>
    <h1 style="margin-top:16px;">We've received your enquiry!</h1>
    <p>Hi {enquiry.name},</p>
    <p>Thank you for reaching out to Lumen Forge Studios. We've received your enquiry and our team will review it shortly. You can expect a response within 1–2 business days.</p>
    <div class="card">
      <div class="row"><span class="label">Enquiry Reference</span><span class="value">#{enquiry.id}</span></div>
      <div class="row"><span class="label">Service Requested</span><span class="value">{enquiry.service_required or '—'}</span></div>
      <div class="row"><span class="label">Submitted On</span><span class="value">{enquiry.created_at.strftime('%d %b %Y') if enquiry.created_at else '—'}</span></div>
    </div>
    <p>In the meantime, feel free to explore our portfolio and templates:</p>
    <p style="text-align:center;margin-top:24px;">
      <a class="btn" href="{settings.FRONTEND_URL}/portfolio">View Our Work</a>
    </p>
    """)
    return send_email(
        db=db,
        to_email=enquiry.email,
        subject=f"Enquiry Received — Lumen Forge Studios (Ref #{enquiry.id})",
        html_body=body,
        email_type="acknowledgement",
        enquiry_id=enquiry.id,
    )


def send_verification_email(*, db: Session, user, token: str) -> bool:
    verify_url = f"{settings.FRONTEND_URL}/verify-email?token={token}"
    body = _base_html("Verify Your Email — Lumen Forge Studios", f"""
    <h1>Verify your email address</h1>
    <p>Hi {user.name},</p>
    <p>Welcome to Lumen Forge Studios! Please verify your email address by clicking the button below.</p>
    <p style="text-align:center;margin-top:24px;">
      <a class="btn" href="{verify_url}">Verify Email Address</a>
    </p>
    <p style="font-size:12px;color:#64748B;margin-top:16px;">This link expires in 24 hours. If you did not create an account, you can safely ignore this email.</p>
    """)
    return send_email(
        db=db,
        to_email=user.email,
        subject="Verify your email — Lumen Forge Studios",
        html_body=body,
        email_type="verification",
    )


def send_password_reset_email(*, db: Session, user, token: str) -> bool:
    reset_url = f"{settings.FRONTEND_URL}/reset-password?token={token}"
    body = _base_html("Password Reset — Lumen Forge Studios", f"""
    <h1>Reset your password</h1>
    <p>Hi {user.name},</p>
    <p>We received a request to reset the password for your Lumen Forge Studios account. Click the button below to set a new password.</p>
    <p style="text-align:center;margin-top:24px;">
      <a class="btn" href="{reset_url}">Reset Password</a>
    </p>
    <p style="font-size:12px;color:#64748B;margin-top:16px;">This link expires in 1 hour. If you did not request a password reset, please ignore this email — your account remains secure.</p>
    """)
    return send_email(
        db=db,
        to_email=user.email,
        subject="Password Reset Request — Lumen Forge Studios",
        html_body=body,
        email_type="reset",
    )


def send_test_email(*, db: Session, to_email: str) -> bool:
    body = _base_html("Gmail Integration Test — Lumen Forge Studios", """
    <h1>Gmail Integration Working ✓</h1>
    <p>This is a test email confirming that the Gmail API integration for Lumen Forge Studios is active and correctly configured.</p>
    <div class="card">
      <div class="row"><span class="label">Status</span><span class="value" style="color:#22C55E;font-weight:700;">Connected</span></div>
      <div class="row"><span class="label">Test</span><span class="value">Delivery Confirmed</span></div>
    </div>
    <p>The studio is ready to send automated emails for enquiries, notifications, and client communications.</p>
    """)
    return send_email(
        db=db,
        to_email=to_email,
        subject="Gmail Integration Test — Lumen Forge Studios",
        html_body=body,
        email_type="test",
    )
