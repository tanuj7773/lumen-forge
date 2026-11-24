"""
Lumen Notify — Email Service Adapter
Wraps the existing gmail_service so the notification worker has a clean interface.
Also adds SMTP fallback support (configured via .env SMTP_* vars).

Call flow:
  notify_email_service.send(db, to_email, subject, html_body, text_body, job_id, recipient_id)
  → returns EmailSendResult(accepted, provider, message_ref, error)

The notification core transaction is NEVER rolled back due to email failure.
"""

from __future__ import annotations

import logging
import os
import smtplib
import html as html_module
from dataclasses import dataclass
from datetime import datetime, timezone
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from typing import Optional

from sqlalchemy.orm import Session

from app.models.notification_models import NotificationDeliveryLog

logger = logging.getLogger(__name__)


@dataclass
class EmailSendResult:
    accepted: bool
    provider: str          # "gmail_api" | "smtp" | "none"
    message_ref: Optional[str] = None
    error: Optional[str] = None
    status: str = "failed" # "accepted" | "failed" | "not_configured"


# ─────────────────────────────────────────────────────────
#  Provider selection
# ─────────────────────────────────────────────────────────

def _gmail_configured(db: Session) -> bool:
    """Return True only when Gmail OAuth is fully connected."""
    try:
        from app.models.gmail_config import GmailConfig
        cfg = db.query(GmailConfig).get(1)
        return bool(cfg and cfg.is_connected and cfg.refresh_token)
    except Exception:
        return False


def _smtp_configured() -> bool:
    return bool(os.getenv("SMTP_HOST") and os.getenv("SMTP_USERNAME") and os.getenv("SMTP_PASSWORD"))


# ─────────────────────────────────────────────────────────
#  SMTP provider (uses standard smtplib — no extra deps)
# ─────────────────────────────────────────────────────────

def _send_via_smtp(
    to_email: str,
    subject: str,
    html_body: str,
    text_body: str = "",
) -> EmailSendResult:
    host = os.getenv("SMTP_HOST", "")
    port = int(os.getenv("SMTP_PORT", "587"))
    username = os.getenv("SMTP_USERNAME", "")
    password = os.getenv("SMTP_PASSWORD", "")
    sender_name = os.getenv("STUDIO_EMAIL_DISPLAY_NAME", "Lumen Forge Studios")
    sender_email = os.getenv("SMTP_FROM_EMAIL", username)

    try:
        msg = MIMEMultipart("alternative")
        msg["From"] = f"{sender_name} <{sender_email}>"
        msg["To"] = to_email
        msg["Subject"] = subject
        if text_body:
            msg.attach(MIMEText(text_body, "plain", "utf-8"))
        msg.attach(MIMEText(html_body, "html", "utf-8"))

        with smtplib.SMTP(host, port, timeout=15) as server:
            server.ehlo()
            server.starttls()
            server.login(username, password)
            refused = server.sendmail(sender_email, [to_email], msg.as_string())
            if refused:
                return EmailSendResult(
                    accepted=False, provider="smtp",
                    error=f"Refused recipients: {refused}", status="failed"
                )
        return EmailSendResult(accepted=True, provider="smtp", status="accepted")
    except smtplib.SMTPAuthenticationError as exc:
        return EmailSendResult(accepted=False, provider="smtp", error=f"SMTP auth failed: {exc}", status="failed")
    except smtplib.SMTPConnectError as exc:
        return EmailSendResult(accepted=False, provider="smtp", error=f"SMTP connect error: {exc}", status="failed")
    except smtplib.SMTPRecipientsRefused as exc:
        return EmailSendResult(accepted=False, provider="smtp", error=f"Invalid recipient: {exc}", status="failed")
    except Exception as exc:
        return EmailSendResult(accepted=False, provider="smtp", error=str(exc)[:400], status="failed")


# ─────────────────────────────────────────────────────────
#  Gmail API provider (delegates to existing gmail_service)
# ─────────────────────────────────────────────────────────

def _send_via_gmail(
    db: Session,
    to_email: str,
    subject: str,
    html_body: str,
    text_body: str = "",
) -> EmailSendResult:
    try:
        from app.services.gmail_service import send_email as _gmail_send
        ok = _gmail_send(
            db=db,
            to_email=to_email,
            subject=subject,
            html_body=html_body,
            text_body=text_body,
            email_type="notification",
        )
        if ok:
            return EmailSendResult(accepted=True, provider="gmail_api", status="accepted")
        else:
            return EmailSendResult(accepted=False, provider="gmail_api", error="gmail_service returned False", status="failed")
    except Exception as exc:
        return EmailSendResult(accepted=False, provider="gmail_api", error=str(exc)[:400], status="failed")


# ─────────────────────────────────────────────────────────
#  Template renderer
# ─────────────────────────────────────────────────────────

def render_template(template_body: str, variables: dict) -> str:
    """Safe variable substitution — escapes all user-supplied values."""
    result = template_body
    for key, value in variables.items():
        safe_val = html_module.escape(str(value)) if value is not None else ""
        result = result.replace(f"{{{{{key}}}}}", safe_val)
    return result


