"""Admin routes — settings, full CRUD, media, stats, enquiry management."""
from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File, Form, status
from sqlalchemy.orm import Session
from sqlalchemy import select, func, delete
from typing import Optional

from app.core.database import get_db
from app.core.security import require_admin, require_editor, require_super_admin
from app.models.site_settings import SiteSettings
from app.models.service import Service
from app.models.template import Template
from app.models.portfolio import PortfolioProject
from app.models.pricing import PricingPackage
from app.models.client_logo import ClientLogo
from app.models.enquiry import Enquiry
from app.models.media import MediaItem
from app.models.user import User
from app.schemas.site_settings import SiteSettingsOut, SiteSettingsUpdate
from app.schemas.service import ServiceCreate, ServiceUpdate, ServiceOut
from app.schemas.template import TemplateCreate, TemplateUpdate, TemplateOut
from app.schemas.portfolio import PortfolioCreate, PortfolioUpdate, PortfolioOut
from app.schemas.pricing import PricingCreate, PricingUpdate, PricingOut
from app.schemas.client_logo import ClientLogoCreate, ClientLogoUpdate, ClientLogoOut
from app.schemas.enquiry import EnquiryPatch, EnquiryOut
from app.schemas.media import MediaItemOut
from app.schemas.user import UserCreate, UserUpdate, UserOut
from app.core.security import hash_password
from app.services.storage import save_upload, delete_file

router = APIRouter(prefix="/admin")


def _apply_patch(obj, patch: dict) -> None:
    for key, val in patch.items():
        if val is not None:
            setattr(obj, key, val)


# ---------------------------------------------------------------------------
# Site Settings
# ---------------------------------------------------------------------------

@router.get("/settings", response_model=SiteSettingsOut)
def admin_get_settings(
    db: Session = Depends(get_db),
    _=Depends(require_editor),
):
    result = db.execute(select(SiteSettings).limit(1))
    s = result.scalar_one_or_none()
    if not s:
        raise HTTPException(status_code=404, detail="Site settings not found")
    return s


@router.put("/settings", response_model=SiteSettingsOut)
def admin_update_settings(
    data: SiteSettingsUpdate,
    db: Session = Depends(get_db),
    _=Depends(require_admin),
):
    result = db.execute(select(SiteSettings).limit(1))
    s = result.scalar_one_or_none()
    if not s:
        s = SiteSettings(**data.model_dump(exclude_unset=True))
        db.add(s)
    else:
        _apply_patch(s, data.model_dump(exclude_unset=True))

    db.commit()
    db.refresh(s)
    return s


# ---------------------------------------------------------------------------
# Services CRUD
# ---------------------------------------------------------------------------

@router.get("/services", response_model=list[ServiceOut])
def admin_list_services(db: Session = Depends(get_db), _=Depends(require_editor)):
    result = db.execute(select(Service).order_by(Service.display_order))
    return result.scalars().all()


@router.post("/services", response_model=ServiceOut, status_code=status.HTTP_201_CREATED)
def admin_create_service(data: ServiceCreate, db: Session = Depends(get_db), _=Depends(require_admin)):
    existing = db.execute(select(Service).where(Service.slug == data.slug)).scalar_one_or_none()
    if existing:
        raise HTTPException(status_code=400, detail="Slug already in use")
    s = Service(**data.model_dump())
    db.add(s)
    db.commit()
    db.refresh(s)
    return s


@router.get("/services/{id}", response_model=ServiceOut)
def admin_get_service(id: int, db: Session = Depends(get_db), _=Depends(require_editor)):
    s = db.get(Service, id)
    if not s:
        raise HTTPException(status_code=404, detail="Service not found")
    return s


@router.put("/services/{id}", response_model=ServiceOut)
def admin_update_service(id: int, data: ServiceUpdate, db: Session = Depends(get_db), _=Depends(require_admin)):
    s = db.get(Service, id)
    if not s:
        raise HTTPException(status_code=404, detail="Service not found")
    _apply_patch(s, data.model_dump(exclude_unset=True))
    db.commit()
    db.refresh(s)
    return s


