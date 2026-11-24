from datetime import datetime, timedelta, timezone
from typing import Optional, Any

from jose import JWTError, jwt
from passlib.context import CryptContext
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer

from app.core.config import settings

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login", auto_error=False)


# ---------------------------------------------------------------------------
# Password helpers
# ---------------------------------------------------------------------------

def hash_password(plain: str) -> str:
    return pwd_context.hash(plain)


def verify_password(plain: str, hashed: str) -> bool:
    return pwd_context.verify(plain, hashed)


# ---------------------------------------------------------------------------
# JWT helpers
# ---------------------------------------------------------------------------

def create_access_token(data: dict[str, Any], expires_delta: Optional[timedelta] = None) -> str:
    payload = data.copy()
    expire = datetime.now(timezone.utc) + (
        expires_delta or timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    )
    payload.update({"exp": expire})
    return jwt.encode(payload, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def decode_token(token: str) -> dict[str, Any]:
    try:
        return jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
    except JWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
            headers={"WWW-Authenticate": "Bearer"},
        )


# ---------------------------------------------------------------------------
# FastAPI dependencies
# ---------------------------------------------------------------------------

def get_current_user(token: Optional[str] = Depends(oauth2_scheme)):
    """Return the authenticated user object from the JWT token."""
    if not token:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")

    from sqlalchemy import select
    from app.core.database import SessionLocal
    from app.models.user import User

    payload = decode_token(token)
    user_id: Optional[str] = payload.get("sub")
    if user_id is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token payload")

    with SessionLocal() as db:
        user = db.execute(select(User).where(User.id == int(user_id))).scalar_one_or_none()

    if user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")
    if user.status != "active":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Inactive user")

    return user


def get_optional_current_user(token: Optional[str] = Depends(oauth2_scheme)):
    """Return the authenticated user if token is valid, or None for anonymous visitors."""
    if not token:
        return None
    try:
        from sqlalchemy import select
        from app.core.database import SessionLocal
        from app.models.user import User

        payload = decode_token(token)
        user_id = payload.get("sub")
        if user_id is None:
            return None
        with SessionLocal() as db:
            user = db.execute(select(User).where(User.id == int(user_id))).scalar_one_or_none()
            if user and user.status == "active":
                return user
        return None
    except Exception:
        return None


def get_user_all_roles(user_id: int, base_role: str) -> list[str]:
    """Retrieve all roles assigned to the user combining legacy base role and user_roles table."""
    from sqlalchemy import select
    from app.core.database import SessionLocal
    from app.models.tms import UserRole

    roles = {base_role}
    if base_role == "super_admin":
        roles.update(["owner", "admin", "manager", "event_manager", "organizer"])

    try:
        with SessionLocal() as db:
            user_roles = db.execute(
                select(UserRole.role_name).where(
                    UserRole.user_id == user_id,
                    UserRole.is_active == True,
                )
            ).scalars().all()
            roles.update(user_roles)
    except Exception:
        pass
    return list(roles)


def require_role(*roles: str):
    """Dependency factory that checks whether current_user has one of the required roles across global and assigned roles."""
    def _checker(current_user=Depends(get_current_user)):
        if not current_user:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")
        
        # Super admin always has bypass rights
        if current_user.role == "super_admin":
            return current_user

        all_roles = get_user_all_roles(current_user.id, current_user.role)
        if not any(r in roles for r in all_roles):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Action requires one of the following roles: {', '.join(roles)}",
            )
        return current_user
    return _checker


require_super_admin = require_role("super_admin")
require_admin = require_role("super_admin", "admin", "owner", "manager")
require_organizer = require_role("super_admin", "admin", "owner", "manager", "organizer")
require_editor = require_role("super_admin", "admin", "editor", "manager")
