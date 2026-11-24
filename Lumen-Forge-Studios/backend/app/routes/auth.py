"""Auth routes — login, register, Google OAuth, password reset, email verification."""
import uuid as _uuid
import secrets
import urllib.parse
import logging
from datetime import datetime, timezone, timedelta
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Request, status, Query, UploadFile, File
from fastapi.responses import RedirectResponse, HTMLResponse
from sqlalchemy.orm import Session
from sqlalchemy import select, update
from pydantic import BaseModel, EmailStr
import httpx

from app.core.database import get_db
from app.core.security import verify_password, create_access_token, get_current_user, hash_password, get_user_all_roles
from app.core.config import settings
from app.core.profile_utils import get_profile_status_response, is_valid_phone, normalize_phone
from app.models.user import User, UserSession
from app.models.tms import Team, TeamRoster, Tournament, TournamentRegistration
from app.schemas.user import TokenResponse, UserOut, UserSessionOut
from app.services import gmail_service
from app.services.storage import save_upload

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/auth")

def user_to_out(user: User) -> UserOut:
    out = UserOut.model_validate(user)
    out.roles = get_user_all_roles(user.id, user.role)
    return out

GOOGLE_USERINFO_URL = "https://www.googleapis.com/oauth2/v3/userinfo"
GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token"


# ─── Request schemas ─────────────────────────────────────────────────────────

class LoginJSONRequest(BaseModel):
    email: Optional[str] = None
    username: Optional[str] = None
    password: str


class RegisterRequest(BaseModel):
    name: str
    email: str
    password: str
    phone: Optional[str] = None


class GoogleAuthRequest(BaseModel):
    """Frontend sends the Google ID token (credential) after Google Sign-In."""
    credential: str  # Google JWT ID token


class ForgotPasswordRequest(BaseModel):
    email: str


class ResetPasswordRequest(BaseModel):
    token: str
    password: str


# ─── Register ────────────────────────────────────────────────────────────────

@router.post("/register", response_model=TokenResponse)
async def register(
    data: RegisterRequest,
    db: Session = Depends(get_db),
):
    existing = db.execute(select(User).where(User.email == data.email.lower().strip())).scalar_one_or_none()
    if existing:
        raise HTTPException(status_code=400, detail="An account with this email already exists")

    clean_name = data.name.strip()
    encoded_name = urllib.parse.quote(clean_name)
    default_avatar = f"https://api.dicebear.com/7.x/initials/svg?seed={encoded_name}&backgroundColor=7028e8,8b5cf6"

    new_user = User(
        name=clean_name,
        email=data.email.lower().strip(),
        phone=data.phone.strip() if data.phone else None,
        password_hash=hash_password(data.password),
        role="client",
        status="active",
        is_guest=False,
        auth_provider="email",
        avatar_url=default_avatar,
        email_verified=False,
    )

    # Generate email verification token
    verify_token = secrets.token_urlsafe(32)
    new_user.email_verification_token = verify_token
    new_user.email_verification_expires = datetime.now(timezone.utc) + timedelta(
        minutes=settings.VERIFY_TOKEN_EXPIRE_MINUTES
    )

    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    # Send verification email (non-blocking — don't fail registration if email fails)
    try:
        gmail_service.send_verification_email(db=db, user=new_user, token=verify_token)
    except Exception:
        pass  # Email failure doesn't block account creation

    token = create_access_token({"sub": str(new_user.id), "role": new_user.role})
    return {"access_token": token, "token_type": "bearer", "user": user_to_out(new_user)}


# ─── Guest (Disabled) ─────────────────────────────────────────────────────────

@router.post("/guest")
async def guest_login():
    """Guest login is completely removed from Lumen Forge Studios."""
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Guest login has been removed. Please sign in with an account or Google.",
    )


# ─── Login ────────────────────────────────────────────────────────────────────

