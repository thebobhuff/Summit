# Tasks: Session Management and Extended Login Persistence

**Input**: Design documents from `/specs/002-session-management/`
**Prerequisites**: spec.md (required)

**Tech Stack**:
- Frontend: Next.js 14 (App Router), TypeScript, React 18+, Supabase SSR client
- Backend: Python 3.11+, FastAPI, Supabase
- Auth: Supabase Auth with Google OAuth

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions

## Path Conventions

- **Web app**: `backend/src/`, `frontend/src/`
- Auth-related frontend files: `frontend/src/providers/`, `frontend/src/lib/`, `frontend/src/app/(auth)/`

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Configure Supabase Auth for extended sessions and set up session utilities

- [x] T001 Configure Supabase project JWT expiry to 1 hour and refresh token validity to 30 days in Supabase Dashboard (MANUAL: requires Supabase Dashboard access)
- [x] T002 [P] Create session utility types and constants in frontend/src/lib/session/types.ts
- [x] T003 [P] Create cookie utility functions in frontend/src/lib/session/cookies.ts

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core session infrastructure that MUST be complete before ANY user story can be implemented

- [x] T004 Create SessionManager class with token storage abstraction in frontend/src/lib/session/SessionManager.ts
- [x] T005 Create session storage service (cookie + localStorage coordination) in frontend/src/lib/session/storage.ts
- [x] T006 [P] Create BroadcastChannel wrapper for cross-tab communication in frontend/src/lib/session/broadcast.ts
- [x] T007 [P] Add session-related error types in frontend/src/lib/session/errors.ts
- [x] T008 Create useSessionStatus hook for session health monitoring in frontend/src/hooks/useSessionStatus.ts

**Checkpoint**: Foundation ready - user story implementation can now begin

---

## Phase 3: User Story 1 - Persistent Login Across Browser Sessions (Priority: P1)

**Goal**: Users remain signed in for up to 30 days after closing and reopening their browser

**Independent Test**: Log in, close browser completely, reopen after several hours, verify automatic re-authentication without re-entering credentials

### Implementation for User Story 1

- [x] T009 [US1] Update AuthProvider to use SessionManager for session persistence in frontend/src/providers/AuthProvider.tsx
- [x] T010 [US1] Add session restoration logic on app initialization in frontend/src/providers/AuthProvider.tsx
- [x] T011 [US1] Update Supabase client configuration to use persistSession option in frontend/src/lib/supabase.ts
- [x] T012 [US1] Implement secure session cleanup on explicit sign-out in frontend/src/providers/AuthProvider.tsx
- [x] T013 [US1] Add friendly session expiration message component in frontend/src/components/auth/SessionExpiredMessage.tsx
- [x] T014 [US1] Update login page to show session expiration message when applicable in frontend/src/app/(auth)/login/page.tsx

**Checkpoint**: User Story 1 complete - users stay logged in across browser restarts for 30 days

---

## Phase 4: User Story 2 - Seamless Session Refresh (Priority: P1)

**Goal**: Access tokens refresh silently in the background without interrupting user workflow

**Independent Test**: Monitor network requests during 1+ hour session, verify token refresh occurs without user prompts or page reloads

### Implementation for User Story 2

- [x] T015 [US2] Create TokenRefreshManager with proactive refresh logic in frontend/src/lib/session/TokenRefreshManager.ts
- [x] T016 [US2] Implement request queue during token refresh in frontend/src/lib/api.ts
- [x] T017 [US2] Add exponential backoff retry logic for failed refreshes in frontend/src/lib/session/TokenRefreshManager.ts
- [x] T018 [US2] Integrate TokenRefreshManager with AuthProvider in frontend/src/providers/AuthProvider.tsx
- [x] T019 [US2] Update API client to handle 401 responses with automatic refresh retry in frontend/src/lib/api.ts

**Checkpoint**: User Story 2 complete - tokens refresh silently, users never see auth interruptions

---

## Phase 5: User Story 3 - Multi-Tab Session Synchronization (Priority: P2)

**Goal**: Auth state changes (sign-out, token refresh) propagate to all open browser tabs within 3 seconds

**Independent Test**: Open Summit in two tabs, sign out in one, verify other tab redirects to login within 3 seconds

### Implementation for User Story 3

