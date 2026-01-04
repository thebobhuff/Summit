import asyncio
import asyncpg
import sys
from pathlib import Path

# Add project root to sys.path
project_root = Path(__file__).resolve().parents[2]
sys.path.append(str(project_root))

from tools.supabase.config import get_db_connection_string

import argparse

# ... imports ...

async def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('table', help="Table name to inspect")
    args = parser.parse_args()

    conn_string = get_db_connection_string()
    conn = await asyncpg.connect(conn_string)
    try:
        rows = await conn.fetch("SELECT column_name, data_type, udt_name FROM information_schema.columns WHERE table_name = $1", args.table)
        if not rows:
            print(f"Table '{args.table}' not found or has no columns.")
            return
            
        print(f"Columns for table '{args.table}':")
        for r in rows:
            print(f"{r['column_name']}: {r['data_type']} ({r['udt_name']})")
    finally:
        await conn.close()

if __name__ == '__main__':
    asyncio.run(main())
