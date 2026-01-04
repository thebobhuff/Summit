"""Get a Supabase auth token for the user."""

import psycopg2

DB_URL = "postgresql://postgres:Nagash90Undead!@db.sucmhvvhinajsxrkvcgm.supabase.co:5432/postgres"

conn = psycopg2.connect(DB_URL)
cursor = conn.cursor()

# We need to generate a session token.
# For now, let's check if we can create one manually or use the service role key
print("Since we need to trigger the sync, the easiest way is:")
print("")
print("1. Open http://localhost:3000/dashboard in your browser")
print("2. Click the refresh button (circular arrow icon) in the QuickActions tile")
print("3. This will call /api/briefing/refresh and sync your emails")
print("")
print("Alternatively, if you're logged in:")
print("- Open browser DevTools (F12)")
print("- Go to Application > Local Storage > http://localhost:3000")
print("- Find the Supabase session token")
print("- Then run: curl -X POST http://localhost:8000/api/briefing/refresh -H \"Authorization: Bearer YOUR_TOKEN\"")

cursor.close()
conn.close()