@router.post("/login", response_model=TokenResponse)
async def login(
    request: Request,
    db: Session = Depends(get_db),
):
    content_type = request.headers.get("content-type", "")
    username = ""
    password = ""

    if "application/json" in content_type:
        body = await request.json()
        username = body.get("email") or body.get("username", "")
        password = body.get("password", "")
    else:
        form = await request.form()
        username = str(form.get("username", "")) or str(form.get("email", ""))
        password = str(form.get("password", ""))

    result = db.execute(select(User).where(User.email == username))
    user = result.scalar_one_or_none()

    if not user or not verify_password(password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    if user.status != "active":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account is inactive")

    # Record login audit & session
    user.last_login_at = datetime.now(timezone.utc)
    if request.client:
        user.last_login_ip = request.client.host
    device_str = request.headers.get("user-agent", "Browser Session")[:250]
    new_session = UserSession(
        user_id=user.id,
        device_info=device_str,
        ip_address=user.last_login_ip,
        last_active=datetime.now(timezone.utc),
        is_revoked=False,
    )
    db.add(new_session)
    db.commit()
    db.refresh(user)

    token = create_access_token({"sub": str(user.id), "role": user.role})
    return {"access_token": token, "token_type": "bearer", "user": user_to_out(user)}


# ─── Google OAuth ─────────────────────────────────────────────────────────────

@router.post("/google", response_model=TokenResponse)
async def google_auth(
    data: GoogleAuthRequest,
    db: Session = Depends(get_db),
):
    """
    Verify a Google ID token (credential) sent from the frontend after
    the user completes the Google Sign-In flow.
    
    The token is verified against Google's tokeninfo endpoint.
    Never trust client-submitted roles or user data.
    """
    if not settings.GOOGLE_CLIENT_ID:
        raise HTTPException(
            status_code=503,
            detail="Google Sign-In is not configured on this server."
        )

    # Verify the Google ID token server-side
    try:
        resp = httpx.get(
            "https://oauth2.googleapis.com/tokeninfo",
            params={"id_token": data.credential},
            timeout=10,
        )
        if resp.status_code != 200:
            raise HTTPException(status_code=401, detail="Invalid Google credentials")
        payload = resp.json()
    except httpx.RequestError:
        raise HTTPException(status_code=503, detail="Could not reach Google verification service")

    # Validate the audience matches our client ID
    aud = payload.get("aud", "")
    if aud != settings.GOOGLE_CLIENT_ID:
        raise HTTPException(status_code=401, detail="Google token audience mismatch")

    google_id = payload.get("sub")
    email = payload.get("email", "").lower().strip()
    name = payload.get("name") or email.split("@")[0]
    avatar_url = payload.get("picture")
    email_verified = payload.get("email_verified") == "true"

    if not google_id or not email:
        raise HTTPException(status_code=400, detail="Incomplete Google profile data")

    # Find or create the user — NEVER escalate role from Google data
    user = db.execute(select(User).where(User.google_id == google_id)).scalar_one_or_none()

    if not user:
        # Check if an account with this email already exists (email/password user)
        user = db.execute(select(User).where(User.email == email)).scalar_one_or_none()
        if user:
            # Link Google to existing account
            user.google_id = google_id
            user.auth_provider = "google"
            if avatar_url and not user.avatar_url:
                user.avatar_url = avatar_url
            if email_verified:
                user.email_verified = True
        else:
            # New user via Google
            user = User(
                name=name,
                email=email,
                password_hash=hash_password(_uuid.uuid4().hex),  # random unusable password
                role="client",  # ALWAYS client — never trust Google for role
                status="active",
                is_guest=False,
                auth_provider="google",
                google_id=google_id,
                avatar_url=avatar_url,
                email_verified=email_verified,
            )
            db.add(user)

    db.commit()
    db.refresh(user)

    if user.status != "active":
        raise HTTPException(status_code=403, detail="Account is inactive")

    token = create_access_token({"sub": str(user.id), "role": user.role})
    return {"access_token": token, "token_type": "bearer", "user": user_to_out(user)}


@router.get("/google/login")
async def google_login(redirect_to: Optional[str] = Query(None)):
    """
    Redirect visitor to Google's official OAuth 2.0 authorization screen.
    Keeps client secret securely on the server.
    """
    if not settings.GOOGLE_CLIENT_ID:
        raise HTTPException(
            status_code=503,
            detail="Google Sign-In is not configured on this server."
        )

    frontend_base = redirect_to or settings.FRONTEND_URL or "http://localhost:5174"
    state = frontend_base.rstrip("/")

    params = {
        "client_id": settings.GOOGLE_CLIENT_ID,
        "redirect_uri": settings.GOOGLE_REDIRECT_URI,
        "response_type": "code",
        "scope": "openid email profile",
        "access_type": "offline",
        "prompt": "select_account",
        "state": state,
    }
    auth_url = f"https://accounts.google.com/o/oauth2/v2/auth?{urllib.parse.urlencode(params)}"
    return RedirectResponse(url=auth_url)


@router.get("/google/callback")
async def google_callback(
    code: Optional[str] = Query(None),
    state: Optional[str] = Query(None),
    error: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    """
    Handles Google OAuth 2.0 callback with authorization code.
    Exchanges code for tokens, verifies profile securely, links or creates client account,
    and redirects the authenticated visitor to frontend with their JWT.
    """
    frontend_url = state or settings.FRONTEND_URL or "http://localhost:5174"
    frontend_url = frontend_url.rstrip("/")

    if error or not code:
        err_msg = error or "google_auth_cancelled"
        logger.warning("Google OAuth callback error: %s", err_msg)
        return RedirectResponse(url=f"{frontend_url}/login?error={urllib.parse.quote(err_msg)}")

    if not settings.GOOGLE_CLIENT_ID or not settings.GOOGLE_CLIENT_SECRET:
        logger.error("Missing Google OAuth credentials in backend settings.")
        return RedirectResponse(url=f"{frontend_url}/login?error=oauth_configuration_missing")

    # 1. Exchange authorization code for tokens securely on backend
    token_payload = {
        "code": code,
        "client_id": settings.GOOGLE_CLIENT_ID,
        "client_secret": settings.GOOGLE_CLIENT_SECRET,
        "redirect_uri": settings.GOOGLE_REDIRECT_URI,
        "grant_type": "authorization_code",
    }

    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            token_resp = await client.post(GOOGLE_TOKEN_URL, data=token_payload)
            if token_resp.status_code != 200:
                logger.error("Google token exchange failed: %d %s", token_resp.status_code, token_resp.text)
                return RedirectResponse(url=f"{frontend_url}/login?error=token_exchange_failed")

            token_data = token_resp.json()
            access_token = token_data.get("access_token")
            if not access_token:
                logger.error("No access_token returned by Google.")
                return RedirectResponse(url=f"{frontend_url}/login?error=invalid_token_response")

            # 2. Retrieve verified user profile from Google UserInfo API
            userinfo_resp = await client.get(
                GOOGLE_USERINFO_URL,
                headers={"Authorization": f"Bearer {access_token}"},
            )
            if userinfo_resp.status_code != 200:
                logger.error("Google userinfo fetch failed: %d %s", userinfo_resp.status_code, userinfo_resp.text)
                return RedirectResponse(url=f"{frontend_url}/login?error=userinfo_failed")

            userinfo = userinfo_resp.json()

    except Exception as exc:
        logger.error("Exception during Google OAuth callback: %s", exc)
        return RedirectResponse(url=f"{frontend_url}/login?error=oauth_network_error")

    google_id = userinfo.get("sub")
    email = (userinfo.get("email") or "").lower().strip()
    name = (userinfo.get("name") or "").strip() or email.split("@")[0]
    avatar_url = userinfo.get("picture")
    email_verified = userinfo.get("email_verified") is True

    if not google_id or not email:
        logger.error("Google userinfo missing id or email: %s", userinfo)
        return RedirectResponse(url=f"{frontend_url}/login?error=incomplete_google_profile")

    # 3. Check for existing user by google_id
    user = db.execute(select(User).where(User.google_id == google_id)).scalar_one_or_none()

    if not user:
        # Check if an account already exists with this verified email
        user = db.execute(select(User).where(User.email == email)).scalar_one_or_none()
        default_pic = f"https://api.dicebear.com/7.x/initials/svg?seed={urllib.parse.quote(name)}&backgroundColor=7028e8,8b5cf6"
        resolved_avatar = avatar_url or default_pic
        if user:
            # Secure account linking — link Google identity to existing record
            user.google_id = google_id
            user.auth_provider = "google"
            if not user.avatar_url:
                user.avatar_url = resolved_avatar
            if email_verified:
                user.email_verified = True
        else:
            # Create a brand new client account (role is ALWAYS client — never escalated)
            user = User(
                name=name,
                email=email,
                password_hash=hash_password(_uuid.uuid4().hex),
                role="client",
                status="active",
                is_guest=False,
                auth_provider="google",
                google_id=google_id,
                avatar_url=resolved_avatar,
                email_verified=email_verified,
            )
            db.add(user)

    db.commit()
    db.refresh(user)

    if user.status != "active":
        return RedirectResponse(url=f"{frontend_url}/login?error=account_inactive")

    # 4. Generate application JWT access token
    app_jwt = create_access_token({"sub": str(user.id), "role": user.role})

    # 5. Redirect user to frontend callback processor with token
    redirect_target = f"{frontend_url}/auth/callback?token={app_jwt}"
    return RedirectResponse(url=redirect_target)


# ─── Email Verification ──────────────────────────────────────────────────────

@router.get("/verify-email")
def verify_email(
    token: str = Query(...),
    db: Session = Depends(get_db),
):
    user = db.execute(
        select(User).where(User.email_verification_token == token)
    ).scalar_one_or_none()

    if not user:
        raise HTTPException(status_code=400, detail="Invalid or expired verification link")

    if user.email_verification_expires and user.email_verification_expires < datetime.now(timezone.utc):
        raise HTTPException(status_code=400, detail="Verification link has expired. Please request a new one.")

    user.email_verified = True
    user.email_verification_token = None
    user.email_verification_expires = None
    db.commit()
    return {"message": "Email verified successfully"}


@router.post("/resend-verification")
def resend_verification(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.email_verified:
        return {"message": "Email is already verified"}

    verify_token = secrets.token_urlsafe(32)
    current_user.email_verification_token = verify_token
    current_user.email_verification_expires = datetime.now(timezone.utc) + timedelta(
        minutes=settings.VERIFY_TOKEN_EXPIRE_MINUTES
    )
    db.commit()
    db.refresh(current_user)

    gmail_service.send_verification_email(db=db, user=current_user, token=verify_token)
    return {"message": "Verification email sent"}


# ─── Password Reset ──────────────────────────────────────────────────────────

@router.post("/forgot-password")
def forgot_password(
    data: ForgotPasswordRequest,
    db: Session = Depends(get_db),
):
    """Generate a password reset token and send a reset email."""
    user = db.execute(
        select(User).where(User.email == data.email.lower().strip())
    ).scalar_one_or_none()

    # Always return 200 to prevent user enumeration
    if not user or user.auth_provider == "google":
        return {"message": "If that email is registered, a reset link has been sent."}

    reset_token = secrets.token_urlsafe(32)
    user.password_reset_token = reset_token
    user.password_reset_expires = datetime.now(timezone.utc) + timedelta(
        minutes=settings.RESET_TOKEN_EXPIRE_MINUTES
    )
    db.commit()
    db.refresh(user)

    gmail_service.send_password_reset_email(db=db, user=user, token=reset_token)
    return {"message": "If that email is registered, a reset link has been sent."}


@router.post("/reset-password")
def reset_password(
    data: ResetPasswordRequest,
    db: Session = Depends(get_db),
):
    if not data.token or len(data.password) < 6:
        raise HTTPException(status_code=400, detail="Invalid request")

    user = db.execute(
        select(User).where(User.password_reset_token == data.token)
    ).scalar_one_or_none()

    if not user:
        raise HTTPException(status_code=400, detail="Invalid or expired reset token")

    if user.password_reset_expires and user.password_reset_expires < datetime.now(timezone.utc):
        raise HTTPException(status_code=400, detail="Reset link has expired. Please request a new one.")

    user.password_hash = hash_password(data.password)
    user.password_reset_token = None
    user.password_reset_expires = None
    db.commit()
    return {"message": "Password updated successfully"}


# ─── Me & Profile ──────────────────────────────────────────────────────────

class ProfileUpdateRequest(BaseModel):
    name: Optional[str] = None
    phone: Optional[str] = None
    avatar_url: Optional[str] = None
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    display_name: Optional[str] = None
    country: Optional[str] = None
    state: Optional[str] = None
    city: Optional[str] = None
    discord_id: Optional[str] = None
    preferred_language: Optional[str] = None
    in_game_name: Optional[str] = None
    game_uid: Optional[str] = None
    primary_game: Optional[str] = None
    preferred_role: Optional[str] = None
    gaming_profile_links: Optional[str] = None
    notification_preferences: Optional[str] = None

    model_config = {"extra": "forbid"}


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str


@router.get("/me", response_model=UserOut)
def me(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not current_user:
        raise HTTPException(status_code=401, detail="Not authenticated")

    db_user = db.execute(select(User).where(User.id == current_user.id)).scalar_one_or_none()
    if not db_user:
        raise HTTPException(status_code=404, detail="User not found")

    if not db_user.avatar_url:
        encoded_name = urllib.parse.quote(db_user.name or "User")
        db_user.avatar_url = f"https://api.dicebear.com/7.x/initials/svg?seed={encoded_name}&backgroundColor=7028e8,8b5cf6"
        db.commit()
        db.refresh(db_user)
    return user_to_out(db_user)


@router.put("/me", response_model=UserOut)
def update_profile(
    data: ProfileUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Update personal and esports profile details for authenticated user."""
    if not current_user:
        raise HTTPException(status_code=401, detail="Not authenticated")

    db_user = db.execute(select(User).where(User.id == current_user.id)).scalar_one_or_none()
    if not db_user:
        raise HTTPException(status_code=404, detail="User not found")

    # Explicit allowed editable fields — prevent privilege escalation
    ALLOWED_FIELDS = {
        "name", "phone", "avatar_url", "first_name", "last_name", "display_name",
        "country", "state", "city", "discord_id", "preferred_language",
        "in_game_name", "game_uid", "primary_game", "preferred_role",
        "gaming_profile_links", "notification_preferences"
    }

    update_fields = data.model_dump(exclude_unset=True)
    for field, val in update_fields.items():
        if field in ALLOWED_FIELDS and hasattr(db_user, field):
            # If changing phone and phone was verified, reset verification
            if field == "phone" and val != db_user.phone and db_user.phone_verified:
                db_user.phone_verified = False
            # Validate and normalize phone number
            if field == "phone" and val is not None:
                normalized = normalize_phone(val)
                if normalized and not is_valid_phone(normalized):
                    raise HTTPException(
                        status_code=422,
                        detail="Invalid phone number. Please enter a valid mobile number with country code (7–15 digits)."
                    )
                val = normalized
                # Mark phone as unverified when changed (OTP not implemented)
                db_user.phone_verified = False
            setattr(db_user, field, val)

    # Sync composite name if first/last provided
    if data.first_name or data.last_name:
        parts = [p.strip() for p in (data.first_name, data.last_name) if p and p.strip()]
        if parts:
            db_user.name = " ".join(parts)

    db_user.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(db_user)
    return user_to_out(db_user)


@router.post("/avatar")
@router.post("/upload-avatar")
async def upload_avatar(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Securely upload and assign user avatar image.
    Validates mime type and file size, stores file in secure storage, and persists on user record.
    """
    if not current_user:
        raise HTTPException(status_code=401, detail="Not authenticated")

    saved = await save_upload(file)
    backend_url = settings.BACKEND_URL.rstrip("/")
    public_url = f"{backend_url}/storage/{saved['filename']}"

    db_user = db.execute(select(User).where(User.id == current_user.id)).scalar_one_or_none()
    if not db_user:
        raise HTTPException(status_code=404, detail="User not found")

    db_user.avatar_url = public_url
    db_user.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(db_user)

    return {
        "status": "ok",
        "avatar_url": public_url,
        "filename": saved["filename"],
        "user": user_to_out(db_user),
    }


# ─── Profile Completion Status ─────────────────────────────────────────────

@router.get("/me/profile-status")
def get_profile_status(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Returns player profile completeness information.
    Used by frontend to show profile completion banners and block
    squad/tournament registration when required fields are missing.
    """
    db_user = db.execute(select(User).where(User.id == current_user.id)).scalar_one_or_none()
    if not db_user:
        raise HTTPException(status_code=404, detail="User not found")
    return get_profile_status_response(db_user)


@router.post("/change-password")
def change_password(
    data: ChangePasswordRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Change account password for authenticated user."""
    if not current_user:
        raise HTTPException(status_code=401, detail="Not authenticated")

    db_user = db.execute(select(User).where(User.id == current_user.id)).scalar_one_or_none()
    if not db_user:
        raise HTTPException(status_code=404, detail="User not found")

    if not verify_password(data.current_password, db_user.password_hash):
        raise HTTPException(status_code=400, detail="Current password is incorrect")

    if len(data.new_password) < 8:
        raise HTTPException(status_code=400, detail="New password must be at least 8 characters long")

    db_user.password_hash = hash_password(data.new_password)
    db_user.updated_at = datetime.now(timezone.utc)
    db.commit()
    return {"message": "Password changed successfully"}


@router.post("/request-account-deletion")
def request_account_deletion(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Flags the authenticated account for deletion subject to retention requirements."""
    if not current_user:
        raise HTTPException(status_code=401, detail="Not authenticated")

    db_user = db.execute(select(User).where(User.id == current_user.id)).scalar_one_or_none()
    if not db_user:
        raise HTTPException(status_code=404, detail="User not found")

    db_user.account_deletion_requested = True
    db_user.account_deletion_requested_at = datetime.now(timezone.utc)
    db.commit()
    return {"message": "Account deletion request submitted. Your data will be processed per data retention policies."}


@router.get("/sessions")
def list_active_sessions(
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """List active device sessions for the authenticated user."""
    if not current_user:
        raise HTTPException(status_code=401, detail="Not authenticated")

    sessions = db.execute(
        select(UserSession)
        .where(UserSession.user_id == current_user.id, UserSession.is_revoked == False)
        .order_by(UserSession.last_active.desc())
    ).scalars().all()

    current_ip = request.client.host if request.client else "127.0.0.1"
    current_device = request.headers.get("user-agent", "Active Browser Session")[:200]

    return {
        "current_session": {
            "ip_address": current_ip,
            "device_info": current_device,
            "last_active": current_user.last_login_at or datetime.now(timezone.utc),
        },
        "sessions": [
            {
                "id": s.id,
                "device_info": s.device_info or "Web Browser",
                "ip_address": s.ip_address or "127.0.0.1",
                "last_active": s.last_active,
                "created_at": s.created_at,
            }
            for s in sessions
        ],
    }


@router.post("/revoke-sessions")
def revoke_all_sessions(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Revoke all active sessions for the user."""
    if not current_user:
        raise HTTPException(status_code=401, detail="Not authenticated")

    db.execute(
        update(UserSession)
        .where(UserSession.user_id == current_user.id)
        .values(is_revoked=True)
    )
    db.commit()
    return {"message": "All other sessions revoked successfully"}


@router.get("/me/player-history")
def get_player_history(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Retrieves real tournament participation history and team affiliations for the authenticated user.
    Zero fabricated statistics — derives strictly from TournamentRegistration and Team rosters.
    """
    if not current_user:
        raise HTTPException(status_code=401, detail="Not authenticated")

    # 1. Find all teams user is part of (as captain or roster member)
    captain_teams = db.execute(select(Team).where(Team.captain_id == current_user.id)).scalars().all()
    roster_teams = db.execute(
        select(Team)
        .join(TeamRoster, TeamRoster.team_id == Team.id)
        .where(TeamRoster.user_id == current_user.id)
    ).scalars().all()

    all_teams = {t.id: t for t in (captain_teams + roster_teams)}
    if not all_teams:
        return {
            "tournaments": [],
            "stats": {"total_tournaments": 0, "registered_teams": 0, "confirmed_slots": 0},
            "primary_squad": None,
        }

    team_ids = list(all_teams.keys())
    primary_squad = next(iter(all_teams.values()), None)

    # 2. Query tournament registrations
    regs = db.execute(
        select(TournamentRegistration, Tournament)
        .join(Tournament, Tournament.id == TournamentRegistration.tournament_id)
        .where(TournamentRegistration.team_id.in_(team_ids))
        .order_by(TournamentRegistration.created_at.desc())
    ).all()

    history = []
    for reg, tourney in regs:
        tm = all_teams.get(reg.team_id)
        history.append({
            "registration_id": reg.id,
            "tournament_id": tourney.id,
            "tournament_title": tourney.title,
            "tournament_slug": tourney.slug,
            "game": tourney.game,
            "format": tourney.format,
            "prize_pool": tourney.prize_pool,
            "status": tourney.status,
            "team_name": tm.name if tm else "Squad",
            "team_tag": tm.tag if tm else "",
            "slot_number": reg.slot_number,
            "registration_status": reg.status,
            "registered_at": reg.created_at,
        })

    return {
        "tournaments": history,
        "stats": {
            "total_tournaments": len(history),
            "registered_teams": len(team_ids),
            "confirmed_slots": sum(1 for h in history if h["registration_status"] == "confirmed"),
        },
        "primary_squad": {
            "id": primary_squad.id,
            "name": primary_squad.name,
            "tag": primary_squad.tag,
            "game": primary_squad.game,
            "logo_url": primary_squad.logo_url,
            "is_captain": primary_squad.captain_id == current_user.id,
        } if primary_squad else None,
    }
