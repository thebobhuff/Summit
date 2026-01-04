# Tasks: Summit Executive AI Productivity Suite

**Input**: Design documents from `/specs/001-summit-platform/`
**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions

## Path Conventions

- **Backend**: `backend/src/` (Python FastAPI)
- **Frontend**: `frontend/src/` (Next.js)
- **Database**: Supabase migrations

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Project initialization and basic structure

- [x] T001 Create project structure with backend/ and frontend/ directories per plan.md
- [x] T002 [P] Initialize Next.js 14 project with TypeScript in frontend/
- [x] T003 [P] Initialize Python FastAPI project with Poetry/pip in backend/
- [x] T004 [P] Configure ESLint, Prettier for frontend in frontend/.eslintrc.js
- [x] T005 [P] Configure Ruff, Black for backend in backend/pyproject.toml
- [x] T006 [P] Setup Tailwind CSS with custom color palette in frontend/tailwind.config.ts
- [x] T007 [P] Install and configure ShadCN UI base components in frontend/src/components/ui/
- [x] T008 [P] Setup Supabase CLI and local development in supabase/
- [x] T009 Create environment configuration files (.env.example for both frontend and backend)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core infrastructure that MUST be complete before ANY user story can be implemented

**CRITICAL**: No user story work can begin until this phase is complete

### Database Schema

- [x] T010 Enable pgcrypto and pgvector extensions in supabase/migrations/00001_extensions.sql
- [x] T011 Create user_profiles table in supabase/migrations/00002_user_profiles.sql
- [x] T012 Create user_tokens table with RLS in supabase/migrations/00003_user_tokens.sql
- [x] T013 Create emails table with indexes in supabase/migrations/00004_emails.sql
- [x] T014 Create tasks table with enums in supabase/migrations/00005_tasks.sql
- [x] T015 Create meetings table in supabase/migrations/00006_meetings.sql
- [x] T016 Create interactions table with vector index in supabase/migrations/00007_interactions.sql
- [x] T017 [P] Create email_feedback table in supabase/migrations/00008_email_feedback.sql
- [x] T018 [P] Create documents table in supabase/migrations/00009_documents.sql

### Backend Core

- [x] T019 Setup FastAPI app structure with CORS in backend/src/main.py
- [x] T020 [P] Create core config module in backend/src/core/config.py
- [x] T021 [P] Create Supabase client wrapper in backend/src/core/supabase.py
- [x] T022 [P] Create OpenRouter client wrapper in backend/src/core/openrouter.py
- [x] T023 Implement JWT middleware for auth in backend/src/core/auth.py
- [x] T023b Implement API rate limiting middleware in backend/src/core/rate_limit.py (Constitution II: Security First)
- [x] T024 Create base Pydantic models in backend/src/models/base.py
- [x] T025 [P] Create User model in backend/src/models/user.py
- [x] T026 [P] Create Email model in backend/src/models/email.py
- [x] T027 [P] Create Task model in backend/src/models/task.py
- [x] T028 [P] Create Meeting model in backend/src/models/meeting.py

### Frontend Core

- [x] T029 Setup Supabase client in frontend/src/lib/supabase.ts
- [x] T030 Create API client with fetch wrapper in frontend/src/lib/api.ts
- [x] T031 Create auth context/provider in frontend/src/providers/AuthProvider.tsx
- [x] T032 Setup app layout with sidebar structure in frontend/src/app/layout.tsx
- [x] T033 [P] Create Header component in frontend/src/components/layout/Header.tsx
- [x] T034 [P] Create Sidebar component in frontend/src/components/layout/Sidebar.tsx
- [x] T035 [P] Create MobileNav component in frontend/src/components/layout/MobileNav.tsx
- [x] T036 Create protected route wrapper in frontend/src/components/auth/ProtectedRoute.tsx

### Google OAuth Integration

- [x] T037 Implement Google OAuth initiation in backend/src/api/auth/google.py
- [x] T038 Implement OAuth callback handler in backend/src/api/auth/callback.py
- [x] T039 Create token storage service in backend/src/services/token_service.py
- [x] T040 Implement token refresh logic in backend/src/services/token_service.py
- [x] T041 Create Google Workspace service base in backend/src/services/google_workspace.py
- [x] T042 Create login page in frontend/src/app/(auth)/login/page.tsx
- [x] T043 Create OAuth callback page in frontend/src/app/(auth)/callback/page.tsx

