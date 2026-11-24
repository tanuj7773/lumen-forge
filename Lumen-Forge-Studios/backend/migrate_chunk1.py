"""
Migration script for Chunk 1:
1. Adds Tournament advanced configuration columns (region, is_paid, entry_fee, contact_email, discord_url, eligibility, prize_distribution, payment_instructions, refund_policy, sponsor_info, min_teams, required_starters, max_substitutes, auto_approve).
2. Creates tournament_audit_logs table.
"""
import sqlite3

conn = sqlite3.connect("lumenforge.db")
c = conn.cursor()

new_cols = [
    ("is_paid", "BOOLEAN DEFAULT 0"),
    ("entry_fee", "INTEGER DEFAULT 0"),
    ("region", "VARCHAR(50) DEFAULT 'South Asia'"),
    ("contact_email", "VARCHAR(255)"),
    ("discord_url", "VARCHAR(512)"),
    ("eligibility", "TEXT"),
    ("prize_distribution", "TEXT"),
    ("payment_instructions", "TEXT"),
    ("refund_policy", "TEXT"),
    ("sponsor_info", "TEXT"),
    ("min_teams", "INTEGER DEFAULT 2"),
    ("required_starters", "INTEGER DEFAULT 4"),
    ("max_substitutes", "INTEGER DEFAULT 2"),
    ("auto_approve", "BOOLEAN DEFAULT 0"),
]

for col, definition in new_cols:
    try:
        c.execute(f"ALTER TABLE tournaments ADD COLUMN {col} {definition}")
        print(f"Added {col}")
    except sqlite3.OperationalError as e:
        if "duplicate column" in str(e).lower():
            print(f"{col} already exists")
        else:
            print(f"Error adding {col}: {e}")

c.execute("""
CREATE TABLE IF NOT EXISTS tournament_audit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    tournament_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    user_email VARCHAR(255) NOT NULL,
    action VARCHAR(100) NOT NULL DEFAULT 'update',
    field_name VARCHAR(100),
    old_value TEXT,
    new_value TEXT,
    reason TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (tournament_id) REFERENCES tournaments (id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users (id)
)
""")
print("tournament_audit_logs table ensured")

conn.commit()
conn.close()
print("Chunk 1 migration complete.")