- [x] T020 [US3] Create TabSyncManager to coordinate session state across tabs in frontend/src/lib/session/TabSyncManager.ts
- [x] T021 [US3] Implement sign-out broadcast to all tabs in frontend/src/lib/session/TabSyncManager.ts
- [x] T022 [US3] Implement token update broadcast to prevent redundant refreshes in frontend/src/lib/session/TabSyncManager.ts
- [x] T023 [US3] Add tab visibility change detection for session sync on focus in frontend/src/lib/session/TabSyncManager.ts
- [x] T024 [US3] Integrate TabSyncManager with AuthProvider in frontend/src/providers/AuthProvider.tsx
- [x] T025 [US3] Handle race conditions when multiple tabs attempt refresh simultaneously in frontend/src/lib/session/TabSyncManager.ts

**Checkpoint**: User Story 3 complete - all tabs stay synchronized with auth state changes

---

## Phase 6: User Story 4 - "Remember Me" User Preference (Priority: P2)

**Goal**: Users can choose whether their session persists after browser close

**Independent Test**: Sign in with "Remember me" unchecked, close browser, reopen, verify user is not signed in

### Implementation for User Story 4

- [x] T026 [US4] Add rememberMe state to login page in frontend/src/app/(auth)/login/page.tsx
- [x] T027 [P] [US4] Create RememberMeCheckbox component with default checked state in frontend/src/components/auth/RememberMeCheckbox.tsx
- [x] T028 [US4] Update signInWithGoogle to pass rememberMe preference in frontend/src/providers/AuthProvider.tsx
- [x] T029 [US4] Update SessionManager to handle session-only vs persistent cookies based on preference in frontend/src/lib/session/SessionManager.ts
- [x] T030 [US4] Store rememberMe preference in session storage for consistent behavior in frontend/src/lib/session/storage.ts

**Checkpoint**: User Story 4 complete - users can control session persistence behavior

---

## Phase 7: User Story 5 - Graceful Session Expiration Handling (Priority: P3)

**Goal**: Preserve unsaved work when session expires, allow in-place re-authentication

**Independent Test**: Compose a draft when session expires, verify draft survives re-authentication

### Implementation for User Story 5

- [x] T031 [US5] Create DraftPreservationService for local storage of unsaved work in frontend/src/lib/session/DraftPreservationService.ts
- [x] T032 [P] [US5] Create ReauthenticationModal component in frontend/src/components/auth/ReauthenticationModal.tsx
- [x] T033 [US5] Implement in-modal Google sign-in flow (popup or iframe) in frontend/src/components/auth/ReauthenticationModal.tsx
- [x] T034 [US5] Add session expiration detection and modal trigger to AuthProvider in frontend/src/providers/AuthProvider.tsx
- [x] T035 [US5] Integrate DraftPreservationService with email compose component in frontend/src/components/email/DraftComposer.tsx
- [x] T036 [US5] Add draft recovery notification after successful re-auth in frontend/src/components/auth/ReauthenticationModal.tsx
- [x] T037 [US5] Handle failed re-auth with local storage backup for work recovery in frontend/src/lib/session/DraftPreservationService.ts

**Checkpoint**: User Story 5 complete - users never lose work due to session expiration

---

## Phase 8: Edge Cases & Security Hardening

**Purpose**: Handle edge cases and ensure security requirements are met

- [x] T038 Create cookie availability detection utility in frontend/src/lib/session/detection.ts
- [x] T039 Add "cookies required" error UI for disabled cookies in frontend/src/components/auth/CookiesRequiredMessage.tsx
- [x] T040 Integrate cookie detection on app initialization in frontend/src/providers/AuthProvider.tsx
- [x] T041 Add clock skew buffer (30 seconds) to token expiration checks in frontend/src/lib/session/TokenRefreshManager.ts
- [x] T042 Ensure all cookies use HttpOnly, Secure (prod), and SameSite flags via Supabase client config in frontend/src/lib/supabase.ts
- [x] T043 Add localStorage fallback when primary storage fails in frontend/src/lib/session/storage.ts

---

## Phase 9: Polish & Cross-Cutting Concerns

**Purpose**: Improvements that affect multiple user stories

- [x] T044 [P] Add TypeScript strict null checks for all session-related code
- [x] T045 [P] Add JSDoc comments to public session APIs in frontend/src/lib/session/
- [x] T046 Performance optimization: debounce rapid auth state changes in frontend/src/providers/AuthProvider.tsx
- [x] T047 Add session debug logging (dev mode only) in frontend/src/lib/session/SessionManager.ts
- [x] T048 Verify all session-related code handles network offline gracefully
- [ ] T049 Manual testing: verify 30-day session persistence end-to-end

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies - can start immediately
- **Foundational (Phase 2)**: Depends on Setup completion - BLOCKS all user stories
- **User Stories (Phase 3-7)**: All depend on Foundational phase completion
  - US1 and US2 are both P1 priority, can proceed in parallel
  - US3 and US4 are both P2 priority, can proceed in parallel after P1 complete
  - US5 is P3 priority, can start after P2 complete