### Contract Validation (Constitution I: Separation of Concerns)

- [x] T043b Validate OpenAPI contracts exist in specs/001-summit-platform/contracts/ for all Phase 3+ endpoints
- [x] T043c Create contract test scaffold in backend/tests/contract/ for endpoint validation

**Checkpoint**: Foundation ready - verify contracts/ directory contains valid OpenAPI specs before proceeding to Phase 3

---

## Phase 3: User Story 1 - Morning Briefing & Daily Overview (Priority: P1) MVP

**Goal**: Display personalized dashboard with urgent emails, meetings, and conflicts

**Independent Test**: Login and view dashboard showing email counts, today's meetings, and next meeting countdown

### Backend Implementation for US1

- [x] T044 [US1] Create Gmail service for fetching emails in backend/src/services/gmail_service.py
- [x] T045 [US1] Create Calendar service for fetching events in backend/src/services/calendar_service.py
- [x] T046 [US1] Implement email sync background task in backend/src/services/email_sync.py
- [x] T047 [US1] Implement calendar sync service in backend/src/services/calendar_sync.py
- [x] T048 [US1] Create briefing aggregation service in backend/src/services/briefing_service.py
- [x] T049 [US1] Implement conflict detection logic in backend/src/services/calendar_service.py
- [x] T050 [US1] Create GET /briefing endpoint in backend/src/api/briefing/router.py
- [x] T051 [US1] Create GET /briefing/next-meeting endpoint in backend/src/api/briefing/router.py
- [x] T052 [US1] Create GET /calendar/events endpoint in backend/src/api/calendar/router.py
- [x] T053 [US1] Create GET /calendar/conflicts endpoint in backend/src/api/calendar/router.py

### Frontend Implementation for US1

- [x] T054 [P] [US1] Create BentoGrid component in frontend/src/components/bento/BentoGrid.tsx
- [x] T055 [P] [US1] Create BentoCard component in frontend/src/components/bento/BentoCard.tsx
- [x] T056 [US1] Create BriefingTile component in frontend/src/components/bento/BriefingTile.tsx
- [x] T057 [US1] Create NextMeetingTile with countdown in frontend/src/components/bento/NextMeetingTile.tsx
- [x] T058 [US1] Create InboxPulseTile component in frontend/src/components/bento/InboxPulseTile.tsx
- [x] T059 [US1] Create QuickActionsTile component in frontend/src/components/bento/QuickActionsTile.tsx
- [x] T060 [US1] Create useBriefing hook in frontend/src/hooks/useBriefing.ts
- [x] T061 [US1] Create useNextMeeting hook in frontend/src/hooks/useNextMeeting.ts
- [x] T062 [US1] Build Dashboard page with Bento layout in frontend/src/app/dashboard/page.tsx
- [x] T063 [US1] Add real-time updates for briefing data in frontend/src/hooks/useBriefing.ts

**Checkpoint**: User Story 1 complete - Dashboard shows personalized briefing

---

## Phase 4: User Story 2 - Intelligent Email Triage (Priority: P1)

**Goal**: Auto-categorize emails into Focus/Review/Junk with learning from corrections

**Independent Test**: View inbox with emails pre-sorted by category, manually recategorize and see learning applied

### Backend Implementation for US2

- [x] T064 [US2] Create triage prompt templates in backend/src/agents/triage/prompts.py
- [x] T065 [US2] Implement TriageAgent with LangGraph in backend/src/agents/triage/agent.py
- [x] T066 [US2] Create email categorization service in backend/src/services/triage_service.py
- [x] T067 [US2] Implement VIP sender detection in backend/src/services/triage_service.py
- [x] T068 [US2] Create feedback learning service in backend/src/services/feedback_service.py
- [x] T069 [US2] Create GET /emails endpoint with category filter in backend/src/api/emails/router.py
- [x] T070 [US2] Create GET /emails/{id} endpoint in backend/src/api/emails/router.py
- [x] T071 [US2] Create PATCH /emails/{id} endpoint for category updates in backend/src/api/emails/router.py
- [x] T072 [US2] Implement feedback recording on category change in backend/src/api/emails/router.py
- [x] T073 [US2] Add triage to email sync process in backend/src/services/email_sync.py

