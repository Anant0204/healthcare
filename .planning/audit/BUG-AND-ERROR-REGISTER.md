# Bug and Error Register (Current State — Post-Wave 1 MEDIUM Fixes)

**Audit Date:** 2026-12-14  
**Audit Mode:** STRICT READ-ONLY (Static Code Inspection + Observed Runtime Unit Tests)  
**Total Active Bugs:** 16 (`0 CRITICAL`, `3 HIGH`, `4 MEDIUM`, `9 LOW`)  
**Previously Resolved (Phases 9–10 + Wave 1):** 32 bugs (`BUG-001`–`BUG-024` + `AUDIT-004`, `005`, `006`, `008`, `009`, `010`, `011`, `013`, `015`)

---

## Summary by Severity (Current Codebase)

| Severity | Count | Bug IDs |
| --- | ---: | --- |
| **CRITICAL** | 0 | — |
| **HIGH** | 3 | `AUDIT-001` – `AUDIT-003` |
| **MEDIUM** | 4 | `AUDIT-007`, `AUDIT-012`, `AUDIT-014`, `AUDIT-015` |
| **LOW** | 9 | `AUDIT-016` – `AUDIT-024` |

---

## HIGH

### AUDIT-001
1. **Unique Bug ID:** `AUDIT-001`
2. **Severity:** `HIGH`
3. **Module Name:** Database & Migrations (`prisma/migrations`)
4. **Exact Affected File & Line Numbers:** `backend/prisma/migrations/20261212105000_phase9_unique_constraints/migration.sql:1-11`
5. **Root Cause:** Phase 9 partial unique index migration exists on disk, but live PostgreSQL was unreachable (`P1001: Can't reach database server at 127.0.0.1:5432`) in the sandbox, leaving live migration application unverified.
6. **Technical Explanation:** If `20261212105000_phase9_unique_constraints` has not been applied to the target PostgreSQL database, `policy_acknowledgements` and `medication_administrations` lack DB-level uniqueness enforcement under concurrent transactions.
7. **Reproduction Steps:** Run `npx prisma migrate status` against the target PostgreSQL instance.
8. **Expected Behavior:** All migrations including `20261212105000_phase9_unique_constraints` are applied cleanly.
9. **Actual Behavior:** Unverified at runtime (`P1001` in sandbox).
10. **Recommended Fix:** Run `npx prisma migrate deploy` against the live PostgreSQL instance after verifying no pre-existing duplicate rows violate the index predicates.
11. **Dependencies & Regression Risks:** Unique index creation fails if duplicate active acknowledgements or scheduled MAR rows exist.
12. **Verification Method:** `npx prisma migrate status` reports `"Database schema is up to date!"`.

### AUDIT-002
1. **Unique Bug ID:** `AUDIT-002`
2. **Severity:** `HIGH`
3. **Module Name:** QA & Testing Infrastructure (`frontend/tests`, E2E)
4. **Exact Affected File & Line Numbers:** `frontend/package.json:10-27`, `frontend/tests/navigation.test.js:1-137`
5. **Root Cause:** No React component/DOM test runner (`vitest`, `@testing-library/react`, `jsdom`) and no E2E runner (`@playwright/test`) are installed or configured.
6. **Technical Explanation:** Only `navigation.test.js` (6 unit tests) runs on the frontend; all 40+ pages, `AuthContext.jsx`, `apiClient.js`, `ErrorBoundary.jsx`, `PasswordInput`, and `Button asChild` have zero automated UI/E2E coverage.
7. **Reproduction Steps:** Inspect `frontend/package.json` and `frontend/tests/`.
8. **Expected Behavior:** Automated unit tests for auth/API/UI primitives and Playwright E2E smoke tests.
9. **Actual Behavior:** Only 1 pure JS unit test file exists.
10. **Recommended Fix:** Install Vitest + React Testing Library + Playwright in Phase 12 and add component, API-client, and E2E specs.
11. **Dependencies & Regression Risks:** Adds devDependencies; deferred to Phase 12.
12. **Verification Method:** `npm --prefix frontend test` and `npx playwright test` pass in CI.

