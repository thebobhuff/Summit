# Implementation Plan: Summit Executive AI Productivity Suite

**Branch**: `001-summit-platform` | **Date**: 2025-12-31 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `/specs/001-summit-platform/spec.md`

## Summary

Summit is an executive AI productivity suite that unifies fragmented workflows (Email, Calendar, Drive) into a proactive "Command Center" powered by AI agents. The platform is built as a PWA with a Next.js frontend and Python FastAPI backend, using Supabase for data persistence and auth, and OpenRouter/Google Gemini for AI capabilities.

## Technical Context

**Frontend Stack**:
- Next.js 14 (App Router) with TypeScript
- React 18+ with Server Components
- Aceternity ShadCN UI + Tailwind CSS
- Framer Motion for animations
- @ducanh2912/next-pwa for PWA capabilities

**Backend Stack**:
- Python 3.11+ with FastAPI
- LangChain & LangGraph for AI agent orchestration
- OpenRouter API with Google Gemini models

**Infrastructure**:
- Supabase (PostgreSQL + Auth + Storage + Realtime + Vector)
- Server-side token encryption for OAuth credentials

**Testing**:
- Frontend: Vitest + React Testing Library + Playwright (E2E)
- Backend: pytest + httpx for API testing

**Target Platform**: Web (Desktop + Mobile PWA), modern browsers (Chrome, Safari, Firefox, Edge)

**Project Type**: Web application (frontend + backend separation)

**Performance Goals**:
- Dashboard load: < 3 seconds
- API responses: < 500ms p95
- 1,000 concurrent users
- Lighthouse PWA score: 90+

**Constraints**:
- Initial email sync: 30 days
- Data retention: 12 months rolling
- Google Workspace only (no other email providers)
- English language only for MVP

**Scale/Scope**:
- Single-tenant (one user per account)
- 6 key entities (User, Task, Email, Meeting, Interaction, Document)
- 4 main modules (Dashboard, Email, Tasks, Intelligence)

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

Validated against Summit Platform Constitution v1.0.0 (2026-01-01):

| Principle | Status | Validation |
|-----------|--------|------------|
| I. Separation of Concerns | ✅ PASS | Frontend/Backend split; API contracts in contracts/; AI agents in backend only |
| II. Security First | ✅ PASS | Server-side token encryption (T039); RLS on all tables (T012); session-based auth |
| III. Performance & Responsiveness | ✅ PASS | 3s dashboard target (SC-001); 500ms API p95 (plan.md); Lighthouse 90+ (T173) |
| IV. Independent Testability | ✅ PASS | User stories independently testable; pytest backend; Vitest frontend |
| V. Simplicity & YAGNI | ✅ PASS | Standard web app architecture; no speculative abstractions |

**Technology Constraints**: All technologies match constitution (Next.js 14, FastAPI, Supabase, @ducanh2912/next-pwa, OpenRouter/Gemini).

No constitution violations detected. Proceeding with implementation.

## Project Structure

### Documentation (this feature)

```text
specs/001-summit-platform/
├── plan.md              # This file
├── research.md          # Phase 0 output
├── data-model.md        # Phase 1 output
├── quickstart.md        # Phase 1 output
├── contracts/           # Phase 1 output (OpenAPI specs)
└── tasks.md             # Phase 2 output (/speckit.tasks command)
```

### Source Code (repository root)

```text
# Web Application Structure

backend/
├── src/
│   ├── models/          # Pydantic models, DB schemas
│   ├── services/        # Business logic (Gmail, Calendar, AI agents)
│   ├── api/             # FastAPI routes
│   │   ├── auth/        # OAuth endpoints
│   │   ├── emails/      # Email CRUD + triage
│   │   ├── tasks/       # Task management
│   │   ├── calendar/    # Calendar sync
│   │   ├── intelligence/# News feed, dossiers
│   │   └── briefing/    # Dashboard data aggregation
│   ├── agents/          # LangGraph agent definitions
│   │   ├── triage/      # Email categorization agent
│   │   ├── drafting/    # Email composition agent
│   │   └── intelligence/# News/dossier generation agent
│   └── core/            # Config, dependencies, middleware
├── tests/
│   ├── unit/
│   ├── integration/
│   └── contract/
└── requirements.txt

frontend/
├── src/
│   ├── app/             # Next.js App Router pages
│   │   ├── (auth)/      # Auth routes (login, callback)
│   │   ├── dashboard/   # Command Center
│   │   ├── inbox/       # Email client
│   │   ├── tasks/       # Task board
│   │   ├── intelligence/# News & dossiers
│   │   └── settings/    # User preferences
│   ├── components/
│   │   ├── ui/          # Aceternity/ShadCN components
│   │   ├── bento/       # Bento grid tiles
│   │   ├── email/       # Email-specific components
│   │   ├── tasks/       # Task board components
│   │   └── layout/      # Navigation, sidebar, header
│   ├── lib/             # Utilities, API client, hooks
│   ├── stores/          # State management (Zustand/Context)
│   └── styles/          # Tailwind config, global styles
├── tests/
│   ├── unit/
│   ├── integration/
│   └── e2e/
├── public/              # PWA assets (manifest, icons, sw)
└── package.json

shared/
└── types/               # Shared TypeScript types (optional)
```

**Structure Decision**: Web application with separate frontend (Next.js) and backend (FastAPI) directories. This enables independent deployment, clear API contracts, and team parallelization.

## Complexity Tracking

No constitution violations requiring justification.