### Frontend Implementation for US2

- [x] T074 [P] [US2] Create EmailList component in frontend/src/components/email/EmailList.tsx
- [x] T075 [P] [US2] Create EmailRow component in frontend/src/components/email/EmailRow.tsx
- [x] T076 [P] [US2] Create CategoryTabs component in frontend/src/components/email/CategoryTabs.tsx
- [x] T077 [US2] Create useEmails hook with category filter in frontend/src/hooks/useEmails.ts
- [x] T078 [US2] Implement category change handler in frontend/src/hooks/useEmails.ts
- [x] T079 [US2] Build Inbox page with category tabs in frontend/src/app/inbox/page.tsx
- [x] T080 [US2] Add click-based category reassignment in frontend/src/components/email/EmailRow.tsx
- [x] T081 [US2] Add real-time email updates via Supabase in frontend/src/hooks/useEmails.ts

**Checkpoint**: User Story 2 complete - Emails auto-categorized with learning

---

## Phase 5: User Story 3 - Email-to-Task Conversion (Priority: P2)

**Goal**: Convert email content to tasks with source linking

**Independent Test**: Open email, highlight text, click "Create Task", verify task appears with email link

### Backend Implementation for US3

- [x] T082 [US3] Create task creation service in backend/src/services/task_service.py
- [x] T083 [US3] Implement email-to-task linking in backend/src/services/task_service.py
- [x] T084 [US3] Create POST /tasks endpoint in backend/src/api/tasks/router.py
- [x] T085 [US3] Create GET /tasks endpoint in backend/src/api/tasks/router.py
- [x] T086 [US3] Add source_email_id handling in backend/src/api/tasks/router.py

### Frontend Implementation for US3

- [x] T087 [P] [US3] Create EmailDetail component in frontend/src/components/email/EmailDetail.tsx
- [x] T088 [P] [US3] Create CreateTaskDialog component in frontend/src/components/tasks/CreateTaskDialog.tsx
- [x] T089 [US3] Add text selection handler to EmailDetail in frontend/src/components/email/EmailDetail.tsx
- [x] T090 [US3] Create "Create Task" button in email view in frontend/src/components/email/EmailActions.tsx
- [x] T091 [US3] Build email detail page in frontend/src/app/inbox/[emailId]/page.tsx
- [x] T092 [US3] Add task creation from email flow in frontend/src/hooks/useTasks.ts

**Checkpoint**: User Story 3 complete - Tasks created from emails with linking

---

## Phase 6: User Story 4 - Unified Task Management (Priority: P2)

**Goal**: Kanban/List view with calendar blocking and delegation

**Independent Test**: Create tasks, view in Kanban, drag to calendar, delegate via email

### Backend Implementation for US4

- [x] T093 [US4] Implement task CRUD operations in backend/src/services/task_service.py
- [x] T094 [US4] Implement task reordering in backend/src/services/task_service.py
- [x] T095 [US4] Create calendar event from task in backend/src/services/task_service.py
- [x] T096 [US4] Implement task delegation with email in backend/src/services/task_service.py
- [x] T097 [US4] Create PATCH /tasks/{id} endpoint in backend/src/api/tasks/router.py
- [x] T098 [US4] Create DELETE /tasks/{id} endpoint in backend/src/api/tasks/router.py
- [x] T099 [US4] Create POST /tasks/{id}/block-time endpoint in backend/src/api/tasks/router.py
- [x] T100 [US4] Create POST /tasks/{id}/delegate endpoint in backend/src/api/tasks/router.py
- [x] T101 [US4] Create POST /tasks/reorder endpoint in backend/src/api/tasks/router.py

### Frontend Implementation for US4