### AUDIT-003
1. **Unique Bug ID:** `AUDIT-003`
2. **Severity:** `HIGH`
3. **Module Name:** QA & Backend Test Coverage (`backend/tests`)
4. **Exact Affected File & Line Numbers:** `backend/src/routes/authRoutes.js:10-42`, `backend/src/services/dashboardService.js:13-36`, `backend/src/services/staffService.js:190-213`, `backend/src/routes/userRoutes.js:16-21`, `backend/src/routes/roleRoutes.js:20-27`
5. **Root Cause:** Phase 9/10 security & concurrency controls (auth rate limiting `429`, dashboard RBAC/assignment scoping, `expectedUpdatedAt` `409 VERSION_CONFLICT`) and `/api/users` / `/api/roles` endpoints have zero automated tests.
6. **Technical Explanation:** Rate limiters skip when `NODE_ENV === 'test'` (`authRoutes.js:15,30`), and no test verifies `429`, `409 VERSION_CONFLICT`, or `CARE_WORKER` dashboard redaction.
7. **Reproduction Steps:** Search `backend/tests/*.test.js` for `429`, `VERSION_CONFLICT`, `expectedUpdatedAt`, `/api/users`, `/api/roles`.
8. **Expected Behavior:** Dedicated integration tests verify rate limiting, dashboard RBAC, optimistic locking, and admin CRUD.
9. **Actual Behavior:** Zero test coverage for these critical paths.
10. **Recommended Fix:** Add backend integration tests in `backend/tests/admin.test.js` and `phase9To10.test.js` (Phase 12).
11. **Dependencies & Regression Risks:** Requires live PostgreSQL test DB or isolated test harness.
12. **Verification Method:** `npm --prefix backend test` executes and passes all new assertions.

---

## MEDIUM

### AUDIT-007
1. **Unique Bug ID:** `AUDIT-007`
2. **Severity:** `MEDIUM`
3. **Module Name:** Dashboard / MAR Alerts (`dashboard`, `medications`)
4. **Exact Affected File & Line Numbers:** `backend/src/services/dashboardService.js:142-153`, `backend/src/services/medicationService.js:259-283`
5. **Root Cause:** `dashboardService.js:145` queries `medicationAlertRows` using the base `outcome` column (`REFUSED`/`OMITTED`) rather than effective corrected outcomes, and `medicationService.js:259-283` filters/slices `listAdministrations?outcome=...` in memory.
6. **Technical Explanation:** A MAR entry recorded as `OMITTED` and corrected to `ADMINISTERED` still appears as a `Medication Alert` on the dashboard (and vice versa).
7. **Reproduction Steps:** Record `OMITTED` MAR dose, append correction to `ADMINISTERED`, refresh Dashboard.
8. **Expected Behavior:** Alert disappears once corrected to `ADMINISTERED`.
9. **Actual Behavior:** Stale base `outcome` alert remains on Dashboard.
10. **Recommended Fix:** Persist `effectiveOutcome` on `MedicationAdministration` when corrections are appended (small Prisma migration), and query `effectiveOutcome` in both `dashboardService.js` and `medicationService.js`.
11. **Dependencies & Regression Risks:** Requires small Prisma migration + backfill for existing corrected rows.
12. **Verification Method:** Integration test verifying dashboard alerts and `listAdministrations?outcome=...` reflect corrections.

### AUDIT-012
1. **Unique Bug ID:** `AUDIT-012`
2. **Severity:** `MEDIUM`
3. **Module Name:** Frontend Dropdown Caps (`50`-item limit across 12 pages)
4. **Exact Affected File & Line Numbers:** `ActionPlanFormPage.jsx:84,86-91`, `AuditFormPage.jsx:54,56`, `CarePlanFormPage.jsx:58`, `ComplianceFormPage.jsx:63,65`, `DailyCareNoteFormPage.jsx:44,48`, `MedicationFormPage.jsx:41`, `PolicyDetailPage.jsx:67`, `PolicyFormPage.jsx:55`, `RecruitmentListPage.jsx:55,64-67`, `VacancyFormPage.jsx:50`, `RiskAssessmentFormPage.jsx:58`, `TrainingPage.jsx:132`
5. **Root Cause:** Selector dropdowns and `RecruitmentListPage` applicant KPI fetch only page 1 with `limit: 50`.
6. **Technical Explanation:** Records beyond #50 are omitted from form dropdowns and `RecruitmentListPage` applicant KPI miscounts.
7. **Reproduction Steps:** Seed >50 staff/service users/vacancies and open form dropdowns.
8. **Expected Behavior:** Dedicated `/options` or searchable async selectors.
9. **Actual Behavior:** Truncated at 50 items.
10. **Recommended Fix:** Introduce lightweight `/options` endpoints or searchable comboboxes.
11. **Dependencies & Regression Risks:** Medium refactor; safe for <50 active records.
12. **Verification Method:** Test with 55+ records.

