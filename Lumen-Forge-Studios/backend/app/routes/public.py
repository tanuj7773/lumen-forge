"""Public routes — no authentication required."""
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from sqlalchemy import select, func, or_
from datetime import datetime, timedelta, timezone

from app.core.database import get_db
from app.services import gmail_service
from app.models.site_settings import SiteSettings
from app.models.service import Service
from app.models.template import Template
from app.models.portfolio import PortfolioProject
from app.models.pricing import PricingPackage
from app.models.client_logo import ClientLogo
from app.models.enquiry import Enquiry
from app.schemas.site_settings import SiteSettingsOut
from app.schemas.service import ServiceOut
from app.schemas.template import TemplateOut
from app.schemas.portfolio import PortfolioOut
from app.schemas.pricing import PricingOut
from app.schemas.client_logo import ClientLogoOut
from app.schemas.enquiry import EnquiryCreate, EnquiryOut

router = APIRouter()


# ---------------------------------------------------------------------------
# Settings
# ---------------------------------------------------------------------------

@router.get("/settings", response_model=SiteSettingsOut)
def get_settings(db: Session = Depends(get_db)):
    result = db.execute(select(SiteSettings).limit(1))
    settings = result.scalar_one_or_none()
    if not settings:
        raise HTTPException(status_code=404, detail="Site settings not found")
    return settings


# ---------------------------------------------------------------------------
# Services
# ---------------------------------------------------------------------------

@router.get("/services", response_model=list[ServiceOut])
def list_services(db: Session = Depends(get_db)):
    result = db.execute(
        select(Service).where(Service.is_published == True).order_by(Service.display_order)
    )
    return result.scalars().all()

# ---------------------------------------------------------------------------
# Templates
# ---------------------------------------------------------------------------

@router.get("/templates")
def list_templates(
    search: str | None = None,
    game: str | None = None,
    featured: bool | None = None,
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    if not isinstance(page, int):
        page = 1
    if not isinstance(limit, int):
        limit = 20
    q = select(Template).where(Template.status == "published")
    if game:
        if game.lower() == "other":
            q = q.where(
                ~Template.game.ilike("%BGMI%"),
                ~Template.game.ilike("%Free Fire%"),
                ~Template.game.ilike("%Valorant%"),
            )
        else:
            q = q.where(Template.game.ilike(f"%{game}%"))
    if featured is not None:
        q = q.where(Template.is_featured == featured)
    if search:
        term = f"%{search}%"
        q = q.where(
            or_(
                Template.name.ilike(term),
                Template.short_desc.ilike(term),
                Template.full_desc.ilike(term),
            )
        )

    # Count total
    count_q = select(func.count()).select_from(q.subquery())
    total = db.scalar(count_q)

    # Paginate
    q = q.order_by(Template.is_featured.desc(), Template.display_order, Template.created_at.desc())
    q = q.offset((page - 1) * limit).limit(limit)
    items = db.execute(q).scalars().all()

    return {
        "items": [TemplateOut.model_validate(t) for t in items],
        "total": total,
        "page": page,
        "limit": limit,
    }


@router.get("/templates/{slug}", response_model=TemplateOut)
def get_template(slug: str, db: Session = Depends(get_db)):
    result = db.execute(select(Template).where(Template.slug == slug))
    template = result.scalar_one_or_none()
    if not template or template.status != "published":
        raise HTTPException(status_code=404, detail="Template not found")

    # Increment view count
    template.view_count += 1
    db.commit()
    db.refresh(template)
    return template


# ---------------------------------------------------------------------------
# Portfolio
# ---------------------------------------------------------------------------

@router.get("/portfolio")
def list_portfolio(
    category: str | None = None,
    search: str | None = None,
    featured: bool | None = None,
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    if not isinstance(page, int):
        page = 1
    if not isinstance(limit, int):
        limit = 20
    q = select(PortfolioProject).where(PortfolioProject.is_published == True)
    if category:
        q = q.where(PortfolioProject.category == category)
    if featured is not None:
        q = q.where(PortfolioProject.is_featured == featured)
    if search:
        term = f"%{search}%"
        q = q.where(
            or_(
                PortfolioProject.title.ilike(term),
                PortfolioProject.client_name.ilike(term),
                PortfolioProject.summary.ilike(term),
            )
        )

    count_q = select(func.count()).select_from(q.subquery())
    total = db.scalar(count_q)

    q = q.order_by(
        PortfolioProject.is_featured.desc(),
        PortfolioProject.display_order,
        PortfolioProject.created_at.desc(),
    )
    q = q.offset((page - 1) * limit).limit(limit)
    items = db.execute(q).scalars().all()

    return {
        "items": [PortfolioOut.model_validate(p) for p in items],
        "total": total,
        "page": page,
        "limit": limit,
    }


@router.get("/portfolio/{slug}", response_model=PortfolioOut)
def get_portfolio_project(slug: str, db: Session = Depends(get_db)):
    result = db.execute(select(PortfolioProject).where(PortfolioProject.slug == slug))
    project = result.scalar_one_or_none()
    if not project or not project.is_published:
        raise HTTPException(status_code=404, detail="Portfolio project not found")
    return project


# ---------------------------------------------------------------------------
# Pricing
# ---------------------------------------------------------------------------

@router.get("/pricing", response_model=list[PricingOut])
def list_pricing(db: Session = Depends(get_db)):
    result = db.execute(
        select(PricingPackage)
        .where(PricingPackage.is_published == True)
        .order_by(PricingPackage.display_order)
    )
    return result.scalars().all()


# ---------------------------------------------------------------------------
# Client Logos
# ---------------------------------------------------------------------------

@router.get("/clients", response_model=list[ClientLogoOut])
def list_clients(db: Session = Depends(get_db)):
    result = db.execute(
        select(ClientLogo).where(ClientLogo.is_active == True).order_by(ClientLogo.display_order)
    )
    return result.scalars().all()


# ---------------------------------------------------------------------------
# Enquiries
# ---------------------------------------------------------------------------

@router.post("/enquiries", response_model=EnquiryOut, status_code=status.HTTP_201_CREATED)
def submit_enquiry(data: EnquiryCreate, db: Session = Depends(get_db)):
    # Rate limit check: reject same email within 1 hour
    one_hour_ago = datetime.now(timezone.utc) - timedelta(hours=1)
    dup = db.execute(
        select(Enquiry).where(
            Enquiry.email == data.email,
            Enquiry.created_at >= one_hour_ago,
        )
    ).scalar_one_or_none()

    if dup:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="You recently submitted an enquiry. Please wait a while before submitting again.",
        )

    enquiry = Enquiry(**data.model_dump())
    db.add(enquiry)
    db.commit()
    db.refresh(enquiry)

    # Send emails (non-blocking — enquiry is saved regardless of email status)
    try:
        gmail_service.send_enquiry_notification(db=db, enquiry=enquiry)
        gmail_service.send_enquiry_acknowledgement(db=db, enquiry=enquiry)
    except Exception:
        pass  # Email failures don't affect the enquiry submission response

    return enquiry
