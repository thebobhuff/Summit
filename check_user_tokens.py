"""Check if user tokens are stored."""

import psycopg2

DB_URL = "postgresql://postgres:Nagash90Undead!@db.sucmhvvhinajsxrkvcgm.supabase.co:5432/postgres"

conn = psycopg2.connect(DB_URL)
cursor = conn.cursor()

# Check users
cursor.execute("SELECT id, email FROM auth.users ORDER BY created_at DESC LIMIT 5")
users = cursor.fetchall()
print(f"Users in database: {len(users)}")
for user in users:
    print(f"  - {user[0]}: {user[1]}")

# Check user_tokens
cursor.execute("SELECT user_id, provider, created_at FROM user_tokens")
tokens = cursor.fetchall()
print(f"\nUser tokens: {len(tokens)}")
for token in tokens:
    print(f"  - User: {token[0]}, Provider: {token[1]}, Created: {token[2]}")

# Check emails
cursor.execute("SELECT COUNT(*) FROM emails")
email_count = cursor.fetchone()[0]
print(f"\nEmails in database: {email_count}")

cursor.close()
conn.close()