@router.delete("/services/{id}", status_code=status.HTTP_204_NO_CONTENT)
def admin_delete_service(id: int, db: Session = Depends(get_db), _=Depends(require_admin)):
    s = db.get(Service, id)
    if not s:
        raise HTTPException(status_code=404, detail="Service not found")
    db.delete(s)
    db.commit()


# ---------------------------------------------------------------------------
# Templates CRUD
# ---------------------------------------------------------------------------

@router.get("/templates", response_model=list[TemplateOut])
def admin_list_templates(
    search: Optional[str] = None,
    game: Optional[str] = None,
    status_filter: Optional[str] = Query(None, alias="status"),
    db: Session = Depends(get_db),
    _=Depends(require_editor),
):
    q = select(Template)
    if status_filter:
        q = q.where(Template.status == status_filter)
    if game:
        q = q.where(Template.game == game)
    if search:
        q = q.where(Template.name.ilike(f"%{search}%"))
    q = q.order_by(Template.display_order, Template.created_at.desc())
    result = db.execute(q)
    return result.scalars().all()


@router.post("/templates", response_model=TemplateOut, status_code=status.HTTP_201_CREATED)
def admin_create_template(data: TemplateCreate, db: Session = Depends(get_db), _=Depends(require_admin)):
    existing = db.execute(select(Template).where(Template.slug == data.slug)).scalar_one_or_none()
    if existing:
        raise HTTPException(status_code=400, detail="Slug already in use")
    t = Template(**data.model_dump())
    db.add(t)
    db.commit()
    db.refresh(t)
    return t


@router.get("/templates/{id}", response_model=TemplateOut)
def admin_get_template(id: int, db: Session = Depends(get_db), _=Depends(require_editor)):
    t = db.get(Template, id)
    if not t:
        raise HTTPException(status_code=404, detail="Template not found")
    return t


@router.put("/templates/{id}", response_model=TemplateOut)
def admin_update_template(id: int, data: TemplateUpdate, db: Session = Depends(get_db), _=Depends(require_admin)):
    t = db.get(Template, id)
    if not t:
        raise HTTPException(status_code=404, detail="Template not found")
    _apply_patch(t, data.model_dump(exclude_unset=True))
    db.commit()
    db.refresh(t)
    return t


@router.patch("/templates/{id}/status", response_model=TemplateOut)
def admin_update_template_status(
    id: int,
    status_val: str = Query(..., alias="status"),
    db: Session = Depends(get_db),
    _=Depends(require_admin),
):
    if status_val not in ("draft", "published", "archived"):
        raise HTTPException(status_code=400, detail="Invalid status")
    t = db.get(Template, id)
    if not t:
        raise HTTPException(status_code=404, detail="Template not found")
    t.status = status_val
    db.commit()
    db.refresh(t)
    return t


@router.patch("/templates/{id}/featured", response_model=TemplateOut)
def admin_toggle_template_featured(
    id: int,
    featured: bool = Query(...),
    db: Session = Depends(get_db),
    _=Depends(require_admin),
):
    t = db.get(Template, id)
    if not t:
        raise HTTPException(status_code=404, detail="Template not found")
    t.is_featured = featured
    db.commit()
    db.refresh(t)
    return t


@router.delete("/templates/{id}", status_code=status.HTTP_204_NO_CONTENT)
def admin_delete_template(id: int, db: Session = Depends(get_db), _=Depends(require_admin)):
    t = db.get(Template, id)
    if not t:
        raise HTTPException(status_code=404, detail="Template not found")
    db.delete(t)
    db.commit()


# ---------------------------------------------------------------------------
# Portfolio CRUD
# ---------------------------------------------------------------------------