- **Edge Cases (Phase 8)**: Can start after Foundational, runs parallel to user stories
- **Polish (Phase 9)**: Depends on all user stories being complete

### User Story Dependencies

- **User Story 1 (P1)**: Can start after Foundational - No dependencies on other stories
- **User Story 2 (P1)**: Can start after Foundational - No dependencies on other stories
- **User Story 3 (P2)**: Can start after Foundational - Benefits from US2 (token refresh) being complete but not required
- **User Story 4 (P2)**: Can start after Foundational - No dependencies on other stories
- **User Story 5 (P3)**: Can start after Foundational - Benefits from US2 (refresh) and US3 (tab sync) but not required

### Within Each User Story

- Core session logic before UI components
- Manager classes before integration
- Story complete before moving to next priority

### Parallel Opportunities

- T002, T003 can run in parallel (different files)
- T006, T007 can run in parallel (different files)
- US1 and US2 can run in parallel (both P1, different concerns)
- US3 and US4 can run in parallel (both P2, different concerns)
- T027 can run in parallel with other US4 tasks (UI component)
- T032 can run in parallel with T031 (different concerns)
- Phase 8 edge cases can run parallel to user story phases

---

## Parallel Example: Foundational Phase

```bash
# Launch foundational tasks in parallel:
Task: "Create BroadcastChannel wrapper in frontend/src/lib/session/broadcast.ts"
Task: "Add session-related error types in frontend/src/lib/session/errors.ts"
```

---

## Parallel Example: User Stories 1 & 2 (Both P1)

```bash
# These can be worked on simultaneously:
# Developer A: User Story 1 (Persistent Login)
Task: "Update AuthProvider to use SessionManager in frontend/src/providers/AuthProvider.tsx"

# Developer B: User Story 2 (Token Refresh)
Task: "Create TokenRefreshManager in frontend/src/lib/session/TokenRefreshManager.ts"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational (CRITICAL - blocks all stories)
3. Complete Phase 3: User Story 1 (Persistent Login)
4. **STOP and VALIDATE**: Test 30-day session persistence
5. Deploy/demo if ready

### Incremental Delivery

1. Complete Setup + Foundational -> Foundation ready
2. Add User Story 1 -> Test independently -> Users stay logged in (MVP!)
3. Add User Story 2 -> Test independently -> Silent token refresh
4. Add User Story 3 -> Test independently -> Multi-tab sync
5. Add User Story 4 -> Test independently -> Remember me option
6. Add User Story 5 -> Test independently -> Graceful expiration
7. Each story adds value without breaking previous stories

### Parallel Team Strategy

With multiple developers:

1. Team completes Setup + Foundational together
2. Once Foundational is done:
   - Developer A: User Story 1 (Persistent Login)
   - Developer B: User Story 2 (Token Refresh)
3. After P1 stories complete:
   - Developer A: User Story 3 (Multi-Tab Sync)
   - Developer B: User Story 4 (Remember Me)
4. Final: Developer A or B handles User Story 5 (Graceful Expiration)

---

## Notes

- [P] tasks = different files, no dependencies
- [Story] label maps task to specific user story for traceability
- Each user story should be independently completable and testable
- Commit after each task or logical group
- Stop at any checkpoint to validate story independently
- Supabase handles most token storage via @supabase/ssr - we're adding enhancements on top
- BroadcastChannel has good browser support but include localStorage fallback
- HttpOnly cookies are managed by Supabase client automatically

---

## Summary

| Metric | Count |
|--------|-------|
| **Total Tasks** | 49 |
| **Setup Tasks** | 3 |
| **Foundational Tasks** | 5 |
| **US1 Tasks (P1)** | 6 |
| **US2 Tasks (P1)** | 5 |
| **US3 Tasks (P2)** | 6 |
| **US4 Tasks (P2)** | 5 |
| **US5 Tasks (P3)** | 7 |
| **Edge Case Tasks** | 6 |
| **Polish Tasks** | 6 |
| **Parallel Opportunities** | 12 tasks marked [P] |

**Suggested MVP Scope**: Setup + Foundational + User Story 1 (14 tasks) = Users stay logged in for 30 days
