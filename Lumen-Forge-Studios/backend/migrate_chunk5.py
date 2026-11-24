"""
Migration script for Chunk 5:
Adds bracket, scheduling, check-in and stage columns to database tables.
"""
from app.core.database import SessionLocal
from sqlalchemy import text

db = SessionLocal()

# Check and update matches table
match_cols = [r[1] for r in db.execute(text("PRAGMA table_info(matches)")).fetchall()]
match_additions = [
    ("round_number", "INTEGER DEFAULT 1"),
    ("round_name", "VARCHAR(100)"),
    ("team_a_id", "INTEGER REFERENCES teams(id)"),
    ("team_b_id", "INTEGER REFERENCES teams(id)"),
    ("winner_id", "INTEGER REFERENCES teams(id)"),
    ("next_match_id", "INTEGER REFERENCES matches(id)"),
    ("result_notes", "TEXT"),
    ("verified_by_user_id", "INTEGER REFERENCES users(id)"),
]

for col_name, col_type in match_additions:
    if col_name not in match_cols:
        print(f"Adding {col_name} to matches table...")
        db.execute(text(f"ALTER TABLE matches ADD COLUMN {col_name} {col_type}"))
        db.commit()

# Check and update tournament_registrations table
reg_cols = [r[1] for r in db.execute(text("PRAGMA table_info(tournament_registrations)")).fetchall()]
reg_additions = [
    ("rejection_reason", "TEXT"),
    ("checked_in_at", "DATETIME"),
]

for col_name, col_type in reg_additions:
    if col_name not in reg_cols:
        print(f"Adding {col_name} to tournament_registrations table...")
        db.execute(text(f"ALTER TABLE tournament_registrations ADD COLUMN {col_name} {col_type}"))
        db.commit()

# Check and update tournament_stages table
stage_cols = [r[1] for r in db.execute(text("PRAGMA table_info(tournament_stages)")).fetchall()]
stage_additions = [
    ("format", "VARCHAR(50) DEFAULT 'single_elimination'"),
    ("advancement_count", "INTEGER DEFAULT 2"),
]

for col_name, col_type in stage_additions:
    if col_name not in stage_cols:
        print(f"Adding {col_name} to tournament_stages table...")
        db.execute(text(f"ALTER TABLE tournament_stages ADD COLUMN {col_name} {col_type}"))
        db.commit()

db.close()
print("Chunk 5 database migrations complete!")
