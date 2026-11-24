"""
Database migration script for Chunk 3:
Adds extended squad & roster columns to teams and team_rosters,
and creates squad_invitations, squad_join_requests, squad_activity_logs,
and tournament_roster_members tables.
"""
import sqlite3
import os

db_path = os.path.join(os.path.dirname(__file__), "lumenforge.db")
print(f"Connecting to database at {db_path}...")
conn = sqlite3.connect(db_path)
cursor = conn.cursor()

# 1. Update 'teams' table
cursor.execute("PRAGMA table_info(teams)")
existing_team_cols = {col[1] for col in cursor.fetchall()}
print(f"Existing columns in 'teams': {len(existing_team_cols)}")

team_cols_to_add = [
    ("squad_code", "VARCHAR(32)"),
    ("country", "VARCHAR(100) DEFAULT 'India'"),
    ("preferred_language", "VARCHAR(50) DEFAULT 'English'"),
    ("contact_email", "VARCHAR(255)"),
    ("discord_url", "VARCHAR(255)"),
    ("verified", "BOOLEAN DEFAULT 0"),
    ("updated_at", "DATETIME"),
]

for col_name, col_type in team_cols_to_add:
    if col_name not in existing_team_cols:
        sql = f"ALTER TABLE teams ADD COLUMN {col_name} {col_type}"
        print(f"Executing: {sql}")
        cursor.execute(sql)
    else:
        print(f"Column 'teams.{col_name}' already exists.")

cursor.execute("CREATE UNIQUE INDEX IF NOT EXISTS ix_teams_squad_code ON teams(squad_code)")

# 2. Update 'team_rosters' table
cursor.execute("PRAGMA table_info(team_rosters)")
existing_roster_cols = {col[1] for col in cursor.fetchall()}
print(f"Existing columns in 'team_rosters': {len(existing_roster_cols)}")

roster_cols_to_add = [
    ("status", "VARCHAR(50) DEFAULT 'active'"),
    ("tactical_role", "VARCHAR(50) DEFAULT 'Assaulter'"),
    ("joined_at", "DATETIME"),
]

for col_name, col_type in roster_cols_to_add:
    if col_name not in existing_roster_cols:
        sql = f"ALTER TABLE team_rosters ADD COLUMN {col_name} {col_type}"
        print(f"Executing: {sql}")
        cursor.execute(sql)
    else:
        print(f"Column 'team_rosters.{col_name}' already exists.")

# 3. Create 'squad_invitations' table
cursor.execute("""
CREATE TABLE IF NOT EXISTS squad_invitations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    team_id INTEGER NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
    created_by_id INTEGER NOT NULL REFERENCES users(id),
    invite_code VARCHAR(64) NOT NULL UNIQUE,
    status VARCHAR(50) NOT NULL DEFAULT 'pending',
    expires_at DATETIME,
    max_uses INTEGER NOT NULL DEFAULT 1,
    times_used INTEGER NOT NULL DEFAULT 0,
    created_at DATETIME NOT NULL,
    updated_at DATETIME NOT NULL
)
""")
cursor.execute("CREATE INDEX IF NOT EXISTS ix_squad_invitations_team_id ON squad_invitations(team_id)")
cursor.execute("CREATE INDEX IF NOT EXISTS ix_squad_invitations_invite_code ON squad_invitations(invite_code)")
print("Table 'squad_invitations' verified.")

# 4. Create 'squad_join_requests' table
cursor.execute("""
CREATE TABLE IF NOT EXISTS squad_join_requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    team_id INTEGER NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id),
    message TEXT,
    status VARCHAR(50) NOT NULL DEFAULT 'pending',
    created_at DATETIME NOT NULL,
    reviewed_at DATETIME,
    reviewed_by INTEGER REFERENCES users(id)
)
""")
cursor.execute("CREATE INDEX IF NOT EXISTS ix_squad_join_requests_team_id ON squad_join_requests(team_id)")
cursor.execute("CREATE INDEX IF NOT EXISTS ix_squad_join_requests_user_id ON squad_join_requests(user_id)")
print("Table 'squad_join_requests' verified.")

# 5. Create 'squad_activity_logs' table
cursor.execute("""
CREATE TABLE IF NOT EXISTS squad_activity_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    team_id INTEGER NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
    user_id INTEGER REFERENCES users(id),
    action VARCHAR(100) NOT NULL,
    details TEXT,
    created_at DATETIME NOT NULL
)
""")
cursor.execute("CREATE INDEX IF NOT EXISTS ix_squad_activity_logs_team_id ON squad_activity_logs(team_id)")
print("Table 'squad_activity_logs' verified.")

# 6. Create 'tournament_roster_members' table (frozen tournament snapshot)
cursor.execute("""
CREATE TABLE IF NOT EXISTS tournament_roster_members (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    registration_id INTEGER NOT NULL REFERENCES tournament_registrations(id) ON DELETE CASCADE,
    team_id INTEGER NOT NULL REFERENCES teams(id),
    user_id INTEGER REFERENCES users(id),
    player_name VARCHAR(255) NOT NULL,
    in_game_id VARCHAR(100) NOT NULL,
    role_in_tournament VARCHAR(50) NOT NULL DEFAULT 'starter',
    tactical_role VARCHAR(50) DEFAULT 'Assaulter',
    is_captain BOOLEAN NOT NULL DEFAULT 0,
    confirmation_status VARCHAR(50) NOT NULL DEFAULT 'confirmed',
    confirmed_at DATETIME,
    created_at DATETIME NOT NULL
)
""")
cursor.execute("CREATE INDEX IF NOT EXISTS ix_tournament_roster_members_reg_id ON tournament_roster_members(registration_id)")
cursor.execute("CREATE INDEX IF NOT EXISTS ix_tournament_roster_members_team_id ON tournament_roster_members(team_id)")
print("Table 'tournament_roster_members' verified.")

conn.commit()
conn.close()
print("Migration Chunk 3 completed successfully.")
