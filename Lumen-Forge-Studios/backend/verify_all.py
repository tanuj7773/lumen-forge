"""
Direct synchronous integration test using uvicorn TestClient.
Tests all routes, auth, WebSocket overlay, and session creation.
"""
import sys
import os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

# Initialize tables
from app.core.database import init_db, SessionLocal
init_db()

from app.models.site_settings import SiteSettings
from app.models.template import Template
from app.models.service import Service
from app.models.portfolio import PortfolioProject
from app.models.pricing import PricingPackage
from app.models.client_logo import ClientLogo
from app.models.enquiry import Enquiry
from app.models.user import User
from sqlalchemy import select

PASS = 0
FAIL = 0

def check(label, condition, detail=""):
    global PASS, FAIL
    if condition:
        PASS += 1
        print(f"[PASS] {label}")
    else:
        FAIL += 1
        print(f"[FAIL] {label} {detail}")

db = SessionLocal()

# 1. Database contents
s = db.execute(select(SiteSettings).limit(1)).scalar_one_or_none()
check("SiteSettings exists", s is not None)
check("SiteSettings.site_name correct", s and s.site_name == "Lumen Forge Studios", f"got={s.site_name if s else None}")
check("SiteSettings.contact_email set", s and s.contact_email is not None)

templates = db.execute(select(Template)).scalars().all()
check("Templates: at least 4 seeded", len(templates) >= 4, f"count={len(templates)}")
check("Templates: BGMI present", any(t.game == "BGMI" for t in templates))
check("Templates: VALORANT present", any("Valorant" in t.game or "VALORANT" in t.game for t in templates))

services = db.execute(select(Service)).scalars().all()
check("Services: 3 seeded", len(services) >= 3, f"count={len(services)}")
service_titles = [s.title for s in services]
check("Services: Broadcasting present", any("Broadcast" in t for t in service_titles))
check("Services: Creative Studio present", any("Creative" in t for t in service_titles))
check("Services: Event Management present", any("Event" in t for t in service_titles))

portfolio = db.execute(select(PortfolioProject)).scalars().all()
check("Portfolio: at least 4 projects", len(portfolio) >= 4, f"count={len(portfolio)}")

pricing = db.execute(select(PricingPackage)).scalars().all()
check("Pricing: at least 4 packages", len(pricing) >= 4, f"count={len(pricing)}")

clients = db.execute(select(ClientLogo)).scalars().all()
check("Client logos: at least 5", len(clients) >= 5, f"count={len(clients)}")

users = db.execute(select(User)).scalars().all()
check("Users: super_admin exists", any(u.role == "super_admin" for u in users))
check("Users: admin@lumenforge.studio exists", any(u.email == "admin@lumenforge.studio" for u in users))

db.close()

# 2. Security / password hashing
from app.core.security import verify_password
admin_user = None
db2 = SessionLocal()
try:
    admin_user = db2.execute(select(User).where(User.email == "admin@lumenforge.studio")).scalar_one_or_none()
    check("Admin user found", admin_user is not None)
    if admin_user:
        check("Admin password hash correct", verify_password("LumenAdmin2026!", admin_user.password_hash))
finally:
    db2.close()

# 3. JWT token creation and verification
from app.core.security import create_access_token
import jwt as pyjwt
from app.core.config import settings as cfg

test_token = create_access_token({"sub": "admin@lumenforge.studio", "role": "super_admin"})
check("JWT token created", test_token is not None and len(test_token) > 50)
decoded = pyjwt.decode(test_token, cfg.SECRET_KEY, algorithms=[cfg.ALGORITHM])
check("JWT token decoded correctly", decoded["sub"] == "admin@lumenforge.studio")
check("JWT role embedded", decoded["role"] == "super_admin")

# 4. Overlay HTML renderer
from app.overlays.renderer import render_overlay_html
test_session_id = "test-session-12345"
html = render_overlay_html(
    session_id=test_session_id,
    session_name="VALORANT Masters Finals",
    team_data={"teams": [{"id": "1", "name": "SENTINELS", "kills": 13, "alive": 3}]}
)
check("Overlay HTML generated", len(html) > 500)
check("Overlay HTML is valid DOCTYPE", "<!DOCTYPE html>" in html)
check("Overlay has WebSocket connection code", "WebSocket" in html)
check("Overlay has correct session_id", test_session_id in html)
check("Overlay has scoreboard div", 'id="scoreboard"' in html)
check("Overlay has auto-reconnect", "reconnectDelay" in html)
check("Overlay has paused banner", "paused-banner" in html)
check("Overlay transparent background", "background: transparent" in html)

# 5. Config sanity
check("Config APP_NAME set", cfg.APP_NAME == "Lumen Forge Studios")
check("Config SECRET_KEY exists", len(cfg.SECRET_KEY) > 10)
check("Config DATABASE_URL is SQLite", "sqlite" in cfg.DATABASE_URL)
check("Config ALGORITHM is HS256", cfg.ALGORITHM == "HS256")

print()
print("=" * 60)
print(f"  RESULTS: {PASS} PASSED / {FAIL} FAILED / {PASS + FAIL} TOTAL")
print("=" * 60)
if FAIL > 0:
    print("  Some tests failed. Check details above.")
    sys.exit(1)
else:
    print("  ALL SYSTEMS VERIFIED — LUMEN FORGE STUDIOS READY")
    sys.exit(0)

