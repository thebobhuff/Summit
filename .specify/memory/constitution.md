<!--
  Sync Impact Report
  ===================
  Version change: 0.0.0 (template) → 1.0.0

  Modified principles: N/A (initial population from template)

  Added sections:
  - I. Separation of Concerns
  - II. Security First
  - III. Performance & Responsiveness
  - IV. Independent Testability
  - V. Simplicity & YAGNI
  - Technology Constraints
  - Quality Gates
  - Governance

  Removed sections: None (template placeholders replaced)

  Templates requiring updates:
  - .specify/templates/plan-template.md: ✅ Already aligned (has Constitution Check section)
  - .specify/templates/spec-template.md: ✅ Already aligned (has measurable success criteria)
  - .specify/templates/tasks-template.md: ✅ Already aligned (has user story structure)

  Follow-up TODOs: None
-->

# Summit Platform Constitution

## Core Principles

### I. Separation of Concerns

Frontend and backend MUST be independently deployable services with clear API boundaries.

- Frontend (Next.js) handles UI, client-side state, and user interactions
- Backend (FastAPI) handles business logic, data access, and AI orchestration
- API contracts MUST be defined in OpenAPI format before implementation
- No direct database access from frontend; all data flows through backend APIs
- AI agents are backend responsibilities; frontend only consumes their outputs

### II. Security First

User data and credentials MUST be protected at rest and in transit.

- OAuth tokens MUST be stored server-side with encryption; clients NEVER receive raw tokens
- All API endpoints MUST validate authentication via Supabase session tokens
- Sensitive operations (email send, calendar modify) MUST include authorization checks
- Row-Level Security (RLS) MUST be enabled on all Supabase tables with user data
- API rate limiting MUST be implemented to prevent abuse
- User-facing error messages MUST NOT expose internal system details

### III. Performance & Responsiveness

The application MUST meet defined performance thresholds to deliver executive-grade UX.

- Dashboard initial load MUST complete in under 3 seconds on broadband connections
- API responses MUST return within 500ms at p95 under normal load
- System MUST support 1,000 concurrent users without degradation (p99 latency < 1 second)
- Real-time updates via Supabase Realtime MUST propagate within 2 seconds
- PWA MUST achieve Lighthouse scores of 90+ for Performance, Accessibility, and PWA categories
- Offline mode MUST queue user actions and sync within 30 seconds of reconnection

### IV. Independent Testability

Each user story MUST be independently implementable, testable, and deliverable.

- User stories SHOULD NOT have hard dependencies on other stories for basic functionality
- Backend services MUST be testable via pytest without requiring frontend
- Frontend components MUST be testable via Vitest/React Testing Library without requiring live backend
- API contracts MUST be validated via contract tests before integration
- Each phase checkpoint MUST result in a demonstrable, working increment

### V. Simplicity & YAGNI

Prefer simple, direct solutions over speculative abstractions.

- Do NOT add configuration, abstraction layers, or extensibility for hypothetical future requirements
- Three similar lines of code are better than a premature abstraction
- Only introduce patterns (repository, factory, etc.) when concrete complexity demands them
- Error handling SHOULD match the actual error surface; do NOT handle impossible scenarios
- Documentation SHOULD explain the "why" not just the "what"

## Technology Constraints

These technology choices are fixed for this project and MUST NOT be changed without explicit constitution amendment:

| Layer | Technology | Non-Negotiable |
|-------|------------|----------------|
| Frontend Framework | Next.js 14 (App Router) | YES |
| Frontend Language | TypeScript | YES |
| UI Components | Aceternity ShadCN + Tailwind | YES |
| Backend Framework | FastAPI (Python 3.11+) | YES |
| Database | Supabase (PostgreSQL) | YES |
| Auth | Supabase Auth | YES |
| AI Orchestration | LangChain/LangGraph | YES |
| AI Provider | OpenRouter with Google Gemini | YES |
| PWA | @ducanh2912/next-pwa | YES |

## Quality Gates

Before any phase can be marked complete, these gates MUST pass:

### Phase 2 (Foundational) Gate
- [ ] All database migrations applied successfully
- [ ] OAuth flow completes end-to-end (login → token storage → API call)
- [ ] Backend API returns 200 on health check
- [ ] Frontend builds without TypeScript errors
- [ ] RLS policies are in place for all tables

### User Story Completion Gate
- [ ] All acceptance scenarios from spec.md are demonstrable
- [ ] API endpoints match contract definitions
- [ ] No console errors in browser developer tools
- [ ] Mobile viewport renders correctly (375px minimum)

### Release Gate
- [ ] Lighthouse audit scores meet thresholds (90+ Performance, Accessibility, PWA)
- [ ] All P1 user stories complete and tested
- [ ] Quickstart.md validated end-to-end on fresh environment
- [ ] No CRITICAL or HIGH issues from /speckit.analyze

## Governance

This constitution supersedes all other development practices for the Summit Platform project.

**Amendment Procedure:**
1. Propose change with rationale in writing
2. Evaluate impact on existing spec, plan, and tasks artifacts
3. Update constitution with new version number
4. Propagate changes to affected artifacts
5. Document in Sync Impact Report

**Versioning Policy:**
- MAJOR: Principle removal or backward-incompatible redefinition
- MINOR: New principle or section added, material guidance expansion
- PATCH: Clarifications, wording improvements, typo fixes

**Compliance:**
- All spec, plan, and task artifacts MUST reference constitution principles where applicable
- Constitution Check in plan.md MUST pass before Phase 0 research begins
- /speckit.analyze MUST report zero constitution violations before /speckit.implement

**Version**: 1.0.0 | **Ratified**: 2026-01-01 | **Last Amended**: 2026-01-01
