"""Check if emails have to_addresses and cc_addresses."""

import psycopg2
import json

DB_URL = "postgresql://postgres:Nagash90Undead!@db.sucmhvvhinajsxrkvcgm.supabase.co:5432/postgres"

conn = psycopg2.connect(DB_URL)
cursor = conn.cursor()

# Get a sample email to check fields
cursor.execute("""
    SELECT id, subject, to_addresses, cc_addresses, body_text, body_html
    FROM emails
    WHERE user_id = '0bde9dbb-1536-442e-8f91-36ae314f2d82'
    LIMIT 1
""")

row = cursor.fetchone()
if row:
    print("Sample email:")
    print(f"ID: {row[0]}")
    print(f"Has to_addresses: {row[2] is not None}")
    print(f"Has cc_addresses: {row[3] is not None}")
    print(f"Has body_text: {row[4] is not None}")
    print(f"Has body_html: {row[5] is not None}")
    if row[2]:
        print(f"To addresses type: {type(row[2])}")
    if row[3]:
        print(f"CC addresses type: {type(row[3])}")
else:
    print("No emails found")

cursor.close()
conn.close()