### AUDIT-014
1. **Unique Bug ID:** `AUDIT-014`
2. **Severity:** `MEDIUM`
3. **Module Name:** Missing Client-Promised Modules (`reports`, `notifications`, `settings`)
4. **Exact Affected File & Line Numbers:** `frontend/src/utils/navigation.js:158-164`, `frontend/src/routes/AppRoutes.jsx:153-155,555-565`, `frontend/src/modules/placeholder/ModulePlaceholderPage.jsx:18,30-31`, `backend/src/routes/index.js:23-40`
5. **Root Cause:** `/reports` renders `ModulePlaceholderPage` with no `/api/reports` backend; `/notifications`, `/settings`, file upload storage, and `RiskAssessmentTemplate` routes are not implemented.
6. **Technical Explanation:** Promised menu items from the client wireframe/menu specification are incomplete.
7. **Reproduction Steps:** Click `Reports` in sidebar or check routes for `/notifications` and `/settings`.
8. **Expected Behavior:** Functional Reports (with export), Notifications, and Settings modules.
9. **Actual Behavior:** Placeholder page for `/reports`; non-existent for `/notifications` and `/settings`.
10. **Recommended Fix:** Implement in **Phase 11**.
11. **Dependencies & Regression Risks:** New routes, permissions, and UI pages.
12. **Verification Method:** E2E and API integration tests for `/reports`, `/notifications`, `/settings`.

### AUDIT-015
1. **Unique Bug ID:** `AUDIT-015`
2. **Severity:** `MEDIUM`
3. **Module Name:** Testing Tooling & CI (`package.json`, `.github`)
4. **Exact Affected File & Line Numbers:** `backend/package.json:10`, `frontend/package.json:10`
5. **Root Cause:** No ESLint/Prettier lint scripts, no CI workflow (`.github/workflows/`), and `expectedUpdatedAt` `409 VERSION_CONFLICT` lacks integration tests.
6. **Technical Explanation:** Code style and regressions are not automatically gated in CI.
7. **Reproduction Steps:** Inspect `backend/package.json`, `frontend/package.json`, and root directory for `.github/` or ESLint configs.
8. **Expected Behavior:** Automated lint, unit, integration, and E2E CI pipeline.
9. **Actual Behavior:** No lint or CI pipeline configured.
10. **Recommended Fix:** Add ESLint/Prettier, CI workflow, and Phase 9/10 integration tests in Phase 12.
11. **Dependencies & Regression Risks:** None.
12. **Verification Method:** CI pipeline passes on PRs.

---

## LOW

### AUDIT-016
1. **Unique Bug ID:** `AUDIT-016`
2. **Severity:** `LOW`
3. **Module Name:** Auth / Database Maintenance (`authService`, `schema.prisma`)
4. **Exact Affected File & Line Numbers:** `backend/prisma/schema.prisma:123-140`, `backend/src/services/authService.js:48-93,257-323`
5. **Root Cause:** Expired and revoked `RefreshToken` rows are never pruned.
6. **Technical Explanation:** Unbounded `refresh_tokens` table/index growth over time.
7. **Reproduction Steps:** Inspect `authService.js` for `refreshToken.deleteMany`.
8. **Expected Behavior:** Periodic cleanup purges old expired/revoked tokens.
9. **Actual Behavior:** Zero deletion queries exist.
10. **Recommended Fix:** Add scheduled/startup cleanup for `expiresAt < now()` / `revokedAt < 30 days ago`.
11. **Dependencies & Regression Risks:** Keep recently revoked tokens briefly for replay detection.
12. **Verification Method:** Unit test for token purge helper.

