# Summit Platform - Claude Code Context

## Project Overview

Summit is an Executive AI Productivity Suite that unifies fragmented workflows (Email, Calendar, Drive) into a proactive "Command Center" powered by AI agents.

## Tech Stack

### Frontend
- Next.js 14 (App Router) with TypeScript
- React 18+ with Server Components
- Aceternity ShadCN UI + Tailwind CSS
- Framer Motion for animations
- PWA via @ducanh2912/next-pwa

### Backend
- Python 3.11+ with FastAPI
- LangChain & LangGraph for AI agent orchestration
- OpenRouter API with Google Gemini models

### Infrastructure
- Supabase (PostgreSQL + Auth + Storage + Realtime + Vector)
- Server-side token encryption for OAuth credentials

## Project Structure

```
backend/
├── src/
│   ├── models/          # Pydantic models, DB schemas
│   ├── services/        # Business logic
│   ├── api/             # FastAPI routes
│   ├── agents/          # LangGraph agent definitions
│   └── core/            # Config, dependencies
└── tests/

frontend/
├── src/
│   ├── app/             # Next.js App Router pages
│   ├── components/
│   │   ├── ui/          # Aceternity/ShadCN components
│   │   ├── bento/       # Bento grid tiles
│   │   ├── email/       # Email components
│   │   ├── tasks/       # Task board components
│   │   └── layout/      # Navigation, sidebar
│   ├── lib/             # Utilities, API client
│   └── stores/          # State management
└── tests/

specs/001-summit-platform/
├── spec.md              # Feature specification
├── plan.md              # Implementation plan
├── research.md          # Technical research
├── data-model.md        # Database schema
├── quickstart.md        # Setup guide
├── contracts/           # API contracts (OpenAPI)
└── tasks.md             # Task breakdown
```

## Key Design Decisions

1. **AI Provider**: OpenRouter with Google Gemini for email triage, drafting, and intelligence
2. **Auth**: Supabase Auth with server-side OAuth token storage (encrypted)
3. **Real-time**: Supabase Realtime for live email/task updates
4. **PWA**: Full PWA support with offline caching
5. **UI**: Bento Grid aesthetic with Aceternity ShadCN components

## Color Palette

- Primary (Prussian Blue): #14213d
- Accent (Orange): #fca311
- Neutral (Alabaster Grey): #e5e5e5
- Black: #000000
- White: #ffffff

## Commands

```bash
# Frontend
cd frontend && npm run dev

# Backend
cd backend && uvicorn src.main:app --reload

# Database
npx supabase start
npx supabase db push
```

## Current Feature

001-summit-platform: Core platform with Dashboard, Email, Tasks, Calendar, and Intelligence modules.
