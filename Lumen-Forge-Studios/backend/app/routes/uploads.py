"""
Upload endpoints for Lumen Forge Studios.
Handles team logos, sponsor banners, match pack art, character art, profile pictures,
tournament artwork, org branding, finance documents, and centralized media assets.
"""

from typing import Optional
from datetime import datetime, timezone
from fastapi import APIRouter, UploadFile, File, Form, Depends, HTTPException, status
from sqlalchemy.orm import Session as DBSession
from sqlalchemy import select, desc

from app.core.config import settings
from app.core.database import get_db
from app.core.security import get_current_user
from app.services.storage import save_upload
from app.models import Session as OSession
from app.models.user import User
from app.models.media import MediaAsset
from app.models.tms import Tournament, Organization, Team

router = APIRouter(prefix="/uploads", tags=["Uploads"])


def _make_public_url(filename: str) -> str:
    """Build absolute URL accessible from any host/port."""
    backend = settings.BACKEND_URL.rstrip("/")
    return f"{backend}/storage/{filename}"


def _record_media_asset(
    db: DBSession,
    saved: dict,
    url: str,
    user_id: Optional[int],
    asset_type: str,
    entity_type: Optional[str] = None,
    entity_id: Optional[int] = None,
) -> Optional[MediaAsset]:
    """Records media metadata in the database for tracking and audit."""
    try:
        asset = MediaAsset(
            filename=saved["filename"],
            original_filename=saved.get("original_filename"),
            url=url,
            asset_type=asset_type,
            entity_type=entity_type,
            entity_id=entity_id,
            mime_type=saved.get("mime_type"),
            file_size_bytes=saved.get("file_size_bytes"),
            uploaded_by_user_id=user_id,
            created_at=datetime.now(timezone.utc),
        )
        db.add(asset)
        db.commit()
        db.refresh(asset)
        return asset
    except Exception:
        db.rollback()
        return None


# ── Overlay & Broadcast specific uploads (legacy compatible) ─────────────────

@router.post("/team-logo")
async def upload_team_logo(
    file: UploadFile = File(...),
    session_id: Optional[str] = Form(None),
    team_index: Optional[str] = Form(None),
    db: DBSession = Depends(get_db),
):
    """Upload a team logo for tournament overlay scoreboards."""
    saved = await save_upload(file)
    url = _make_public_url(saved["filename"])

    if session_id and team_index is not None:
        try:
            idx = int(team_index)
            sess = db.query(OSession).filter(OSession.id == session_id).first()
            if sess and sess.team_data:
                team_data = dict(sess.team_data)
                teams = list(team_data.get("teams", []))
                if 0 <= idx < len(teams):
                    teams[idx] = dict(teams[idx])
                    teams[idx]["logo"] = url
                    team_data["teams"] = teams
                    sess.team_data = team_data
                    db.commit()
        except Exception:
            pass

    return {
        "url": url,
        "file_url": url,
        "relative_url": f"/storage/{saved['filename']}",
        "filename": saved["filename"],
        "status": "ok",
    }


@router.post("/match-pack-image")
async def upload_match_pack_image(
    file: UploadFile = File(...),
    session_id: Optional[str] = Form(None),
    slot: Optional[str] = Form(None),
):
    """Upload an image for Match Pack / Valorant Pack overlays."""
    saved = await save_upload(file)
    url = _make_public_url(saved["filename"])
    return {
        "url": url,
        "file_url": url,
        "relative_url": f"/storage/{saved['filename']}",
        "filename": saved["filename"],
        "slot": slot,
        "status": "ok",
    }


@router.post("/character-art")
async def upload_character_art(
    file: UploadFile = File(...),
    session_id: Optional[str] = Form(None),
    slot: Optional[str] = Form(None),
):
    """Upload character splash art or hero bans for Draft/Pick overlays."""
    saved = await save_upload(file)
    url = _make_public_url(saved["filename"])
    return {
        "url": url,
        "file_url": url,
        "relative_url": f"/storage/{saved['filename']}",
        "filename": saved["filename"],
        "slot": slot,
        "status": "ok",
    }


