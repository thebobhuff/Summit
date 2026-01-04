"""Check database tables."""

import psycopg2

DB_URL = "postgresql://postgres:Nagash90Undead!@db.sucmhvvhinajsxrkvcgm.supabase.co:5432/postgres"

conn = psycopg2.connect(DB_URL)
cursor = conn.cursor()

# Check what tables exist
cursor.execute("""
    SELECT table_name
    FROM information_schema.tables
    WHERE table_schema = 'public'
    AND table_type = 'BASE TABLE'
    ORDER BY table_name
""")

tables = cursor.fetchall()
print(f"Found {len(tables)} tables in public schema:\n")
for table in tables:
    print(f"  - {table[0]}")

cursor.close()
conn.close()

print("\nDatabase is ready!")
