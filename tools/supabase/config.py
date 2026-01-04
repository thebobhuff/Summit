import os
import re
from pathlib import Path
from typing import Optional

def get_project_root() -> Path:
    # tools/supabase/config.py -> tools/supabase -> tools -> root
    return Path(__file__).resolve().parents[2]

def load_env_file(env_path: Path) -> dict[str, str]:
    env_vars = {}
    if not env_path.exists():
        return env_vars
    
    content = env_path.read_text(encoding='utf-8')
    for line in content.splitlines():
        line = line.strip()
        if not line or line.startswith('#'):
            continue
        
        match = re.match(r'^([^=]+)=(.*)$', line)
        if match:
            key = match.group(1).strip()
            value = match.group(2).strip()
            # Remove quotes if present
            if (value.startswith('"') and value.endswith('"')) or \
               (value.startswith("'") and value.endswith("'")):
                value = value[1:-1]
            env_vars[key] = value
    return env_vars

def get_db_connection_string() -> str:
    root = get_project_root()
    env_path = root / '.env'
    env_vars = load_env_file(env_path)
    
    conn_string = env_vars.get('SUPABASE_DB_CONNECTION_STRING')
    if not conn_string:
        # Fallback to constructing from components if available
        # But user specifically said use the connection string in .env
        raise ValueError("SUPABASE_DB_CONNECTION_STRING not found in .env")
    
    # Ensure sslmode=require for Supabase
    if 'sslmode=' not in conn_string:
        separator = '&' if '?' in conn_string else '?'
        conn_string = f"{conn_string}{separator}sslmode=require"
        
    return conn_string

def get_migrations_dir() -> Path:
    return get_project_root() / 'supabase' / 'migrations'
