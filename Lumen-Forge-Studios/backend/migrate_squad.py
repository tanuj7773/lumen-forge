"""
Squad system DB migration — adds invite_code, game, is_persistent, description to teams.
Run once: python migrate_squad.py
"""
import sqlite3

conn = sqlite3.connect("lumenforge.db")
c = conn.cursor()

cols_to_add = [
    ("invite_code", "VARCHAR(32)"),
    ("game", "VARCHAR(50) DEFAULT 'bgmi'"),
    ("is_persistent", "BOOLEAN DEFAULT 1"),
    ("description", "TEXT"),
]

for col, col_def in cols_to_add:
    try:
        c.execute(f"ALTER TABLE teams ADD COLUMN {col} {col_def}")
        print(f"  Added: {col}")
    except sqlite3.OperationalError as e:
        if "duplicate column" in str(e).lower():
            print(f"  Skip (exists): {col}")
        else:
            print(f"  ERROR on {col}: {e}")

conn.commit()
conn.close()
print("Migration done.")