- [x] T102 [P] [US4] Create TaskCard component in frontend/src/components/tasks/TaskCard.tsx
- [x] T103 [P] [US4] Create KanbanBoard component in frontend/src/components/tasks/KanbanBoard.tsx
- [x] T104 [P] [US4] Create TaskListView component in frontend/src/components/tasks/TaskListView.tsx
- [x] T105 [P] [US4] Create CalendarSidebar component in frontend/src/components/tasks/CalendarSidebar.tsx
- [x] T106 [US4] Create useTasks hook with CRUD in frontend/src/hooks/useTasks.ts
- [x] T107 [US4] Implement drag-and-drop for Kanban in frontend/src/components/tasks/KanbanBoard.tsx
- [x] T108 [US4] Implement drag-to-calendar blocking in frontend/src/components/tasks/TaskCard.tsx
- [x] T109 [US4] Create DelegateTaskDialog component in frontend/src/components/tasks/DelegateTaskDialog.tsx
- [x] T110 [US4] Build Tasks page with view toggle in frontend/src/app/tasks/page.tsx
- [x] T111 [US4] Add real-time task updates via Supabase in frontend/src/hooks/useTasks.ts

**Checkpoint**: User Story 4 complete - Full task management with calendar integration

---

## Phase 7: User Story 5 - AI-Powered Email Drafting (Priority: P2)

**Goal**: Generate draft replies using natural language commands

**Independent Test**: Open email, type drafting command, receive AI-generated draft

### Backend Implementation for US5

- [x] T112 [US5] Create drafting prompt templates in backend/src/agents/drafting/prompts.py
- [x] T113 [US5] Implement DraftingAgent with LangGraph in backend/src/agents/drafting/agent.py
- [x] T114 [US5] Create drafting service in backend/src/services/drafting_service.py
- [x] T115 [US5] Implement Drive file suggestion in backend/src/services/drive_service.py
- [x] T116 [US5] Create POST /emails/{id}/draft endpoint in backend/src/api/emails/router.py
- [x] T117 [US5] Create POST /emails/send endpoint in backend/src/api/emails/router.py

### Frontend Implementation for US5

- [x] T118 [P] [US5] Create DraftComposer component in frontend/src/components/email/DraftComposer.tsx
- [x] T119 [P] [US5] Create AttachmentSuggestions component in frontend/src/components/email/AttachmentSuggestions.tsx
- [x] T120 [US5] Create AI command input in email view in frontend/src/components/email/AIDraftInput.tsx
- [x] T121 [US5] Implement draft generation flow in frontend/src/hooks/useEmailDraft.ts
- [x] T122 [US5] Add draft editing and send in frontend/src/components/email/DraftComposer.tsx
- [x] T123 [US5] Integrate drafting into email detail view in frontend/src/app/inbox/[emailId]/page.tsx

**Checkpoint**: User Story 5 complete - AI drafting with attachments

---

## Phase 8: User Story 6 - Contextual Email Insights (Priority: P3)

**Goal**: Show sender profile, history, and related files in sidebar

**Independent Test**: Open email, see contextual sidebar with sender info and interaction history

### Backend Implementation for US6

- [x] T124 [US6] Create contact profile service in backend/src/services/contact_service.py
- [x] T125 [US6] Create interaction history service in backend/src/services/interaction_service.py
- [x] T126 [US6] Implement related document lookup in backend/src/services/drive_service.py
- [x] T127 [US6] Create GET /emails/{id}/context endpoint in backend/src/api/emails/router.py

### Frontend Implementation for US6

- [x] T128 [P] [US6] Create ContactProfile component in frontend/src/components/email/ContactProfile.tsx
- [x] T129 [P] [US6] Create InteractionHistory component in frontend/src/components/email/InteractionHistory.tsx
- [x] T130 [P] [US6] Create RelatedDocuments component in frontend/src/components/email/RelatedDocuments.tsx
- [x] T131 [US6] Create EmailContextSidebar component in frontend/src/components/email/EmailContextSidebar.tsx
- [x] T132 [US6] Create useEmailContext hook in frontend/src/hooks/useEmailContext.ts
- [x] T133 [US6] Integrate sidebar into email detail view in frontend/src/app/inbox/[emailId]/page.tsx

**Checkpoint**: User Story 6 complete - Contextual email insights available

---

## Phase 9: User Story 7 - Intelligence & News Feed (Priority: P3)

**Goal**: Show curated insights and auto-generated meeting dossiers

