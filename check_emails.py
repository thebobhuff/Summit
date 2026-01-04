"""Check emails in database."""

import psycopg2

DB_URL = "postgresql://postgres:Nagash90Undead!@db.sucmhvvhinajsxrkvcgm.supabase.co:5432/postgres"

conn = psycopg2.connect(DB_URL)
cursor = conn.cursor()

# Check email counts by category
cursor.execute("""
    SELECT category, is_read, COUNT(*)
    FROM emails
    WHERE user_id = '0bde9dbb-1536-442e-8f91-36ae314f2d82'
    GROUP BY category, is_read
    ORDER BY category, is_read
""")

print("Email breakdown:")
print("-" * 50)
for row in cursor.fetchall():
    category = row[0] or "UNCATEGORIZED"
    read_status = "READ" if row[1] else "UNREAD"
    count = row[2]
    print(f"{category:15} {read_status:10} {count:5}")

# Total count
cursor.execute("SELECT COUNT(*) FROM emails WHERE user_id = '0bde9dbb-1536-442e-8f91-36ae314f2d82'")
total = cursor.fetchone()[0]
print("-" * 50)
print(f"TOTAL: {total}")

# Check meetings
cursor.execute("SELECT COUNT(*) FROM meetings WHERE user_id = '0bde9dbb-1536-442e-8f91-36ae314f2d82'")
meetings = cursor.fetchone()[0]
print(f"\nMeetings synced: {meetings}")

cursor.close()
conn.close()
