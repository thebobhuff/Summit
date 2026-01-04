"""Apply Supabase migrations to hosted database."""

import os
import sys
from pathlib import Path

# Check if psycopg2 is available
try:
    import psycopg2
except ImportError:
    print("Installing psycopg2-binary...")
    os.system("pip install psycopg2-binary")
    import psycopg2

# Database connection string from .env
DB_URL = "postgresql://postgres:Nagash90Undead!@db.sucmhvvhinajsxrkvcgm.supabase.co:5432/postgres"

def apply_migrations():
    """Apply all SQL migrations in order."""
    migrations_dir = Path(__file__).parent / "supabase" / "migrations"

    # Get all .sql files sorted
    migrations = sorted(migrations_dir.glob("*.sql"))

    if not migrations:
        print("No migration files found!")
        return False

    print(f"Found {len(migrations)} migration files")
    print(f"Connecting to database...")

    try:
        # Connect to database
        conn = psycopg2.connect(DB_URL)
        conn.autocommit = True
        cursor = conn.cursor()

        # Apply each migration
        for migration_file in migrations:
            print(f"\nApplying {migration_file.name}...")

            with open(migration_file, 'r', encoding='utf-8') as f:
                sql = f.read()

            try:
                cursor.execute(sql)
                print(f"[OK] {migration_file.name} applied successfully")
            except Exception as e:
                print(f"[FAIL] {migration_file.name} failed: {e}")
                # Continue with other migrations even if one fails
                continue

        cursor.close()
        conn.close()

        print("\n[OK] All migrations processed!")
        return True

    except Exception as e:
        print(f"[FAIL] Database connection failed: {e}")
        return False

if __name__ == "__main__":
    success = apply_migrations()
    sys.exit(0 if success else 1)
