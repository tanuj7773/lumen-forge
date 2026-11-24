"""
Database seed script for Lumen Forge Studios.
Populates super_admin, site_settings, services, templates, portfolio projects,
pricing packages, and client logos.
"""

from app.core.database import SessionLocal, init_db
from app.core.security import hash_password
from app.models.user import User
from app.models.site_settings import SiteSettings
from app.models.service import Service
from app.models.template import Template
from app.models.portfolio import PortfolioProject
from app.models.pricing import PricingPackage
from app.models.client_logo import ClientLogo
from sqlalchemy import select


def seed():
    print("Initializing database tables...")
    init_db()

    with SessionLocal() as db:
        # 1. Super Admin
        admin_res = db.execute(select(User).where(User.email == "admin@lumenforge.studio"))
        if not admin_res.scalar_one_or_none():
            admin_user = User(
                email="admin@lumenforge.studio",
                password_hash=hash_password("LumenAdmin2026!"),
                name="Lumen Forge Admin",
                role="super_admin",
                status="active",
            )
            db.add(admin_user)
            print("✓ Created super_admin (admin@lumenforge.studio)")

        # 2. Site Settings
        settings_res = db.execute(select(SiteSettings).limit(1))
        if not settings_res.scalar_one_or_none():
            site_settings = SiteSettings(
                site_name="LUMEN FORGE",
                tagline="ESPORTS • BROADCAST • CREATIVE STUDIO",
                hero_headline="Crafting Unforgettable Esports Experiences.",
                hero_subheadline="From live esports production to stunning graphics, Lumen Forge delivers world-class broadcast solutions.",
                hero_image_url="https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=1920&q=80",
                showreel_url="https://www.youtube.com/watch?v=dQw4w9WgXcQ",
                showreel_type="youtube",
                contact_email="contact@lumenforge.studio",
                contact_phone="+91 98765 43210",
                address="Mumbai • Delhi • Bengaluru • Global",
                social_links={
                    "twitter": "https://twitter.com/lumenforge",
                    "instagram": "https://instagram.com/lumenforge",
                    "linkedin": "https://linkedin.com/company/lumenforge",
                    "youtube": "https://youtube.com/@lumenforge",
                },
                meta_title="Lumen Forge Studios — Esports Broadcasting & Creative Production",
                meta_description="Premier international esports broadcast production, tournament graphics, motion design, and LAN event operations.",
                footer_text="© 2026 Lumen Forge Studios. All rights reserved. International Esports Broadcasting & Creative Production.",
                maintenance_mode=False,
            )
            db.add(site_settings)
            print("✓ Created site_settings")

        # 3. Services
        srv_res = db.execute(select(Service))
        if not srv_res.scalars().all():
            services = [
                Service(
                    title="Broadcasting",
                    slug="broadcasting",
                    icon_name="Radio",
                    short_description="Complete live production solutions for esports events.",
                    detailed_description="End-to-end live esports production, multicam vision mixing, observer direction, custom dynamic tournament overlays, and production control rooms.",
                    deliverables=[
                        "Live Esports Multicam Production",
                        "Tournament Broadcasting & PCR",
                        "Observer Direction & In-game Cameras",
                        "Real-time Broadcast Overlays",
                        "Tournament Graphics Packages",
                        "Full Production Engineering",
                    ],
                    image_url="https://images.unsplash.com/photo-1511512578047-dfb367046420?auto=format&fit=crop&w=1200&q=80",
                    display_order=1,
                    is_published=True,
                ),
                Service(
                    title="Creative Studio",
                    slug="creative-studio",
                    icon_name="PenTool",
                    short_description="Graphics, motion design and video editing.",
                    detailed_description="High-impact esports motion graphics, brand identity, broadcast stingers, 3D animated intros, and editorial highlight reels.",
                    deliverables=[
                        "Esports Motion Graphics & Stingers",
                        "Brand Identity & Tournament Styleguides",
                        "Promotional Trailers & Cinematic Video Editing",
                        "Broadcast Title Sequences & 3D Assets",
                        "Marketing Creatives & Social Toolkits",
                        "Player Profile Cards & Stage Graphics",
                    ],
                    image_url="https://images.unsplash.com/photo-1574717024653-61fd2cf4d44d?auto=format&fit=crop&w=1200&q=80",
                    display_order=2,
                    is_published=True,
                ),
                Service(
                    title="Event Management",
                    slug="event-management",
                    icon_name="Calendar",
                    short_description="Plan, produce and manage world-class esports events.",
                    detailed_description="Full-scale arena and LAN tournament operations, player management, tournament rulebook administration, stage lighting coordination, and on-ground logistics.",
                    deliverables=[
                        "Full Arena LAN Event Operations",
                        "Tournament Administration & Rulebooks",
                        "Player Hospitality & Stage Management",
                        "Stage AV, LED Wall & Lighting Directing",
                        "Venue Logistics & Production Schedules",
                        "Post-Event Reporting & Media Delivery",
                    ],
                    image_url="https://images.unsplash.com/photo-1511193311914-0346f16efe90?auto=format&fit=crop&w=1200&q=80",
                    display_order=3,
                    is_published=True,
                ),
            ]
            db.add_all(services)
            print("✓ Created 3 Services")

        # 4. Templates
        tmpl_res = db.execute(select(Template))
        if not tmpl_res.scalars().all():
            templates = [
                Template(
                    name="BGMI Point Table & Overall Standings",
                    slug="bgmi-point-table",
                    game="BGMI",
                    short_desc="Squad point table with kill points, placement points, and automatic cumulative totals.",
                    full_desc="Designed for professional BGMI and PUBG Mobile broadcasts. Supports 16 to 24 teams, automatic kill and placement calculation, custom team logo badges, and instant transition animations.",
                    thumbnail_url="https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=800&q=80",
                    gallery_urls=[
                        "https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=1200&q=80",
                        "https://images.unsplash.com/photo-1511512578047-dfb367046420?auto=format&fit=crop&w=1200&q=80",
                    ],
                    features=[
                        "Automatic kill & placement scoring",
                        "Custom team logos & color theming",
                        "OBS Browser Source zero-lag rendering",
                        "WebSocket live synced operator control",
                        "1080p60 smooth entry/exit animations",
                    ],
                    starting_price=4999,
                    is_featured=True,
                    status="published",
                    display_order=1,
                    view_count=142,
                ),
                Template(
                    name="Free Fire Classic Alive & Elimination Board",
                    slug="ff-classic-leaderboard",
                    game="Free Fire",
                    short_desc="Live elimination leaderboard with team logos, kill count, and 4-bar alive status.",
                    full_desc="Dynamic Free Fire tournament HUD overlay. Real-time alive player count per team, auto-sorting alive teams by kills, and smooth greying out of eliminated squads.",
                    thumbnail_url="https://images.unsplash.com/photo-1538481199705-c710c4e965fc?auto=format&fit=crop&w=800&q=80",
                    gallery_urls=[
                        "https://images.unsplash.com/photo-1538481199705-c710c4e965fc?auto=format&fit=crop&w=1200&q=80"
                    ],
                    features=[
                        "4-bar alive status per squad",
                        "Live kill count update with flash FX",
                        "Elimination order auto-tracking",
                        "Dark navy and electric purple palette",
                        "Instant operator push via WebSocket",
                    ],
                    starting_price=3999,
                    is_featured=True,
                    status="published",
                    display_order=2,
                    view_count=98,
                ),
                Template(
                    name="Valorant Map Pick & Ban Veto HUD",
                    slug="valorant-map-ban",
                    game="Valorant",
                    short_desc="Tactical map veto HUD supporting BO1, BO3, and BO5 formats with decider reveals.",
                    full_desc="Broadcast-grade veto overlay for competitive Valorant matches. Displays map pool visuals, team pick/ban indicators, side selection badges, and final decider map splash screen.",
                    thumbnail_url="https://images.unsplash.com/photo-1563089145-599997674d42?auto=format&fit=crop&w=800&q=80",
                    gallery_urls=[
                        "https://images.unsplash.com/photo-1563089145-599997674d42?auto=format&fit=crop&w=1200&q=80"
                    ],
                    features=[
                        "Full support for BO1, BO3, and BO5 vetoes",
                        "Animated pick/ban strike-through effects",
                        "Team logo & banner color customizer",
                        "Decider reveal cinematic screen",
                        "Interactive operator control panel",
                    ],
                    starting_price=5999,
                    is_featured=True,
                    status="published",
                    display_order=3,
                    view_count=210,
                ),
                Template(
                    name="Clash Squad Character Pick & Ban",
                    slug="cs-character-pick",
                    game="Free Fire",
                    short_desc="Clash Squad character draft screen with high-resolution character art and live timer.",
                    full_desc="Real-time character selection and ban overlay for Free Fire Clash Squad tournament series. Left vs Right team layout with customizable sponsor bars.",
                    thumbnail_url="https://images.unsplash.com/photo-1550745165-9bc0b252726f?auto=format&fit=crop&w=800&q=80",
                    gallery_urls=[
                        "https://images.unsplash.com/photo-1550745165-9bc0b252726f?auto=format&fit=crop&w=1200&q=80"
                    ],
                    features=[
                        "Character art showcase cards",
                        "Synchronized pick/ban countdown timer",
                        "Team name & logo headers",
                        "Lower-third sponsor banner slot",
                        "Browser Source lightweight code",
                    ],
                    starting_price=4499,
                    is_featured=False,
                    status="published",
                    display_order=4,
                    view_count=76,
                ),
            ]
            db.add_all(templates)
            print("✓ Created 4 Templates")

        # 5. Portfolio Projects
        proj_res = db.execute(select(PortfolioProject))
        if not proj_res.scalars().all():
            projects = [
                PortfolioProject(
                    title="National Esports Championship 2026 Finals",
                    slug="national-esports-championship-2026",
                    client_name="Krafton & Partner League",
                    category="Broadcast Production",
                    year=2026,
                    cover_image_url="https://images.unsplash.com/photo-1511512578047-dfb367046420?auto=format&fit=crop&w=1200&q=80",
                    gallery_urls=[
                        "https://images.unsplash.com/photo-1511512578047-dfb367046420?auto=format&fit=crop&w=1200&q=80",
                        "https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=1200&q=80",
                    ],
                    summary="Full 3-day arena broadcast production, multicam vision mixing, and custom animated live overlays reaching over 1.2M concurrent viewers.",
                    case_study_body="Lumen Forge Studios delivered the complete technical broadcast infrastructure for the 2026 National Championship. Our crew operated a 12-camera setup including live player cams, spider cam arena shots, and an on-site Production Control Room running real-time custom telemetry overlays.",
                    is_featured=True,
                    display_order=1,
                    is_published=True,
                ),
                PortfolioProject(
                    title="Pro League Season 5 Brand Identity & Visual System",
                    slug="pro-league-season-5-branding",
                    client_name="Riot Games Community Tour",
                    category="Tournament Branding",
                    year=2025,
                    cover_image_url="https://images.unsplash.com/photo-1550745165-9bc0b252726f?auto=format&fit=crop&w=1200&q=80",
                    gallery_urls=[
                        "https://images.unsplash.com/photo-1550745165-9bc0b252726f?auto=format&fit=crop&w=1200&q=80"
                    ],
                    summary="End-to-end motion branding suite, 3D broadcast stingers, match pack overlays, and arena LED wall graphics.",
                    case_study_body="We crafted an editorial, dark-mode visual identity with electric violet lighting accents. The delivery included 45+ broadcast motion assets, custom lower-thirds, map transition stingers, and high-definition LED stage backdrops.",
                    is_featured=True,
                    display_order=2,
                    is_published=True,
                ),
                PortfolioProject(
                    title="Apex Masters Arena LAN Operations",
                    slug="apex-masters-arena-lan",
                    client_name="Apex Series International",
                    category="Event Management",
                    year=2025,
                    cover_image_url="https://images.unsplash.com/photo-1511193311914-0346f16efe90?auto=format&fit=crop&w=1200&q=80",
                    gallery_urls=[
                        "https://images.unsplash.com/photo-1511193311914-0346f16efe90?auto=format&fit=crop&w=1200&q=80"
                    ],
                    summary="Turnkey LAN stadium tournament management: player staging, network infrastructure, referees, and stage lighting direction.",
                    case_study_body="Operating a 2,500-seat arena event, Lumen Forge directed the stage timeline, player briefing, tournament arbitration, and technical broadcast coordination without a single minute of unexpected delay.",
                    is_featured=True,
                    display_order=3,
                    is_published=True,
                ),
                PortfolioProject(
                    title="Winter Showdown 3D Cinematic & Trailer",
                    slug="winter-showdown-cinematic",
                    client_name="Free Fire Masters",
                    category="Motion Graphics",
                    year=2025,
                    cover_image_url="https://images.unsplash.com/photo-1574717024653-61fd2cf4d44d?auto=format&fit=crop&w=1200&q=80",
                    gallery_urls=[
                        "https://images.unsplash.com/photo-1574717024653-61fd2cf4d44d?auto=format&fit=crop&w=1200&q=80"
                    ],
                    summary="3D teaser trailer and post-match highlight editing package generated for broadcast and social channels.",
                    case_study_body="Combining 3D camera projections and fast-paced sound design, our creative studio delivered the official hype trailer and daily highlight reels within 2 hours of tournament close.",
                    is_featured=False,
                    display_order=4,
                    is_published=True,
                ),
            ]
            db.add_all(projects)
            print("✓ Created 4 Portfolio Projects")

        # 6. Pricing Packages
        price_res = db.execute(select(PricingPackage))
        if not price_res.scalars().all():
            packages = [
                PricingPackage(
                    name="Silver",
                    tier_slug="silver",
                    price_inr=4999,
                    billing_note="Per Tournament / Single Event",
                    short_desc="Essential broadcast overlays for community tournaments and regional championships.",
                    features=[
                        "Full Broadcast Overlay Access",
                        "1 Active Production Session",
                        "Real-Time WebSocket Sync",
                        "OBS Browser Source Ready (1080p60)",
                        "Standard Leaderboard & HUD Overlays",
                        "Community Support",
                    ],
                    is_recommended=False,
                    display_order=1,
                    is_published=True,
                ),
                PricingPackage(
                    name="Gold",
                    tier_slug="gold",
                    price_inr=9999,
                    billing_note="Per Tournament / Multi-Stage Event",
                    short_desc="Professional broadcast package with customized branding and priority support.",
                    features=[
                        "All Silver Features Included",
                        "Up to 5 Concurrent Production Sessions",
                        "Custom Team & Sponsor Branding Slots",
                        "Multi-User Operator Control Panel",
                        "Map Ban & Veto HUD Suite",
                        "Priority Technical Support via Discord/Call",
                        "High-FPS Micro-Animations",
                    ],
                    is_recommended=True,
                    display_order=2,
                    is_published=True,
                ),
                PricingPackage(
                    name="Platinum",
                    tier_slug="platinum",
                    price_inr=19999,
                    billing_note="Full Season / Perpetual Access",
                    short_desc="Enterprise broadcast suite with custom graphics, on-demand support, and permanent license.",
                    features=[
                        "Unlimited Concurrent Production Sessions",
                        "Bespoke 3D Stingers & Motion Graphics Package",
                        "Dedicated Observer & PCR Tech on Stream Day",
                        "Arena Stage LED & AV Wall Layouts",
                        "Custom Webhook & Scoreboard Integrations",
                        "Permanent License & SLA Guarantee",
                        "24/7 Dedicated Executive Producer Hotline",
                    ],
                    is_recommended=False,
                    display_order=3,
                    is_published=True,
                ),
                PricingPackage(
                    name="Custom Production",
                    tier_slug="custom",
                    price_inr=None,
                    billing_note="Tailored to Event Scope",
                    short_desc="Turnkey international esports broadcasting, arena event management, and custom creative production.",
                    features=[
                        "Full Turnkey Arena LAN Operations",
                        "Broadcast OB Van & Multicam Crew",
                        "Custom Dynamic OCR & In-Game Data Feeds",
                        "White-Glove International Event Direction",
                        "Player Management & Arena Stage Lighting",
                        "Dedicated Senior Production Team",
                    ],
                    is_recommended=False,
                    display_order=4,
                    is_published=True,
                ),
            ]
            db.add_all(packages)
            print("✓ Created 4 Pricing Packages")

        # 7. Client Logos
        logos_res = db.execute(select(ClientLogo))
        if not logos_res.scalars().all():
            logos = [
                ClientLogo(name="BGMI", logo_url="", website_url="https://battlegroundsmobileindia.com", display_order=1, is_active=True),
                ClientLogo(name="FREE FIRE MAX", logo_url="", website_url="https://ff.garena.com", display_order=2, is_active=True),
                ClientLogo(name="VALORANT", logo_url="", website_url="https://playvalorant.com", display_order=3, is_active=True),
                ClientLogo(name="KRAFTON", logo_url="", website_url="https://krafton.com", display_order=4, is_active=True),
                ClientLogo(name="RIOT GAMES", logo_url="", website_url="https://riotgames.com", display_order=5, is_active=True),
            ]
            db.add_all(logos)
            print("✓ Created 5 Client Logos")

        db.commit()
    print("Database seeding completed successfully!")


if __name__ == "__main__":
    seed()