@router.post("/image")
async def upload_general_image(
    file: UploadFile = File(...),
    folder: Optional[str] = Form("general"),
):
    """General image upload for client logos, sponsor banners, site media."""
    saved = await save_upload(file)
    url = _make_public_url(saved["filename"])
    return {
        "url": url,
        "file_url": url,
        "relative_url": f"/storage/{saved['filename']}",
        "filename": saved["filename"],
        "status": "ok",
    }


# ── Chunk 8: Centralized Production Media & Document Uploads ─────────────────

@router.post("/profile-picture")
async def upload_profile_picture(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: DBSession = Depends(get_db),
):
    """Secure user profile picture / avatar upload from desktop or mobile camera."""
    saved = await save_upload(
        file,
        context="profile",
        allowed_types={"image/jpeg", "image/jpg", "image/png", "image/webp"},
        max_mb=5,
    )
    url = _make_public_url(saved["filename"])

    user = db.get(User, current_user.id)
    if user:
        user.avatar_url = url
        db.commit()

    _record_media_asset(db, saved, url, current_user.id, "profile_picture", "user", current_user.id)
    return {
        "status": "ok",
        "url": url,
        "file_url": url,
        "filename": saved["filename"],
        "message": "Profile picture updated successfully.",
    }


@router.post("/tournament-poster")
async def upload_tournament_poster(
    file: UploadFile = File(...),
    tournament_id: Optional[int] = Form(None),
    current_user: User = Depends(get_current_user),
    db: DBSession = Depends(get_db),
):
    """Upload tournament poster artwork (portrait)."""
    saved = await save_upload(
        file,
        context="tournament_poster",
        allowed_types={"image/jpeg", "image/jpg", "image/png", "image/webp"},
        max_mb=10,
    )
    url = _make_public_url(saved["filename"])

    if tournament_id:
        tourney = db.get(Tournament, tournament_id)
        if tourney:
            tourney.poster_url = url
            db.commit()

    _record_media_asset(db, saved, url, current_user.id, "tournament_poster", "tournament", tournament_id)
    return {
        "status": "ok",
        "url": url,
        "file_url": url,
        "filename": saved["filename"],
        "tournament_id": tournament_id,
    }


@router.post("/tournament-banner")
async def upload_tournament_banner(
    file: UploadFile = File(...),
    tournament_id: Optional[int] = Form(None),
    current_user: User = Depends(get_current_user),
    db: DBSession = Depends(get_db),
):
    """Upload tournament banner artwork (landscape)."""
    saved = await save_upload(
        file,
        context="tournament_banner",
        allowed_types={"image/jpeg", "image/jpg", "image/png", "image/webp"},
        max_mb=10,
    )
    url = _make_public_url(saved["filename"])

    if tournament_id:
        tourney = db.get(Tournament, tournament_id)
        if tourney:
            tourney.banner_url = url
            db.commit()

    _record_media_asset(db, saved, url, current_user.id, "tournament_banner", "tournament", tournament_id)
    return {
        "status": "ok",
        "url": url,
        "file_url": url,
        "filename": saved["filename"],
        "tournament_id": tournament_id,
    }


@router.post("/org-logo")
async def upload_org_logo(
    file: UploadFile = File(...),
    org_id: Optional[int] = Form(None),
    current_user: User = Depends(get_current_user),
    db: DBSession = Depends(get_db),
):
    """Upload organization logo."""
    saved = await save_upload(
        file,
        context="org_logo",
        allowed_types={"image/jpeg", "image/jpg", "image/png", "image/webp"},
        max_mb=5,
    )
    url = _make_public_url(saved["filename"])

    if org_id:
        org = db.get(Organization, org_id)
        if org:
            org.logo_url = url
            db.commit()

    _record_media_asset(db, saved, url, current_user.id, "org_logo", "organization", org_id)
    return {
        "status": "ok",
        "url": url,
        "file_url": url,
        "filename": saved["filename"],
        "org_id": org_id,
    }


