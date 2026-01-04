-- Summit Platform: Database Extensions
-- Migration: 00001_extensions.sql

-- Enable pgcrypto for UUID generation and token encryption
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Enable pgvector for AI embeddings and semantic search
CREATE EXTENSION IF NOT EXISTS "vector";
