# Summit AI Copilot Instructions

## Project Overview
Summit is an Executive AI Productivity Suite - a PWA that unifies Gmail, Calendar, and Drive workflows into a proactive command center powered by AI agents (OpenRouter/Gemini).

**Tech Stack**: Next.js 14 (App Router) + FastAPI + Supabase (PostgreSQL + Auth + Realtime) + LangGraph agents

## Architecture & Data Flow

### Service-Based Backend (FastAPI)
Backend follows a **service layer pattern**:
- `src/api/*/router.py` - FastAPI route handlers (thin, delegates to services)
- `src/services/*_service.py` - Business logic and external API calls (Gmail, Calendar)
- `src/agents/*/agent.py` - LangGraph AI agents for triage, drafting, intelligence
- `src/models/*.py` - Pydantic models (use `SummitBaseModel` base class)
- `src/core/` - Shared utilities (auth, config, Supabase client, OpenRouter client)

**Example pattern**: Email categorization flow:
1. User hits `GET /api/emails` → [emails/router.py](backend/src/api/emails/router.py)
2. Router calls `TriageService(user_id).categorize_emails()`
3. Service calls `TriageAgent().categorize_batch()` (LangGraph agent)
4. Agent uses OpenRouter (Gemini) to categorize, stores results in Supabase
5. Router returns paginated results

**Key service classes** (all take `user_id` in `__init__`):
- `EmailService` - Gmail fetch/sync via Google Workspace API
- `TriageService` - AI-powered email categorization (FOCUS/REVIEW/JUNK)
- `DraftingService` - AI email draft generation with tone adjustment
- `CalendarSyncService` - Google Calendar integration
- `TaskService` - Task CRUD and delegation tracking

### Authentication Flow
**Critical**: Token encryption pattern for OAuth security
1. Frontend: Supabase OAuth (Google provider) with extended scopes ([AuthProvider.tsx](frontend/src/providers/AuthProvider.tsx))
2. Backend: JWT validation via `get_current_user` dependency ([core/auth.py](backend/src/core/auth.py))
3. **Google tokens stored encrypted** in Supabase `user_tokens` table
4. Services fetch/decrypt tokens per-request via `TokenService`

**When adding new endpoints**: Always use `current_user: CurrentUser = Depends(get_current_user)` dependency.

### Frontend Patterns
- **API Client**: Singleton `api` from [lib/api.ts](frontend/src/lib/api.ts) - auto-injects Supabase session token
- **Auth State**: Global `useAuth()` hook from `AuthProvider` - wraps all pages in [layout.tsx](frontend/src/app/layout.tsx)
- **UI Components**: Aceternity ShadCN components in [components/ui/](frontend/src/components/ui/)
- **Bento Grid**: Dashboard uses modular tile layout (see [PRD](docs/PRD.md) section 1.2)

**Color Palette** (from [spec](specs/001-summit-platform/spec.md)):
- Primary: `#14213d` (Prussian Blue) - nav, headers
- Accent: `#fca311` (Orange) - CTAs, urgent items
- Neutral: `#e5e5e5` (Alabaster Grey) - backgrounds

## Development Workflows

### Running the Stack
Use VS Code tasks (defined in `.vscode/tasks.json`):
- `Run All` - Starts Supabase, Backend, Frontend concurrently
- Individual: `Start Supabase`, `Start Backend`, `Start Frontend`

**Manual commands**:
```bash
# Supabase (local dev DB/Auth)
npx supabase start

# Backend (from /backend)
.venv/Scripts/uvicorn.exe src.main:app --reload

# Frontend (from /frontend)
npm run dev
```

**First-time setup**:
1. Copy `backend/.env.example` to `.env` - fill in Supabase keys and Google OAuth credentials
2. Run `npx supabase start` - copy anon/service keys to `.env`
3. Apply migrations: `npx supabase db push`