### AUDIT-017
1. **Unique Bug ID:** `AUDIT-017`
2. **Severity:** `LOW`
3. **Module Name:** Database Indexing (`compliance`, `audits`, `action-plans`)
4. **Exact Affected File & Line Numbers:** `backend/prisma/schema.prisma:891-895,942-967,991-1024`
5. **Root Cause:** Missing `@@index([dueDate])` on `ComplianceRecord` and `@@index([serviceUserId])` on `AuditRecord` and `ActionPlan`.
6. **Technical Explanation:** Unfiltered compliance sorting and `serviceUserId` filtering on audits/action plans cause sequential scans at scale.
7. **Reproduction Steps:** Inspect `schema.prisma` indexes on `ComplianceRecord`, `AuditRecord`, `ActionPlan`.
8. **Expected Behavior:** Indexes on `dueDate` and `serviceUserId` FK columns.
9. **Actual Behavior:** Missing indexes.
10. **Recommended Fix:** Add indexes in a Phase 12 migration.
11. **Dependencies & Regression Risks:** None.
12. **Verification Method:** `npx prisma validate` and `EXPLAIN` query check.

### AUDIT-018
1. **Unique Bug ID:** `AUDIT-018`
2. **Severity:** `LOW`
3. **Module Name:** Auth / JWT Payload (`authService`, `auth.js`)
4. **Exact Affected File & Line Numbers:** `backend/src/services/authService.js:40-46`, `backend/src/middleware/auth.js:37-93`
5. **Root Cause:** `buildAccessTokenForUser` embeds the full `permissions` array in the JWT even though `authenticate` reloads fresh permissions from PostgreSQL on every request.
6. **Technical Explanation:** Increases `Authorization` header size unnecessarily.
7. **Reproduction Steps:** Decode access token JWT payload.
8. **Expected Behavior:** Minimal claims (`sub`, `role`, `isDemo`).
9. **Actual Behavior:** Full 40-key `permissions` array embedded.
10. **Recommended Fix:** Remove `permissions` from JWT payload in Phase 12.
11. **Dependencies & Regression Risks:** Verify `auth.test.js` does not assert `decoded.permissions`.
12. **Verification Method:** Decode JWT and run `auth.test.js`.

### AUDIT-019
1. **Unique Bug ID:** `AUDIT-019`
2. **Severity:** `LOW`
3. **Module Name:** Care Plans Error Mapping (`care-plans`)
4. **Exact Affected File & Line Numbers:** `backend/src/services/carePlanService.js:298-360`
5. **Root Cause:** `createCarePlan` does not wrap `$transaction` in `rethrowIfConflict`, surfacing `planReference` collisions as generic `UNIQUE_CONSTRAINT_VIOLATION` instead of `DUPLICATE_PLAN_REFERENCE`.
6. **Technical Explanation:** Minor inconsistency with other services.
7. **Reproduction Steps:** Create two care plans with identical `planReference`.
8. **Expected Behavior:** `409 DUPLICATE_PLAN_REFERENCE`.
9. **Actual Behavior:** `409 UNIQUE_CONSTRAINT_VIOLATION`.
10. **Recommended Fix:** Wrap in `rethrowIfConflict`.
11. **Dependencies & Regression Risks:** None.
12. **Verification Method:** Integration test in `carePlans.test.js`.

### AUDIT-020
1. **Unique Bug ID:** `AUDIT-020`
2. **Severity:** `LOW`
3. **Module Name:** Backend Pagination (`users`, `roles`, `assignments`, `training`)
4. **Exact Affected File & Line Numbers:** `backend/src/services/userService.js:24-35`, `roleService.js:3-42`, `assignmentService.js:61-75`, `trainingService.js:45-61`
5. **Root Cause:** Unbounded `findMany` queries without `page`/`limit` pagination.
6. **Technical Explanation:** Payloads grow unboundedly at large scale.
7. **Reproduction Steps:** Call `GET /api/users` or `GET /api/training/courses`.
8. **Expected Behavior:** Optional `page`/`limit` pagination.
9. **Actual Behavior:** Returns all rows.
10. **Recommended Fix:** Add optional pagination in Phase 12.
11. **Dependencies & Regression Risks:** Update frontend callers if response shape changes.
12. **Verification Method:** API pagination test.

