import sqlite3
from datetime import datetime

conn = sqlite3.connect('lumenforge.db')
c = conn.cursor()

additional_templates = [
    (
        5,
        "Royal Purge Elimination HUD",
        "royal-purge",
        "Free Fire",
        "High-energy elimination broadcast HUD with dynamic kill streak alerts.",
        "Engineered for high-intensity battle royale tournaments. Features multi-tier elimination notifications, revenge banners, and dynamic team standing shifts.",
        "https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=800&q=80",
        '["https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=1200&q=80"]',
        None,
        '["Kill streak badges", "Dynamic team standings", "Automated elimination popups", "Zero latency WebSockets"]',
        4999,
        0,
        "published",
        5,
        45,
        datetime.utcnow().isoformat(),
        datetime.utcnow().isoformat(),
        1
    ),
    (
        6,
        "Solo Battle Royale Standings",
        "solo-tournament",
        "Battle Royale",
        "Point table and live status optimized for 48+ individual players.",
        "Single-player battle royale tracking system. Supports large lobbies with custom placement weighting and instant kill point scoring.",
        "https://images.unsplash.com/photo-1511512578047-dfb367046420?auto=format&fit=crop&w=800&q=80",
        '["https://images.unsplash.com/photo-1511512578047-dfb367046420?auto=format&fit=crop&w=1200&q=80"]',
        None,
        '["48+ player lobby support", "Range-based placement points", "Fast search & sort", "Real-time point sync"]',
        3999,
        0,
        "published",
        6,
        60,
        datetime.utcnow().isoformat(),
        datetime.utcnow().isoformat(),
        1
    ),
    (
        7,
        "Clash Squad Draft & Live HUD Pro",
        "clash-squad-pro",
        "Free Fire",
        "All-in-one draft screen and round-by-round live scoreboard strip.",
        "Dual-mode production suite for Clash Squad. Switch seamlessly between character pick/ban draft and live round-strip scoreboard HUD during matches.",
        "https://images.unsplash.com/photo-1550745165-9bc0b252726f?auto=format&fit=crop&w=800&q=80",
        '["https://images.unsplash.com/photo-1550745165-9bc0b252726f?auto=format&fit=crop&w=1200&q=80"]',
        None,
        '["Character draft & live scoreboard modes", "BO3/BO5/BO7 format support", "Round-win streak animations", "Operator live switcher"]',
        5999,
        1,
        "published",
        7,
        112,
        datetime.utcnow().isoformat(),
        datetime.utcnow().isoformat(),
        1
    ),
    (
        8,
        "Tactical Map Veto HUD Pro",
        "map-veto-pro",
        "Valorant / CS2",
        "Multi-title tactical map veto system with animated side picks.",
        "Supports standard esports map ban rules across Valorant and Counter-Strike. Real-time operator veto locks with broadcast-ready reveals.",
        "https://images.unsplash.com/photo-1563089145-599997674d42?auto=format&fit=crop&w=800&q=80",
        '["https://images.unsplash.com/photo-1563089145-599997674d42?auto=format&fit=crop&w=1200&q=80"]',
        None,
        '["Map veto with pick/ban animations", "Side selection reveals", "Configurable map pool", "Decider card spotlight"]',
        4999,
        0,
        "published",
        8,
        89,
        datetime.utcnow().isoformat(),
        datetime.utcnow().isoformat(),
        1
    ),
    (
        10,
        "Trio Production Suite",
        "trio-production-suite",
        "Apex Legends / BR",
        "3-player squad layout with real-time status and aux overlays.",
        "Purpose-built for 3-player battle royale formats. Includes live status bar, winning prediction graphics, and team elimination popups.",
        "https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=800&q=80",
        '["https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=1200&q=80"]',
        None,
        '["3-player squad cards", "Auxiliary live status overlay", "Win prediction lower third", "Elimination alert banner"]',
        5499,
        0,
        "published",
        10,
        105,
        datetime.utcnow().isoformat(),
        datetime.utcnow().isoformat(),
        1
    ),
    (
        11,
        "JUxKRAFTON Broadcast Suite",
        "juxkrafton-broadcast-suite",
        "PUBG Mobile / BGMI",
        "Official tournament-grade broadcast package with multi-view overlays.",
        "Complete broadcast overlay system designed in collaboration with tier-1 esports standards. Features dedicated live match status, real-time win probability forecasting, and cinematic elimination callouts.",
        "https://images.unsplash.com/photo-1511512578047-dfb367046420?auto=format&fit=crop&w=800&q=80",
        '["https://images.unsplash.com/photo-1511512578047-dfb367046420?auto=format&fit=crop&w=1200&q=80"]',
        None,
        '["JUxKRAFTON official live status", "Winning prediction dynamic gauge", "Team eliminated broadcast popups", "Low-latency WebSocket sync"]',
        8999,
        1,
        "published",
        11,
        340,
        datetime.utcnow().isoformat(),
        datetime.utcnow().isoformat(),
        1
    ),
    (
        12,
        "Match Pack Pro Production Suite",
        "match-pack-pro",
        "Multi-Title Esports",
        "The flagship 16-overlay broadcast pack: Lineups, WWCD, MVP, Brackets, Transitions.",
        "Everything needed for a stadium-level broadcast. 16 distinct production graphics controlled from a unified master studio: Team Lineups, Winner Winner Celebration, MVP Spotlight, Group Brackets, Map Transitions, and Schedule graphics.",
        "https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=800&q=80",
        '["https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=1200&q=80"]',
        None,
        '["16 dedicated broadcast graphics in one package", "Winner celebration (WWCD) cinematic", "Team Lineup & Roster showcase", "Map transition animations", "Full operator studio controls"]',
        11999,
        1,
        "published",
        12,
        620,
        datetime.utcnow().isoformat(),
        datetime.utcnow().isoformat(),
        1
    ),
    (
        13,
        "Valorant Pack Broadcast Suite",
        "valorant-pack-pro",
        "Valorant",
        "Comprehensive tactical Valorant production suite with agent cards and match stats.",
        "Professional broadcast graphics package for competitive Valorant tournaments. Includes tactical map overview, agent select spotlights, round recap graphics, and match stat comparisons.",
        "https://images.unsplash.com/photo-1563089145-599997674d42?auto=format&fit=crop&w=800&q=80",
        '["https://images.unsplash.com/photo-1563089145-599997674d42?auto=format&fit=crop&w=1200&q=80"]',
        None,
        '["Tactical map HUD", "Agent select spotlight cards", "Post-round recap graphics", "Head-to-head player comparison"]',
        9999,
        1,
        "published",
        13,
        480,
        datetime.utcnow().isoformat(),
        datetime.utcnow().isoformat(),
        1
    )
]

for t in additional_templates:
    c.execute('''
        INSERT OR REPLACE INTO templates 
        (id, name, slug, game, short_desc, full_desc, thumbnail_url, gallery_urls, video_url, features, starting_price, is_featured, status, display_order, view_count, created_at, updated_at, version)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ''', t)

conn.commit()
print(f"Successfully seeded {len(additional_templates)} templates.")
for row in c.execute("SELECT id, name, slug FROM templates ORDER BY id"):
    print(f"  [{row[0]}] {row[1]} ({row[2]})")
conn.close()

