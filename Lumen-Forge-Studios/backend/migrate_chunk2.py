"""
Database migration script for Chunk 2:
Adds extended profile fields to users table and creates user_sessions table.
"""
import sqlite3
import os

db_path = os.path.join(os.path.dirname(__file__), "lumenforge.db")
print(f"Connecting to database at {db_path}...")
conn = sqlite3.connect(db_path)
cursor = conn.cursor()

# Get existing columns in users
cursor.execute("PRAGMA table_info(users)")
existing_cols = {col[1] for col in cursor.fetchall()}
print(f"Existing columns in 'users': {len(existing_cols)}")

columns_to_add = [
    ("preferred_language", "VARCHAR(50) DEFAULT 'English'"),
    ("preferred_role", "VARCHAR(50) DEFAULT 'Assaulter'"),
    ("gaming_profile_links", "VARCHAR(1000)"),
    ("phone_verified", "BOOLEAN DEFAULT 0"),
    ("notification_preferences", "VARCHAR(1000)"),
    ("account_deletion_requested", "BOOLEAN DEFAULT 0"),
    ("account_deletion_requested_at", "DATETIME"),
    ("last_login_at", "DATETIME"),
    ("last_login_ip", "VARCHAR(50)"),
]

for col_name, col_type in columns_to_add:
    if col_name not in existing_cols:
        sql = f"ALTER TABLE users ADD COLUMN {col_name} {col_type}"
        print(f"Executing: {sql}")
        cursor.execute(sql)
    else:
        print(f"Column '{col_name}' already exists.")

# Create user_sessions table if not exists
cursor.execute("""
CREATE TABLE IF NOT EXISTS user_sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    device_info VARCHAR(255),
    ip_address VARCHAR(50),
    last_active DATETIME NOT NULL,
    is_revoked BOOLEAN NOT NULL DEFAULT 0,
    created_at DATETIME NOT NULL
)
""")
cursor.execute("CREATE INDEX IF NOT EXISTS ix_user_sessions_user_id ON user_sessions (user_id)")
print("Table 'user_sessions' created/verified.")

conn.commit()
conn.close()
print("Migration Chunk 2 completed successfully.")
