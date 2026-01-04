#!/bin/bash
# Apply all Supabase migrations to hosted database

# Database connection from .env
DB_URL="postgresql://postgres:Nagash90Undead!@db.sucmhvvhinajsxrkvcgm.supabase.co:5432/postgres"

echo "Applying migrations to hosted Supabase..."

# Apply migrations in order
for migration in supabase/migrations/*.sql; do
    echo "Applying $(basename $migration)..."
    psql "$DB_URL" -f "$migration" 2>&1
    if [ $? -eq 0 ]; then
        echo "✓ $(basename $migration) applied successfully"
    else
        echo "✗ $(basename $migration) failed"
        exit 1
    fi
done

echo ""
echo "All migrations applied successfully!"