### Testing Strategy
Contract tests validate API against OpenAPI spec ([specs/001-summit-platform/contracts/openapi.yaml](specs/001-summit-platform/contracts/openapi.yaml)):
- Run: `pytest backend/tests/contract/` 
- Pattern: [conftest.py](backend/tests/contract/conftest.py) loads OpenAPI spec, validates response schemas
- **Skipped tests**: Auth-required tests skip by default (use `--run-skipped` with valid token)

### Database Migrations
Supabase migrations in [supabase/migrations/](supabase/migrations/):
- Schema pattern: `emails`, `tasks`, `meetings` tables all have `user_id` FK to `user_profiles`
- Key fields: `category` (emails), `status` (tasks), `embedding` (vector search)
- **When modifying schema**: Create new migration file, run `npx supabase db push`

## AI Agent Conventions

### OpenRouter Integration
All agents use [core/openrouter.py](backend/src/core/openrouter.py) wrapper:
```python
from src.core.openrouter import get_openrouter_client

client = get_openrouter_client()  # Uses AI_DEFAULT_MODEL from config
response = await client.chat_completion(messages=[...])
```

Default model: `google/gemini-2.0-flash-exp:free` (from [config.py](backend/src/core/config.py))

### Triage Agent Pattern
[TriageAgent](backend/src/agents/triage/agent.py) demonstrates the agent architecture:
- **VIP Fast Path**: Checks VIP senders list before LLM call (instant FOCUS categorization)
- **Batch Processing**: Groups emails (10 per batch) to reduce API calls
- **Learning Loop**: Accepts `recent_corrections` to improve from user feedback
- **Graceful Degradation**: Falls back to individual categorization if batch fails

**When creating new agents**: Follow this structure:
1. Create `src/agents/<name>/agent.py` with main agent class
2. Create `src/agents/<name>/prompts.py` for system/user prompts
3. Use `TypedDict` for structured outputs (enables JSON schema validation)
4. Implement fallback behavior for LLM failures

## Project-Specific Patterns

### Email Source-to-Task Flow
Tasks can originate from emails (see [task.py](backend/src/models/task.py)):
- `source_type: Literal["email", "manual", "meeting"]`
- `source_id: str` - Gmail message ID for email-sourced tasks
- UI shows source indicator and links back to original email

### Rate Limiting
[RateLimitMiddleware](backend/src/core/rate_limit.py) applies sliding window limits:
- 100 requests/minute per IP (burst protection)
- Exempts health check endpoints

### PWA Configuration
[manifest.json](frontend/public/manifest.json) + service worker pattern:
- Icons in `frontend/public/icons/` (192x192, 512x512)
- Theme color: `#14213d` (matches [layout.tsx](frontend/src/app/layout.tsx) viewport)

## Common Gotchas

1. **Supabase Client**: Backend uses `get_supabase_admin_client()` (service role) for server operations, NOT anon key
2. **Environment Variables**: Frontend env vars MUST be prefixed `NEXT_PUBLIC_` to be accessible in browser
3. **Gmail API Scopes**: Defined in [AuthProvider.tsx](frontend/src/providers/AuthProvider.tsx) - must request all scopes upfront during OAuth
4. **Token Refresh**: Google tokens expire; `TokenService` handles refresh automatically using stored refresh token
5. **Email Body Parsing**: [gmail_service.py](backend/src/services/gmail_service.py) handles multipart MIME (text + HTML) - always decode base64url with padding

## Key Files Reference
- [PRD](docs/PRD.md) - Product requirements and UI specifications
- [Spec](specs/001-summit-platform/spec.md) - User stories and acceptance criteria  
- [Data Model](specs/001-summit-platform/data-model.md) - Database schema documentation
- [OpenAPI Contract](specs/001-summit-platform/contracts/openapi.yaml) - API specification
- [Main App](backend/src/main.py) - FastAPI app factory with CORS/middleware setup
- [API Client](frontend/src/lib/api.ts) - Frontend HTTP client with auth injection
