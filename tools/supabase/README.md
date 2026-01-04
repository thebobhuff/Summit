# Supabase Tools

This directory contains Python scripts to manage the Supabase database, specifically for environments where the Supabase CLI or Docker is not available or convenient.

## Prerequisites

- Python 3.11+
- `asyncpg` installed (`pip install asyncpg`)
- `.env` file in the project root with `SUPABASE_DB_CONNECTION_STRING`.

## Tools

### `migrate.py`

Manages database migrations.

**Usage:**

```bash
# Apply pending migrations
python tools/supabase/migrate.py up

# Mark pending migrations as applied (without running SQL)
python tools/supabase/migrate.py repair

# Mark a specific version as applied
python tools/supabase/migrate.py repair --version 00005
```

### `inspect_table.py`

Inspects the columns and types of a table in the remote database.

**Usage:**

```bash
python tools/supabase/inspect_table.py tasks
```

### `config.py`

Shared configuration module that reads the `.env` file and constructs the database connection string.
