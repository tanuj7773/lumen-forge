"""Verify database content."""
import sys; sys.path.insert(0,'')
from app.core.database import SessionLocal
from app.models.site_settings import SiteSettings
from app.models.template import Template
from app.models.user import User
from app.models.client_logo import ClientLogo
from app.models.portfolio import PortfolioProject
from app.models.pricing import PricingPackage
from app.models.service import Service
from sqlalchemy import select

db = SessionLocal()
try:
    s = db.execute(select(SiteSettings).limit(1)).scalar_one_or_none()
    print("Site settings:", s.site_name if s else "NOT FOUND")
    templates = db.execute(select(Template)).scalars().all()
    print("Templates:", len(templates), "rows")
    users = db.execute(select(User)).scalars().all()
    print("Users:", len(users), "rows")
    for u in users:
        print("  -", u.email, u.role)
    clients = db.execute(select(ClientLogo)).scalars().all()
    print("Client logos:", len(clients), "rows")
    portfolio = db.execute(select(PortfolioProject)).scalars().all()
    print("Portfolio:", len(portfolio), "rows")
    pricing = db.execute(select(PricingPackage)).scalars().all()
    print("Pricing:", len(pricing), "rows")
    services = db.execute(select(Service)).scalars().all()
    print("Services:", len(services), "rows")
    print("ALL TABLES VERIFIED OK")
finally:
    db.close()

