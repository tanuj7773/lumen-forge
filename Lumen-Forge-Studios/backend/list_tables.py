import sqlite3
conn = sqlite3.connect('lumenforge.db')
c = conn.cursor()
c.execute("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name")
tables = [r[0] for r in c.fetchall()]
print(tables)
conn.close()