def build_branded_html(title: str, body_content: str) -> str:
    """Wrap plain-text or HTML body in Lumen Forge branded email shell."""
    # Escape the title but NOT the body_content (which is already controlled/escaped)
    safe_title = html_module.escape(title)
    return f"""<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{safe_title}</title>
  <style>
    body{{margin:0;padding:0;background:#08080D;font-family:'Inter',sans-serif;color:#E2E8F0}}
    .container{{max-width:600px;margin:0 auto;padding:40px 24px}}
    .header{{text-align:center;padding-bottom:32px;border-bottom:1px solid #24212D}}
    .logo-text{{font-size:22px;font-weight:800;letter-spacing:.06em;color:#FFF}}
    .logo-sub{{font-size:11px;letter-spacing:.2em;color:#8B5CF6;font-weight:600}}
    .content{{padding:32px 0}}
    .btn{{display:inline-block;padding:14px 28px;border-radius:10px;
          background:linear-gradient(135deg,#7028E8,#8B5CF6);color:#FFF;
          font-weight:700;font-size:14px;text-decoration:none;letter-spacing:.04em}}
    .footer{{text-align:center;padding-top:32px;border-top:1px solid #24212D;
             font-size:11px;color:#64748B}}
    h1{{font-size:24px;font-weight:700;color:#FFF;margin:0 0 8px}}
    p{{font-size:14px;line-height:1.7;color:#94A3B8;margin:0 0 16px}}
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div class="logo-text">LUMEN FORGE</div>
      <div class="logo-sub">STUDIOS</div>
    </div>
    <div class="content">
      {body_content}
    </div>
    <div class="footer">
      © Lumen Forge Studios · This is an automated message, please do not reply.
    </div>
  </div>
</body>
</html>"""


# ─────────────────────────────────────────────────────────
#  Main public entry point
# ─────────────────────────────────────────────────────────

def send_notification_email(
    db: Session,
    to_email: str,
    subject: str,
    body_text: str,
    variables: Optional[dict] = None,
    job_id: Optional[int] = None,
    recipient_id: Optional[int] = None,
    attempt_number: int = 1,
) -> EmailSendResult:
    """
    Dispatch a notification email through the best available provider.
    Records a NotificationDeliveryLog row regardless of outcome.
    Does NOT raise — caller must inspect EmailSendResult.accepted.
    """
    # Validate recipient
    if not to_email or "@" not in to_email:
        result = EmailSendResult(
            accepted=False, provider="none",
            error="Invalid recipient email address", status="failed"
        )
        _log_attempt(db, job_id, recipient_id, "email", attempt_number, result)
        return result

    # Apply variable substitution
    rendered_body = render_template(body_text, variables or {})
    rendered_subject = render_template(subject, variables or {})

    # Escape body for HTML (convert newlines to <br>)
    html_body_content = rendered_body.replace("\n", "<br>")
    html_body = build_branded_html(rendered_subject, f"<p>{html_body_content}</p>")

    # Provider selection: Gmail → SMTP → not_configured
    if _gmail_configured(db):
        result = _send_via_gmail(db, to_email, rendered_subject, html_body, rendered_body)
    elif _smtp_configured():
        result = _send_via_smtp(to_email, rendered_subject, html_body, rendered_body)
    else:
        result = EmailSendResult(
            accepted=False, provider="none",
            error="No email provider configured. Set up Gmail OAuth or SMTP_HOST/USERNAME/PASSWORD in .env",
            status="not_configured"
        )

    _log_attempt(db, job_id, recipient_id, "email", attempt_number, result)
    return result


def _log_attempt(
    db: Session,
    job_id: Optional[int],
    recipient_id: Optional[int],
    channel: str,
    attempt_number: int,
    result: EmailSendResult,
) -> None:
    """Write a NotificationDeliveryLog row — never raises."""
    try:
        if job_id is None:
            return
        log = NotificationDeliveryLog(
            job_id=job_id,
            recipient_id=recipient_id,
            channel=channel,
            attempt_number=attempt_number,
            status="success" if result.accepted else result.status,
            # Sanitise provider response — no credentials
            provider_response=f"provider={result.provider} ref={result.message_ref}" if result.message_ref else result.provider,
            error_message=result.error[:500] if result.error else None,
            created_at=datetime.now(timezone.utc),
        )
        db.add(log)
        db.commit()
    except Exception as exc:
        logger.warning("Failed to write delivery log: %s", exc)


def check_provider_status(db: Session) -> dict:
    """Return a sanitised status dict for the admin console. No credentials exposed."""
    gmail_ok = _gmail_configured(db)
    smtp_ok = _smtp_configured()
    active = "gmail_api" if gmail_ok else ("smtp" if smtp_ok else "none")
    return {
        "active_provider": active,
        "gmail_connected": gmail_ok,
        "smtp_configured": smtp_ok,
        "can_send": gmail_ok or smtp_ok,
        "configuration_required": [] if (gmail_ok or smtp_ok) else [
            "Connect Gmail via Admin -> Gmail Settings (OAuth flow), OR",
            "Configure SMTP credentials (host, port, user credentials) in backend/.env"
        ],
    }
