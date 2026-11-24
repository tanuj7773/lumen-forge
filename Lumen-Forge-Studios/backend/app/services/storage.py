"""
File storage service — local disk with Cloudflare R2 / Azure Blob readiness.
Validates mime type and file size, saves to ./storage/, returns public URL.
Strictly disallows active SVG content to prevent XSS.
"""

import os
import uuid
import shutil
import mimetypes
from pathlib import Path
from typing import Optional, Set

from fastapi import UploadFile, HTTPException, status

from app.core.config import settings

# SVG is intentionally excluded to prevent stored XSS attacks
ALLOWED_MIME_PREFIXES = ("image/", "video/", "application/pdf")
ALLOWED_MIME_TYPES = {
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/gif",
    "image/webp",
    "video/mp4",
    "video/webm",
    "video/ogg",
    "video/quicktime",
    "application/pdf",
}


def _storage_dir() -> Path:
    path = Path(settings.STORAGE_LOCAL_DIR)
    path.mkdir(parents=True, exist_ok=True)
    return path


def _ext_from_mime(mime: str, original_filename: Optional[str] = None) -> str:
    if original_filename:
        orig_ext = Path(original_filename).suffix.lower()
        if orig_ext in {".jpg", ".jpeg", ".png", ".gif", ".webp", ".mp4", ".webm", ".ogg", ".mov", ".pdf"}:
            return orig_ext
    mapping = {
        "image/jpeg": ".jpg",
        "image/jpg": ".jpg",
        "image/png": ".png",
        "image/gif": ".gif",
        "image/webp": ".webp",
        "video/mp4": ".mp4",
        "video/webm": ".webm",
        "video/ogg": ".ogv",
        "video/quicktime": ".mov",
        "application/pdf": ".pdf",
    }
    return mapping.get(mime, ".png")


def save_upload_sync(
    file: UploadFile,
    alt_text: Optional[str] = None,
    context: str = "general",
    allowed_types: Optional[Set[str]] = None,
    max_mb: Optional[int] = None,
) -> dict:
    """
    Validate and save an uploaded file synchronously.
    Supports contextual mime restriction and configurable size caps.
    Returns dict: filename, original_filename, file_url, mime_type, file_size_bytes, alt_text
    """
    target_allowed = allowed_types if allowed_types is not None else ALLOWED_MIME_TYPES
    max_bytes = (max_mb * 1024 * 1024) if max_mb is not None else settings.max_upload_bytes

    mime = (file.content_type or "").lower()
    if mime not in target_allowed and file.filename:
        guessed, _ = mimetypes.guess_type(file.filename)
        if guessed and guessed.lower() in target_allowed:
            mime = guessed.lower()

    if mime not in target_allowed:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Unsupported file type: {mime}. Allowed types: {', '.join(sorted(target_allowed))}.",
        )

    # Read content to check size
    if hasattr(file, "file") and hasattr(file.file, "read"):
        try:
            file.file.seek(0)
        except Exception:
            pass
        content = file.file.read()
    else:
        content = file.read()

    if len(content) > max_bytes:
        cap_mb = round(max_bytes / 1024 / 1024, 1)
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File too large ({round(len(content)/1024/1024, 2)} MB). Maximum allowed is {cap_mb} MB.",
        )

    ext = _ext_from_mime(mime, file.filename)
    unique_name = f"{uuid.uuid4().hex}{ext}"
    dest = _storage_dir() / unique_name

    with open(dest, "wb") as f:
        f.write(content)

    file_url = f"/storage/{unique_name}"

    return {
        "filename": unique_name,
        "original_filename": file.filename or unique_name,
        "file_url": file_url,
        "mime_type": mime,
        "file_size_bytes": len(content),
        "alt_text": alt_text,
        "context": context,
    }


async def save_upload(
    file: UploadFile,
    alt_text: Optional[str] = None,
    context: str = "general",
    allowed_types: Optional[Set[str]] = None,
    max_mb: Optional[int] = None,
) -> dict:
    """Async wrapper calling save_upload_sync."""
    return save_upload_sync(
        file=file,
        alt_text=alt_text,
        context=context,
        allowed_types=allowed_types,
        max_mb=max_mb,
    )


def delete_file(filename: str) -> bool:
    """Delete a file from local storage safely without path traversal."""
    safe_name = Path(filename).name
    path = _storage_dir() / safe_name
    if path.exists():
        path.unlink()
        return True
    return False