@router.get("/portfolio", response_model=list[PortfolioOut])
def admin_list_portfolio(
    category: Optional[str] = None,
    search: Optional[str] = None,
    db: Session = Depends(get_db),
    _=Depends(require_editor),
):
    q = select(PortfolioProject)
    if category:
        q = q.where(PortfolioProject.category == category)
    if search:
        q = q.where(PortfolioProject.title.ilike(f"%{search}%"))
    q = q.order_by(PortfolioProject.display_order, PortfolioProject.created_at.desc())
    result = db.execute(q)
    return result.scalars().all()


@router.post("/portfolio", response_model=PortfolioOut, status_code=status.HTTP_201_CREATED)
def admin_create_portfolio(data: PortfolioCreate, db: Session = Depends(get_db), _=Depends(require_admin)):
    existing = db.execute(select(PortfolioProject).where(PortfolioProject.slug == data.slug)).scalar_one_or_none()
    if existing:
        raise HTTPException(status_code=400, detail="Slug already in use")
    p = PortfolioProject(**data.model_dump())
    db.add(p)
    db.commit()
    db.refresh(p)
    return p


@router.get("/portfolio/{id}", response_model=PortfolioOut)
def admin_get_portfolio(id: int, db: Session = Depends(get_db), _=Depends(require_editor)):
    p = db.get(PortfolioProject, id)
    if not p:
        raise HTTPException(status_code=404, detail="Project not found")
    return p


@router.put("/portfolio/{id}", response_model=PortfolioOut)
def admin_update_portfolio(id: int, data: PortfolioUpdate, db: Session = Depends(get_db), _=Depends(require_admin)):
    p = db.get(PortfolioProject, id)
    if not p:
        raise HTTPException(status_code=404, detail="Project not found")
    _apply_patch(p, data.model_dump(exclude_unset=True))
    db.commit()
    db.refresh(p)
    return p


@router.delete("/portfolio/{id}", status_code=status.HTTP_204_NO_CONTENT)
def admin_delete_portfolio(id: int, db: Session = Depends(get_db), _=Depends(require_admin)):
    p = db.get(PortfolioProject, id)
    if not p:
        raise HTTPException(status_code=404, detail="Project not found")
    db.delete(p)
    db.commit()


# ---------------------------------------------------------------------------
# Pricing CRUD
# ---------------------------------------------------------------------------

@router.get("/pricing", response_model=list[PricingOut])
def admin_list_pricing(db: Session = Depends(get_db), _=Depends(require_editor)):
    result = db.execute(select(PricingPackage).order_by(PricingPackage.display_order))
    return result.scalars().all()


@router.post("/pricing", response_model=PricingOut, status_code=status.HTTP_201_CREATED)
def admin_create_pricing(data: PricingCreate, db: Session = Depends(get_db), _=Depends(require_admin)):
    p = PricingPackage(**data.model_dump())
    db.add(p)
    db.commit()
    db.refresh(p)
    return p


@router.put("/pricing/{id}", response_model=PricingOut)
def admin_update_pricing(id: int, data: PricingUpdate, db: Session = Depends(get_db), _=Depends(require_admin)):
    p = db.get(PricingPackage, id)
    if not p:
        raise HTTPException(status_code=404, detail="Pricing package not found")
    _apply_patch(p, data.model_dump(exclude_unset=True))
    db.commit()
    db.refresh(p)
    return p


@router.delete("/pricing/{id}", status_code=status.HTTP_204_NO_CONTENT)
def admin_delete_pricing(id: int, db: Session = Depends(get_db), _=Depends(require_admin)):
    p = db.get(PricingPackage, id)
    if not p:
        raise HTTPException(status_code=404, detail="Pricing package not found")
    db.delete(p)
    db.commit()


# ---------------------------------------------------------------------------
# Client Logos CRUD
# ---------------------------------------------------------------------------

