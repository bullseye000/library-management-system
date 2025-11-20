# backend/migrate_add_fine_and_faculty.py
import sqlite3

conn = sqlite3.connect('backend/database.db')
c = conn.cursor()

# create faculty table if missing
c.execute('''
CREATE TABLE IF NOT EXISTS faculty (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  faculty_id TEXT UNIQUE NOT NULL,
  password TEXT NOT NULL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
)
''')

# add fine column if missing
cols = [r[1] for r in c.execute("PRAGMA table_info(borrowed_books)").fetchall()]
if 'fine' not in cols:
    c.execute("ALTER TABLE borrowed_books ADD COLUMN fine INTEGER DEFAULT 0")

conn.commit()
conn.close()
print("Migration done.")