@router.post("/squad-logo")
async def upload_squad_logo(
    file: UploadFile = File(...),
    team_id: Optional[int] = Form(None),
    current_user: User = Depends(get_current_user),
    db: DBSession = Depends(get_db),
):
    """Upload squad logo with captain authorization check."""
    saved = await save_upload(
        file,
        context="squad_logo",
        allowed_types={"image/jpeg", "image/jpg", "image/png", "image/webp"},
        max_mb=5,
    )
    url = _make_public_url(saved["filename"])

    if team_id:
        team = db.get(Team, team_id)
        if team:
            is_authorized = (
                team.captain_user_id == current_user.id
                or current_user.role in ("super_admin", "admin", "owner")
            )
            if not is_authorized:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Forbidden: Only the squad captain or staff can update squad logo.",
                )
            team.logo_url = url
            db.commit()

    _record_media_asset(db, saved, url, current_user.id, "squad_logo", "team", team_id)
    return {
        "status": "ok",
        "url": url,
        "file_url": url,
        "filename": saved["filename"],
        "team_id": team_id,
    }


@router.post("/finance-document")
async def upload_finance_document(
    file: UploadFile = File(...),
    document_type: Optional[str] = Form("attachment"),
    entity_type: Optional[str] = Form(None),
    entity_id: Optional[int] = Form(None),
    current_user: User = Depends(get_current_user),
    db: DBSession = Depends(get_db),
):
    """Upload finance proof/attachment (PDF, JPEG, PNG). Requires finance or admin role."""
    allowed_roles = {"super_admin", "admin", "owner", "finance_staff"}
    if current_user.role not in allowed_roles:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Forbidden: Financial document uploads require Finance Staff or Owner authorization.",
        )

    saved = await save_upload(
        file,
        context="finance_document",
        allowed_types={"application/pdf", "image/jpeg", "image/jpg", "image/png", "image/webp"},
        max_mb=20,
    )
    url = _make_public_url(saved["filename"])
    _record_media_asset(
        db,
        saved,
        url,
        current_user.id,
        f"finance_{document_type}",
        entity_type,
        entity_id,
    )

    return {
        "status": "ok",
        "url": url,
        "file_url": url,
        "filename": saved["filename"],
        "document_type": document_type,
    }


@router.get("/assets")
async def list_media_assets(
    entity_type: Optional[str] = None,
    entity_id: Optional[int] = None,
    asset_type: Optional[str] = None,
    limit: int = 50,
    current_user: User = Depends(get_current_user),
    db: DBSession = Depends(get_db),
):
    """List uploaded media assets. Users see own assets, Owners/Admins see all."""
    query = select(MediaAsset)
    if current_user.role not in ("super_admin", "admin", "owner"):
        query = query.where(MediaAsset.uploaded_by_user_id == current_user.id)

    if entity_type:
        query = query.where(MediaAsset.entity_type == entity_type)
    if entity_id is not None:
        query = query.where(MediaAsset.entity_id == entity_id)
    if asset_type:
        query = query.where(MediaAsset.asset_type == asset_type)

    assets = db.execute(query.order_by(desc(MediaAsset.created_at)).limit(limit)).scalars().all()
    return {
        "assets": [
            {
                "id": a.id,
                "filename": a.filename,
                "url": a.url,
                "asset_type": a.asset_type,
                "entity_type": a.entity_type,
                "entity_id": a.entity_id,
                "mime_type": a.mime_type,
                "file_size_bytes": a.file_size_bytes,
                "created_at": a.created_at.isoformat() if a.created_at else None,
            }
            for a in assets
        ],
        "count": len(assets),
    }
