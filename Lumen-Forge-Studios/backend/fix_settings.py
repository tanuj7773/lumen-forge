"""Update site settings to correct name."""
import sys; sys.path.insert(0,'')
from app.core.database import SessionLocal
from app.models.site_settings import SiteSettings
from sqlalchemy import select

db = SessionLocal()
try:
    s = db.execute(select(SiteSettings).limit(1)).scalar_one_or_none()
    if s:
        s.site_name = "Lumen Forge Studios"
        s.contact_email = "contact@lumenforge.studio"
        s.tagline = "ESPORTS • BROADCAST • CREATIVE STUDIO"
        s.hero_headline = "Crafting Unforgettable Esports Experiences."
        s.hero_subheadline = "From live esports production to stunning graphics, Lumen Forge delivers world-class broadcast solutions."
        db.commit()
        print("Site settings updated:", s.site_name)
    else:
        print("No site settings found!")
finally:
    db.close()