### AUDIT-021
1. **Unique Bug ID:** `AUDIT-021`
2. **Severity:** `LOW`
3. **Module Name:** Roles Admin UI (`roles`)
4. **Exact Affected File & Line Numbers:** `frontend/src/modules/admin/RolesPage.jsx:154,168-173`
5. **Root Cause:** Permission checkboxes lack `disabled={isDemoMode || saving}`.
6. **Technical Explanation:** Demo users can toggle checkboxes visually even though Save is disabled.
7. **Reproduction Steps:** Open `/admin/roles` in Demo Mode and click checkboxes.
8. **Expected Behavior:** Disabled in Demo Mode.
9. **Actual Behavior:** Interactive visually.
10. **Recommended Fix:** Add `disabled={isDemoMode || saving}`.
11. **Dependencies & Regression Risks:** None.
12. **Verification Method:** UI check in Demo Mode.

### AUDIT-022
1. **Unique Bug ID:** `AUDIT-022`
2. **Severity:** `LOW`
3. **Module Name:** Sidebar Navigation (`layout`)
4. **Exact Affected File & Line Numbers:** `frontend/src/layouts/Sidebar.jsx:55`
5. **Root Cause:** `isGroupActive` checks `location.pathname === c.path` instead of prefix matching.
6. **Technical Explanation:** Nested routes (`/staff-records/new`, `/care-plans/:id`) do not keep parent sidebar group highlighted.
7. **Reproduction Steps:** Navigate to `/staff-records/new`.
8. **Expected Behavior:** Parent group *Staff & HR* stays active.
9. **Actual Behavior:** Parent group loses active state.
10. **Recommended Fix:** Match `location.pathname === c.path || location.pathname.startsWith(`${c.path}/`)`.
11. **Dependencies & Regression Risks:** None.
12. **Verification Method:** Navigate to nested route and inspect sidebar.

### AUDIT-023
1. **Unique Bug ID:** `AUDIT-023`
2. **Severity:** `LOW`
3. **Module Name:** Chatty List KPI Requests (7 List Pages)
4. **Exact Affected File & Line Numbers:** `ActionPlansListPage.jsx:79-82`, `AuditsListPage.jsx:53-56`, `ComplianceListPage.jsx:62-66`, `HrManagementPage.jsx:55-64`, `PoliciesListPage.jsx:65-68`, `RecruitmentListPage.jsx:56-57`, `TrainingPage.jsx:128-131`
5. **Root Cause:** List pages fire 2–5 extra `limit: 1` requests per load/filter to compute KPI totals.
6. **Technical Explanation:** Unnecessary HTTP chatter on every list load.
7. **Reproduction Steps:** Open `/policies` or `/compliance` with DevTools Network tab open.
8. **Expected Behavior:** Status counts returned in list `meta`.
9. **Actual Behavior:** Multiple parallel requests per load.
10. **Recommended Fix:** Return status counts in list `meta` in Phase 12.
11. **Dependencies & Regression Risks:** Minor API/UI alignment.
12. **Verification Method:** Network tab shows 1 request per list load.

### AUDIT-024
1. **Unique Bug ID:** `AUDIT-024`
2. **Severity:** `LOW`
3. **Module Name:** Unused Exports & Stale Health Metadata (`health`, `admin`, `auth`, `medications`)
4. **Exact Affected File & Line Numbers:** `backend/src/services/healthService.js:20`, `frontend/src/services/adminService.js:28`, `authService.js:29`, `healthService.js:3`, `backend/src/routes/medicationRoutes.js:28-33`
5. **Root Cause:** `healthService.js:20` hardcodes `'Phase 1 - Foundation'`; `createRole`, `fetchCurrentUser`, `fetchHealthStatus`, and `GET /api/medications/administrations` are unused in UI.
6. **Technical Explanation:** Minor dead code / stale metadata; `createRole` should be wired into `/admin/roles` UI.
7. **Reproduction Steps:** `GET /api/health` and grep for `createRole` in `frontend/src`.
8. **Expected Behavior:** Accurate health metadata and `createRole` wired in UI.
9. **Actual Behavior:** Stale Phase 1 string and unused exports.
10. **Recommended Fix:** Update `healthService.js` and wire `createRole` in Phase 11.
11. **Dependencies & Regression Risks:** None.
12. **Verification Method:** `GET /api/health` check and UI test.
