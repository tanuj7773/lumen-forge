"""
Player profile completeness utilities.
Used to enforce profile completion at tournament/squad registration actions.
Does NOT block general account access or browsing.
"""
import re
from typing import Optional

from app.models.user import User


# Fields required for competitive play
REQUIRED_PLAYER_FIELDS = [
    "phone",
    "country",
    "in_game_name",
    "game_uid",
    "primary_game",
]

FIELD_LABELS = {
    "phone": "Mobile Number",
    "country": "Country",
    "in_game_name": "In-Game Name (IGN)",
    "game_uid": "Game UID",
    "primary_game": "Primary Game",
}

# Basic phone validation: 7–15 digits after stripping formatting chars
_PHONE_RE = re.compile(r"^\+?[\d\s\-\(\)]{7,20}$")
_DIGITS_ONLY_RE = re.compile(r"\d")


def is_valid_phone(phone: Optional[str]) -> bool:
    """
    Validate a phone number for basic format correctness.
    Accepts international formats (with/without country code).
    Minimum 7 digits, maximum 15 digits (ITU E.164).
    """
    if not phone:
        return False
    cleaned = phone.strip()
    if not _PHONE_RE.match(cleaned):
        return False
    digit_count = len(_DIGITS_ONLY_RE.findall(cleaned))
    return 7 <= digit_count <= 15


def normalize_phone(phone: Optional[str]) -> Optional[str]:
    """Strip extra whitespace, keep country code prefix if present."""
    if not phone:
        return None
    return phone.strip()


def get_missing_fields(user: User) -> list[str]:
    """Return list of field keys missing from the player profile."""
    missing = []
    for field in REQUIRED_PLAYER_FIELDS:
        value = getattr(user, field, None)
        if not value or (isinstance(value, str) and not value.strip()):
            missing.append(field)
    return missing


def is_profile_complete(user: User) -> bool:
    """True only if all required player fields are present and phone is valid."""
    if get_missing_fields(user):
        return False
    if not is_valid_phone(user.phone):
        return False
    return True


def get_profile_completion_pct(user: User) -> int:
    """Return 0–100 completion percentage based on required fields."""
    total = len(REQUIRED_PLAYER_FIELDS)
    missing = len(get_missing_fields(user))
    filled = total - missing
    # Phone validity counts separately
    if filled == total and not is_valid_phone(user.phone):
        filled = max(0, filled - 1)
    return int((filled / total) * 100)


def get_profile_status_response(user: User) -> dict:
    """Full profile status dict for the /auth/me/profile-status endpoint."""
    missing_keys = get_missing_fields(user)
    phone_valid = is_valid_phone(user.phone)
    if user.phone and not phone_valid and "phone" not in missing_keys:
        # Phone present but invalid — add synthetic missing signal
        pass  # phone validation failure is surfaced via phone_valid field

    return {
        "complete": is_profile_complete(user),
        "missing": missing_keys,
        "missing_labels": [FIELD_LABELS.get(k, k) for k in missing_keys],
        "completion_pct": get_profile_completion_pct(user),
        "phone_valid": phone_valid,
        "phone_verified": user.phone_verified,
        "fields": {
            "phone": bool(user.phone),
            "country": bool(user.country),
            "state": bool(user.state),
            "city": bool(user.city),
            "in_game_name": bool(user.in_game_name),
            "game_uid": bool(user.game_uid),
            "primary_game": bool(user.primary_game),
        },
    }