**Independent Test**: View intelligence feed, see meeting dossier before upcoming meeting

### Backend Implementation for US7

- [x] T134 [US7] Create intelligence prompt templates in backend/src/agents/intelligence/prompts.py
- [x] T135 [US7] Implement DossierAgent with LangGraph in backend/src/agents/intelligence/agent.py
- [x] T136 [US7] Create dossier generation service in backend/src/services/dossier_service.py
- [x] T137 [US7] Implement competitor mention detection in backend/src/services/intelligence_service.py
- [x] T138 [US7] Create news aggregation service in backend/src/services/intelligence_service.py
- [x] T139 [US7] Create GET /intelligence/feed endpoint in backend/src/api/intelligence/router.py
- [x] T140 [US7] Create GET /intelligence/dossier/{meetingId} endpoint in backend/src/api/intelligence/router.py
- [x] T141 [US7] Add scheduled dossier generation (15 min before meetings) in backend/src/services/dossier_service.py

### Frontend Implementation for US7

- [x] T142 [P] [US7] Create InsightCard component in frontend/src/components/intelligence/InsightCard.tsx
- [x] T143 [P] [US7] Create DossierView component in frontend/src/components/intelligence/DossierView.tsx
- [x] T144 [US7] Create IntelligenceFeed component in frontend/src/components/intelligence/IntelligenceFeed.tsx
- [x] T145 [US7] Create useIntelligence hook in frontend/src/hooks/useIntelligence.ts
- [x] T146 [US7] Create useDossier hook in frontend/src/hooks/useDossier.ts
- [x] T147 [US7] Build Intelligence page in frontend/src/app/intelligence/page.tsx
- [x] T148 [US7] Add dossier notification before meetings in frontend/src/components/layout/Header.tsx

**Checkpoint**: User Story 7 complete - Intelligence module with dossiers

---

## Phase 10: User Story 8 - PWA Installation & Offline Access (Priority: P3)

**Goal**: Full PWA with touch gestures and offline support

**Independent Test**: Install PWA on mobile, use swipe gestures, verify offline caching

### PWA Configuration

- [x] T149 [US8] Create PWA manifest in frontend/public/manifest.json
- [x] T150 [US8] Generate PWA icon set in frontend/public/icons/
- [x] T151 [US8] Configure next-pwa in frontend/next.config.js
- [x] T152 [US8] Create service worker config in frontend/src/lib/sw.ts
- [x] T153 [US8] Implement runtime caching strategies in frontend/next.config.js

### Mobile Optimizations

- [x] T154 [P] [US8] Add swipe gestures to EmailRow in frontend/src/components/email/EmailRow.tsx
- [x] T155 [P] [US8] Create SwipeableCard wrapper in frontend/src/components/ui/SwipeableCard.tsx
- [x] T156 [US8] Optimize touch targets throughout UI (40px minimum)
- [x] T157 [US8] Create MobileBottomNav component in frontend/src/components/layout/MobileBottomNav.tsx
- [x] T158 [US8] Add responsive breakpoints to all pages
- [x] T159 [US8] Implement offline indicator in frontend/src/components/layout/Header.tsx
- [x] T160 [US8] Add offline action queue in frontend/src/lib/offlineQueue.ts

**Checkpoint**: User Story 8 complete - PWA fully functional

---

## Phase 11: Polish & Cross-Cutting Concerns

**Purpose**: Improvements that affect multiple user stories

### Global Features

- [x] T161 [P] Implement CommandBar (cmd+k) in frontend/src/components/layout/CommandBar.tsx
- [x] T162 [P] Create POST /command endpoint in backend/src/api/command/router.py
- [x] T163 Implement FocusMode toggle in frontend/src/components/layout/Header.tsx
- [x] T164 Create Settings page in frontend/src/app/settings/page.tsx
- [x] T165 Implement user preferences API in backend/src/api/user/router.py

### Error Handling & Edge Cases

- [x] T166 [P] Create global error boundary in frontend/src/components/ErrorBoundary.tsx
- [x] T167 [P] Implement token reconnection flow in frontend/src/providers/AuthProvider.tsx
- [x] T168 [P] Add rate limit handling in backend/src/core/google_workspace.py
- [x] T169 Add loading skeletons to all major components