@router.get("/clients", response_model=list[ClientLogoOut])
def admin_list_clients(db: Session = Depends(get_db), _=Depends(require_editor)):
    result = db.execute(select(ClientLogo).order_by(ClientLogo.display_order))
    return result.scalars().all()


@router.post("/clients", response_model=ClientLogoOut, status_code=status.HTTP_201_CREATED)
def admin_create_client(data: ClientLogoCreate, db: Session = Depends(get_db), _=Depends(require_admin)):
    c = ClientLogo(**data.model_dump())
    db.add(c)
    db.commit()
    db.refresh(c)
    return c


@router.put("/clients/{id}", response_model=ClientLogoOut)
def admin_update_client(id: int, data: ClientLogoUpdate, db: Session = Depends(get_db), _=Depends(require_admin)):
    c = db.get(ClientLogo, id)
    if not c:
        raise HTTPException(status_code=404, detail="Client logo not found")
    _apply_patch(c, data.model_dump(exclude_unset=True))
    db.commit()
    db.refresh(c)
    return c


@router.delete("/clients/{id}", status_code=status.HTTP_204_NO_CONTENT)
def admin_delete_client(id: int, db: Session = Depends(get_db), _=Depends(require_admin)):
    c = db.get(ClientLogo, id)
    if not c:
        raise HTTPException(status_code=404, detail="Client logo not found")
    db.delete(c)
    db.commit()


# ---------------------------------------------------------------------------
# Enquiries Management
# ---------------------------------------------------------------------------

@router.get("/enquiries", response_model=list[EnquiryOut])
def admin_list_enquiries(
    status_filter: Optional[str] = Query(None, alias="status"),
    service: Optional[str] = None,
    search: Optional[str] = None,
    db: Session = Depends(get_db),
    _=Depends(require_editor),
):
    q = select(Enquiry)
    if status_filter:
        q = q.where(Enquiry.status == status_filter)
    if service:
        q = q.where(Enquiry.service_required == service)
    if search:
        term = f"%{search}%"
        q = q.where(Enquiry.name.ilike(term) | Enquiry.email.ilike(term) | Enquiry.organization.ilike(term))
    q = q.order_by(Enquiry.created_at.desc())
    result = db.execute(q)
    return result.scalars().all()


@router.get("/enquiries/{id}", response_model=EnquiryOut)
def admin_get_enquiry(id: int, db: Session = Depends(get_db), _=Depends(require_editor)):
    e = db.get(Enquiry, id)
    if not e:
        raise HTTPException(status_code=404, detail="Enquiry not found")
    return e


@router.patch("/enquiries/{id}", response_model=EnquiryOut)
def admin_patch_enquiry(id: int, data: EnquiryPatch, db: Session = Depends(get_db), _=Depends(require_editor)):
    e = db.get(Enquiry, id)
    if not e:
        raise HTTPException(status_code=404, detail="Enquiry not found")
    _apply_patch(e, data.model_dump(exclude_unset=True))
    db.commit()
    db.refresh(e)
    return e


@router.delete("/enquiries/{id}", status_code=status.HTTP_204_NO_CONTENT)
def admin_delete_enquiry(id: int, db: Session = Depends(get_db), _=Depends(require_admin)):
    e = db.get(Enquiry, id)
    if not e:
        raise HTTPException(status_code=404, detail="Enquiry not found")
    db.delete(e)
    db.commit()


# ---------------------------------------------------------------------------
# Media Upload & Library
# ---------------------------------------------------------------------------

@router.post("/media/upload", response_model=MediaItemOut, status_code=status.HTTP_201_CREATED)
async def admin_upload_media(
    file: UploadFile = File(...),
    alt_text: Optional[str] = Form(None),
    db: Session = Depends(get_db),
    _=Depends(require_editor),
):
    saved = await save_upload(file)
    media = MediaItem(
        filename=saved["filename"],
        original_filename=saved["original_filename"],
        file_url=saved["file_url"],
        mime_type=saved["mime_type"],
        file_size_bytes=saved["file_size_bytes"],
        alt_text=alt_text or saved["original_filename"],
    )
    db.add(media)
    db.commit()
    db.refresh(media)
    return media


