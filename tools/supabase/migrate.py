import asyncio
import argparse
import sys
from pathlib import Path
from typing import List, Set, Tuple

# Add project root to sys.path to allow imports
project_root = Path(__file__).resolve().parents[2]
sys.path.append(str(project_root))

try:
    import asyncpg
except ImportError:
    print("Error: asyncpg is required. Please install it or run in an environment that has it.")
    print("Try: pip install asyncpg")
    sys.exit(1)

from tools.supabase.config import get_db_connection_string, get_migrations_dir

class MigrationRunner:
    def __init__(self):
        self.conn_string = get_db_connection_string()
        self.migrations_dir = get_migrations_dir()

    async def get_applied_migrations(self, conn) -> Set[str]:
        # Ensure schema and table exist
        await conn.execute("""
            CREATE SCHEMA IF NOT EXISTS supabase_migrations;
            CREATE TABLE IF NOT EXISTS supabase_migrations.schema_migrations (
                version text PRIMARY KEY,
                statements text[],
                name text
            );
        """)
        
        rows = await conn.fetch("SELECT version FROM supabase_migrations.schema_migrations")
        return {r['version'] for r in rows}

    def get_local_migrations(self) -> List[Tuple[str, Path]]:
        migrations = []
        for f in self.migrations_dir.glob('*.sql'):
            # Extract version from filename (e.g., "20240106000000_name.sql" -> "20240106000000")
            # or "00001_extensions.sql" -> "00001"
            parts = f.name.split('_', 1)
            if parts:
                version = parts[0]
                migrations.append((version, f))
        
        # Sort by version
        return sorted(migrations, key=lambda x: x[0])

    async def apply_migration(self, conn, version: str, file_path: Path):
        print(f"Applying migration {version} ({file_path.name})...")
        sql = file_path.read_text(encoding='utf-8')
        
        async with conn.transaction():
            # Execute the SQL
            await conn.execute(sql)
            
            # Record the migration
            await conn.execute("""
                INSERT INTO supabase_migrations.schema_migrations (version, name)
                VALUES ($1, $2)
            """, version, file_path.name)
        print(f"  -> Applied {version}")

    async def repair_migration(self, conn, version: str, file_path: Path):
        print(f"Repairing migration {version} (marking as applied)...")
        async with conn.transaction():
            await conn.execute("""
                INSERT INTO supabase_migrations.schema_migrations (version, name)
                VALUES ($1, $2)
                ON CONFLICT (version) DO NOTHING
            """, version, file_path.name)
        print(f"  -> Repaired {version}")

    async def run(self, command: str, target_version: str = None):
        print(f"Connecting to database...")
        try:
            conn = await asyncpg.connect(self.conn_string)
        except Exception as e:
            print(f"Failed to connect: {e}")
            return

        try:
            applied = await self.get_applied_migrations(conn)
            local = self.get_local_migrations()
            
            pending = [m for m in local if m[0] not in applied]
            
            print(f"Found {len(local)} local migrations.")
            print(f"Found {len(applied)} applied migrations.")
            print(f"Pending migrations: {len(pending)}")
            
            if not pending:
                print("Database is up to date.")
                return

            for version, path in pending:
                # If target_version is specified, skip others
                if target_version and version != target_version:
                    continue

                if command == 'up':
                    try:
                        await self.apply_migration(conn, version, path)
                    except Exception as e:
                        print(f"Error applying migration {version}: {e}")
                        # Stop on error
                        break
                elif command == 'repair':
                    await self.repair_migration(conn, version, path)
                    
        finally:
            await conn.close()

async def main():
    parser = argparse.ArgumentParser(description="Supabase Migration Tool")
    parser.add_argument('command', choices=['up', 'repair'], help="Command to run: 'up' to apply migrations, 'repair' to mark pending as applied")
    parser.add_argument('--version', help="Specific version to target (optional)")
    
    args = parser.parse_args()
    
    runner = MigrationRunner()
    await runner.run(args.command, args.version)

if __name__ == '__main__':
    asyncio.run(main())