### Performance & Monitoring

- [x] T170 [P] Add structured logging in backend/src/core/logging.py
- [x] T171 [P] Add API response timing middleware in backend/src/core/middleware.py
- [x] T172 Optimize database queries with proper indexes
- [x] T173 Run Lighthouse audit and fix issues

### Documentation

- [x] T174 [P] Update README.md with setup instructions
- [x] T175 Run quickstart.md validation end-to-end

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies - can start immediately
- **Foundational (Phase 2)**: Depends on Setup completion - BLOCKS all user stories
- **User Stories (Phase 3-10)**: All depend on Foundational phase completion
  - US1 + US2 should complete first (P1 priority)
  - US3-US5 can proceed after (P2 priority)
  - US6-US8 can proceed last (P3 priority)
- **Polish (Phase 11)**: Depends on all desired user stories being complete

### User Story Dependencies

| Story | Priority | Depends On | Can Run Parallel With |
|-------|----------|------------|----------------------|
| US1 - Dashboard | P1 | Foundational only | US2 |
| US2 - Email Triage | P1 | Foundational only | US1 |
| US3 - Email-to-Task | P2 | US2 (email view) | US4, US5 |
| US4 - Task Management | P2 | US1 (calendar data) | US3, US5 |
| US5 - AI Drafting | P2 | US2 (email view) | US3, US4 |
| US6 - Email Insights | P3 | US2 (email view) | US7, US8 |
| US7 - Intelligence | P3 | US1 (calendar data) | US6, US8 |
| US8 - PWA | P3 | None | US6, US7 |

### Within Each User Story

- Backend models → Backend services → Backend endpoints
- Frontend components (parallel) → Frontend hooks → Frontend pages
- Integration and real-time last

---

## Parallel Opportunities

### Phase 1 - All Setup tasks with [P] can run in parallel:
```
T002 (Next.js init) || T003 (FastAPI init)
T004 (ESLint) || T005 (Ruff) || T006 (Tailwind) || T007 (ShadCN) || T008 (Supabase)
```

### Phase 2 - Database migrations can run in sequence, code in parallel:
```
# After migrations complete:
T020 (config) || T021 (supabase) || T022 (openrouter)
T025 (User model) || T026 (Email model) || T027 (Task model) || T028 (Meeting model)
T033 (Header) || T034 (Sidebar) || T035 (MobileNav)
```

### Phase 3 (US1) - Parallel Frontend Components:
```
T054 (BentoGrid) || T055 (BentoCard)
# After base components:
T056 (BriefingTile) || T057 (NextMeetingTile) || T058 (InboxPulseTile) || T059 (QuickActionsTile)
```

### Phase 4 (US2) - Parallel Components:
```
T074 (EmailList) || T075 (EmailRow) || T076 (CategoryTabs)
```

---

## Implementation Strategy

### MVP First (User Stories 1 + 2 Only)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational (CRITICAL - blocks all stories)
3. Complete Phase 3: User Story 1 (Dashboard)
4. Complete Phase 4: User Story 2 (Email Triage)
5. **STOP and VALIDATE**: Test both stories independently
6. Deploy/demo MVP with working dashboard and email triage

### Incremental Delivery

| Milestone | Stories | Deliverable |
|-----------|---------|-------------|
| MVP | US1 + US2 | Dashboard + Email Triage |
| v0.2 | + US3 + US4 | Task Management |
| v0.3 | + US5 | AI Drafting |
| v0.4 | + US6 + US7 | Intelligence |
| v1.0 | + US8 + Polish | Full PWA |

### Suggested Team Split

With 2 developers:
- **Dev A**: Backend focus (T019-T053, backend portions of each story)
- **Dev B**: Frontend focus (T029-T043, frontend portions of each story)

With 3 developers:
- **Dev A**: Backend API + Services
- **Dev B**: Frontend UI + Components
- **Dev C**: AI Agents + Integration

---

## Notes

- [P] tasks = different files, no dependencies
- [Story] label maps task to specific user story for traceability
- Each user story should be independently completable and testable
- Commit after each task or logical group
- Stop at any checkpoint to validate story independently
- Total: 175 tasks across 11 phases