@router.get("/media", response_model=list[MediaItemOut])
def admin_list_media(
    mime_type: Optional[str] = None,
    db: Session = Depends(get_db),
    _=Depends(require_editor),
):
    q = select(MediaItem)
    if mime_type:
        q = q.where(MediaItem.mime_type.ilike(f"{mime_type}%"))
    q = q.order_by(MediaItem.created_at.desc())
    result = db.execute(q)
    return result.scalars().all()


@router.delete("/media/{id}", status_code=status.HTTP_204_NO_CONTENT)
def admin_delete_media(id: int, db: Session = Depends(get_db), _=Depends(require_admin)):
    item = db.get(MediaItem, id)
    if not item:
        raise HTTPException(status_code=404, detail="Media item not found")
    delete_file(item.filename)
    db.delete(item)
    db.commit()


# ---------------------------------------------------------------------------
# User Management (Super Admin only)
# ---------------------------------------------------------------------------

@router.get("/users", response_model=list[UserOut])
def admin_list_users(db: Session = Depends(get_db), _=Depends(require_super_admin)):
    result = db.execute(select(User).order_by(User.created_at.desc()))
    return result.scalars().all()


@router.post("/users", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def admin_create_user(data: UserCreate, db: Session = Depends(get_db), _=Depends(require_super_admin)):
    existing = db.execute(select(User).where(User.email == data.email)).scalar_one_or_none()
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    user = User(
        email=data.email,
        password_hash=hash_password(data.password),
        name=data.name,
        role=data.role,
        status=data.status,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@router.put("/users/{id}", response_model=UserOut)
def admin_update_user(id: int, data: UserUpdate, db: Session = Depends(get_db), _=Depends(require_super_admin)):
    user = db.get(User, id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    patch = data.model_dump(exclude_unset=True)
    if "password" in patch and patch["password"]:
        patch["password_hash"] = hash_password(patch.pop("password"))
    _apply_patch(user, patch)
    db.commit()
    db.refresh(user)
    return user


@router.delete("/users/{id}", status_code=status.HTTP_204_NO_CONTENT)
def admin_delete_user(id: int, db: Session = Depends(get_db), _=Depends(require_super_admin)):
    user = db.get(User, id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    db.delete(user)
    db.commit()


# ---------------------------------------------------------------------------
# Stats
# ---------------------------------------------------------------------------

@router.get("/stats")
def admin_stats(db: Session = Depends(get_db), _=Depends(require_editor)):
    def count(model, *conditions):
        q = select(func.count()).select_from(model)
        for cond in conditions:
            q = q.where(cond)
        return db.scalar(q) or 0

    enquiry_new = count(Enquiry, Enquiry.status == "new")
    enquiry_contacted = count(Enquiry, Enquiry.status == "contacted")
    enquiry_in_progress = count(Enquiry, Enquiry.status == "in_progress")
    enquiry_completed = count(Enquiry, Enquiry.status == "completed")
    enquiry_archived = count(Enquiry, Enquiry.status == "archived")
    templates_published = count(Template, Template.status == "published")
    portfolio_published = count(PortfolioProject, PortfolioProject.is_published == True)
    active_packages = count(PricingPackage, PricingPackage.is_published == True)
    client_count = count(ClientLogo, ClientLogo.is_active == True)

    return {
        "enquiries": {
            "new": enquiry_new,
            "contacted": enquiry_contacted,
            "in_progress": enquiry_in_progress,
            "completed": enquiry_completed,
            "archived": enquiry_archived,
            "total": enquiry_new + enquiry_contacted + enquiry_in_progress + enquiry_completed + enquiry_archived,
        },
        "templates_published": templates_published,
        "portfolio_published": portfolio_published,
        "active_packages": active_packages,
        "client_logos_count": client_count,
    }
