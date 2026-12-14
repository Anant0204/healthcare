# Bug and Error Register (Post-Phase 9 & Phase 10 Audit)

**Audit Date:** 2026-12-14  
**Audit Mode:** STRICT READ-ONLY (Static Code Inspection + Observed Runtime Unit Tests)  
**Total Remaining Active Bugs:** 24 (`0 CRITICAL`, `3 HIGH`, `12 MEDIUM`, `9 LOW`)  
**Previously Fixed in Phases 9–10:** 23 bugs (`BUG-001`–`BUG-016`, `BUG-018`, `BUG-020`–`BUG-024`, `BUG-019` list endpoint)

---

## Summary by Severity (Current Codebase)

| Severity | Count | Bug IDs |
| --- | ---: | --- |
| **CRITICAL** | 0 | — |
| **HIGH** | 3 | `AUDIT-001` – `AUDIT-003` |
| **MEDIUM** | 12 | `AUDIT-004` – `AUDIT-015` |
| **LOW** | 9 | `AUDIT-016` – `AUDIT-024` |

---

## HIGH

### AUDIT-001
1. **Unique Bug ID:** `AUDIT-001`
2. **Severity:** `HIGH`
3. **Module Name:** Database & Migrations (`prisma/migrations`)
4. **Exact Affected File & Line Numbers:** `backend/prisma/migrations/20261212105000_phase9_unique_constraints/migration.sql:1-11`
5. **Root Cause:** Phase 9 partial unique index migration exists on disk, but live PostgreSQL was unreachable (`P1001: Can't reach database server at 127.0.0.1:5432`) during audit verification, leaving live migration application unverified.
6. **Technical Explanation:** If `20261212105000_phase9_unique_constraints` has not been applied to the target PostgreSQL database, `policy_acknowledgements` and `medication_administrations` lack DB-level uniqueness enforcement under concurrent transactions.
7. **Reproduction Steps:** Run `npx prisma migrate status` against the target PostgreSQL instance.
8. **Expected Behavior:** All migrations including `20261212105000_phase9_unique_constraints` are applied cleanly.
9. **Actual Behavior:** Unverified at runtime (`P1001` in sandbox).
10. **Recommended Fix:** Run `npx prisma migrate deploy` against the live PostgreSQL instance after ensuring any pre-existing duplicate active acknowledgements or scheduled MAR slots are resolved.
11. **Dependencies & Regression Risks:** Unique index creation will fail if existing duplicate rows violate the index predicate.
12. **Verification Method:** `npx prisma migrate status` reports `"Database schema is up to date!"`.

### AUDIT-002
1. **Unique Bug ID:** `AUDIT-002`
2. **Severity:** `HIGH`
3. **Module Name:** QA & Testing Infrastructure (`frontend/tests`, E2E)
4. **Exact Affected File & Line Numbers:** `frontend/package.json:10-27`, `frontend/tests/navigation.test.js:1-137`
5. **Root Cause:** No React component/DOM test runner (`vitest`, `@testing-library/react`, `jsdom`) and no E2E runner (`@playwright/test`) are installed or configured.
6. **Technical Explanation:** Only `navigation.test.js` (6 unit tests for `getVisibleSidebarMenus`) runs on the frontend; all 40+ pages, `AuthContext.jsx`, `apiClient.js`, `ErrorBoundary.jsx`, `PasswordInput`, and `Button asChild` have zero automated UI/E2E coverage.
7. **Reproduction Steps:** Inspect `frontend/package.json` and `frontend/tests/`.
8. **Expected Behavior:** Automated unit tests for auth/API/UI primitives and Playwright E2E smoke tests for critical flows.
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

### AUDIT-004
1. **Unique Bug ID:** `AUDIT-004`
2. **Severity:** `MEDIUM`
3. **Module Name:** Dashboard RBAC (`dashboard`)
4. **Exact Affected File & Line Numbers:** `backend/src/services/dashboardService.js:25-29` vs `backend/prisma/seed.js:42-45,130-141`
5. **Root Cause:** `canViewMeds` checks non-existent permission keys `medications:view` / `medications:administer` (actual seeded keys are `medication_records:view` / `medication_records:administer`) and falls back to `actor?.role?.name === 'CARE_WORKER'`.
6. **Technical Explanation:** `CARE_WORKER` intentionally lacks `medication_records:view` in `seed.js`, yet receives `medicationAlertRows` on `/api/dashboard/summary` via the role-name fallback, while a custom role granted `medication_records:view` (without `service_users:view`) is denied.
7. **Reproduction Steps:** Call `GET /api/dashboard/summary` as `CARE_WORKER` or a custom role with `medication_records:view`.
8. **Expected Behavior:** Check `hasPermission(actor, 'medication_records:view') || hasPermission(actor, 'medication_records:administer')` without hardcoded `CARE_WORKER` bypass.
9. **Actual Behavior:** Checks wrong permission keys and leaks medication alerts to `CARE_WORKER`.
10. **Recommended Fix:** Update `canViewMeds` in `dashboardService.js:25-29` to check `'medication_records:view'` and `'medication_records:administer'` and remove the `CARE_WORKER` role-name fallback.
11. **Dependencies & Regression Risks:** Verify `DashboardPage.jsx` hides Medication Alerts card when `medicationAlerts` is `null`.
12. **Verification Method:** Unit/integration test on `getDashboardSummary` for `CARE_WORKER` and custom medication role.

### AUDIT-005
1. **Unique Bug ID:** `AUDIT-005`
2. **Severity:** `MEDIUM`
3. **Module Name:** Frontend–Backend Concurrency (`staff`, `compliance`, `audits`, `action-plans`)
4. **Exact Affected File & Line Numbers:** `frontend/src/modules/staff/StaffFormPage.jsx:161`, `StaffDetailPage.jsx:104`, `ComplianceFormPage.jsx:166`, `ComplianceDetailPage.jsx:59,75`, `AuditFormPage.jsx:139`, `AuditDetailPage.jsx:94`, `ActionPlanFormPage.jsx:234`, `ActionPlanDetailPage.jsx:57`; `backend/src/services/staffService.js:189`, `complianceService.js:202`, `auditService.js:177`, `actionPlanService.js:245`
5. **Root Cause:** Frontend `PATCH` callers omit `expectedUpdatedAt`, and backend services fall back to `existing.updatedAt` when `expectedUpdatedAt` is omitted.
6. **Technical Explanation:** Stale-tab `409 VERSION_CONFLICT` protection added in Phase 10 is bypassed for all UI edits because `expectedUpdatedAt` is never sent by the frontend.
7. **Reproduction Steps:** Open `/staff-records/:id/edit` in two tabs, save Tab 1, then save Tab 2.
8. **Expected Behavior:** Tab 2 receives `409 VERSION_CONFLICT` and prompts the user to reload.
9. **Actual Behavior:** Tab 2 silently overwrites Tab 1's changes.
10. **Recommended Fix:** Capture `updatedAt` in frontend form/detail state on `GET` and pass `expectedUpdatedAt` on all 9 `PATCH` payloads.
11. **Dependencies & Regression Risks:** Ensure quick-action `PATCH` calls (`Mark Checked`, `Complete Audit`, `Mark Completed`, `Link User`) also pass `expectedUpdatedAt`.
12. **Verification Method:** Two-tab concurrent edit test returning `409` on second save.

### AUDIT-006
1. **Unique Bug ID:** `AUDIT-006`
2. **Severity:** `MEDIUM`
3. **Module Name:** Audits (`audits`)
4. **Exact Affected File & Line Numbers:** `backend/src/services/auditService.js:158`
5. **Root Cause:** When `nextServiceUserId !== null`, `prisma.actionPlan.findFirst({ where: { auditId: id, NOT: { serviceUserId: nextServiceUserId } } })` does not match `ActionPlan` rows where `serviceUserId IS NULL` in PostgreSQL SQL (`NULL != X` evaluates to `UNKNOWN`).
6. **Technical Explanation:** Reassigning an org-wide audit (`serviceUserId: null`) that has org-wide linked `ActionPlan`s (`serviceUserId: null`) to a specific `serviceUserId` bypasses the conflict guard.
7. **Reproduction Steps:** Create org-wide audit + linked org-wide action plan, then `PATCH /api/audits/:id` with a `serviceUserId`.
8. **Expected Behavior:** `400`/`409` conflict error blocking inconsistent `serviceUserId`.
9. **Actual Behavior:** Update succeeds with mismatched `serviceUserId`.
10. **Recommended Fix:** Query `OR: [{ serviceUserId: { not: nextServiceUserId } }, { serviceUserId: null }]` when `nextServiceUserId !== null`.
11. **Dependencies & Regression Risks:** None.
12. **Verification Method:** Integration test in `phase4To8Hardening.test.js`.

### AUDIT-007
1. **Unique Bug ID:** `AUDIT-007`
2. **Severity:** `MEDIUM`
3. **Module Name:** Dashboard / MAR Alerts (`dashboard`, `medications`)
4. **Exact Affected File & Line Numbers:** `backend/src/services/dashboardService.js:143-153`, `backend/src/services/medicationService.js:259-275`
5. **Root Cause:** `dashboardService.js:146` queries `medicationAlertRows` using the base `outcome` column (`REFUSED`/`OMITTED`) rather than effective corrected outcomes, and `medicationService.js:259-275` filters/slices `listAdministrations?outcome=...` in memory.
6. **Technical Explanation:** A MAR entry recorded as `OMITTED` and corrected to `ADMINISTERED` still appears as a `Medication Alert` on the dashboard (and vice versa).
7. **Reproduction Steps:** Record `OMITTED` MAR dose, append correction to `ADMINISTERED`, refresh Dashboard.
8. **Expected Behavior:** Alert disappears once corrected to `ADMINISTERED`.
9. **Actual Behavior:** Stale base `outcome` alert remains on Dashboard.
10. **Recommended Fix:** Persist `effectiveOutcome` (and `effectiveIsCorrected`) on `MedicationAdministration` when corrections are appended, and query `effectiveOutcome` in both `dashboardService.js` and `medicationService.js`.
11. **Dependencies & Regression Risks:** Requires small Prisma migration + backfill for existing corrected rows.
12. **Verification Method:** Integration test verifying dashboard alerts and `listAdministrations?outcome=...` reflect corrections.

### AUDIT-008
1. **Unique Bug ID:** `AUDIT-008`
2. **Severity:** `MEDIUM`
3. **Module Name:** Configuration / JWT Secrets (`config/env`)
4. **Exact Affected File & Line Numbers:** `backend/src/config/env.js:11-12`
5. **Root Cause:** `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` enforce `min(16)` characters instead of `min(32)` (256-bit HS256 recommended minimum).
6. **Technical Explanation:** Weakens HS256 token signing strength if shorter secrets are configured in production.
7. **Reproduction Steps:** Inspect `backend/src/config/env.js:11-12`.
8. **Expected Behavior:** Production requires `>= 32` characters for both JWT secrets.
9. **Actual Behavior:** 16-character secrets pass validation.
10. **Recommended Fix:** Enforce `>= 32` characters in production in `env.js`.
11. **Dependencies & Regression Risks:** Ensure test/dev `.env` placeholders are >= 32 chars (dev `.env` already uses 32+ chars).
12. **Verification Method:** Unit test on `env.js` validation.

### AUDIT-009
1. **Unique Bug ID:** `AUDIT-009`
2. **Severity:** `MEDIUM`
3. **Module Name:** Database Schema Drift (`prisma/schema.prisma`)
4. **Exact Affected File & Line Numbers:** `backend/prisma/schema.prisma:520-551,839-858`, `backend/prisma/migrations/20261212105000_phase9_unique_constraints/migration.sql:1-11`
5. **Root Cause:** Partial unique indexes (`WHERE ...`) exist only in raw SQL migrations (`service_user_assignments`, `policy_acknowledgements`, `medication_administrations`) and cannot be expressed directly in Prisma's `schema.prisma` syntax.
6. **Technical Explanation:** Running `prisma db push` or unreviewed `prisma migrate dev` could drop these manual partial unique indexes.
7. **Reproduction Steps:** Compare `schema.prisma` vs `phase3_3_assignments` and `phase9_unique_constraints` SQL migrations.
8. **Expected Behavior:** Clear schema documentation and strict `prisma migrate deploy` workflow guarding custom SQL indexes.
9. **Actual Behavior:** No guard or inline comment in `schema.prisma` warning about raw SQL partial indexes.
10. **Recommended Fix:** Add prominent comments in `schema.prisma` above those 3 models and add a CI/startup check verifying those indexes exist.
11. **Dependencies & Regression Risks:** None.
12. **Verification Method:** Inspect `schema.prisma` and `pg_indexes` check.

### AUDIT-010
1. **Unique Bug ID:** `AUDIT-010`
2. **Severity:** `MEDIUM`
3. **Module Name:** Frontend Date/Time Inputs (`daily-care-notes`, `medications`)
4. **Exact Affected File & Line Numbers:** `frontend/src/modules/dailyCareNotes/DailyCareNoteFormPage.jsx:24,150`, `frontend/src/modules/medications/MedicationDetailPage.jsx:42,226`
5. **Root Cause:** `new Date().toISOString().slice(0, 16)` formats UTC time into `<input type="datetime-local">`.
6. **Technical Explanation:** In non-UTC timezones (e.g., `+05:30`), default timestamps appear shifted by the UTC offset.
7. **Reproduction Steps:** Open `/daily-care-notes/new` in `+05:30` browser timezone.
8. **Expected Behavior:** Default `datetime-local` value matches local browser clock.
9. **Actual Behavior:** Displays UTC clock time.
10. **Recommended Fix:** Add a shared `toLocalDateTimeInput(date)` helper formatting local `YYYY-MM-DDTHH:mm`.
11. **Dependencies & Regression Risks:** None.
12. **Verification Method:** Browser check in non-UTC timezone.

### AUDIT-011
1. **Unique Bug ID:** `AUDIT-011`
2. **Severity:** `MEDIUM`
3. **Module Name:** Frontend Risk Assessment UI (`risk-assessments`)
4. **Exact Affected File & Line Numbers:** `frontend/src/modules/riskAssessments/RiskAssessmentDetailPage.jsx:73,283-294`
5. **Root Cause:** `<Select id="act-owner">` lacks `<option value="" disabled>Select owner...</option>` and initializes `actionOwnerId` to `user?.id || ownerList[0]?.id || ''`, risking mismatch if `user.id` is not in `ownerList`.
6. **Technical Explanation:** When `user.id` is absent from `owners` (or `owners` is empty), React state and `<select>` DOM value can diverge or submit `''`.
7. **Reproduction Steps:** Open `/risk-assessments/:id` as a user not in `owners` list and add a control action.
8. **Expected Behavior:** Valid selected owner or disabled submit with placeholder option.
9. **Actual Behavior:** Potential state/DOM mismatch or empty `actionOwnerId` submit.
10. **Recommended Fix:** Initialize from `ownerList.some(o => o.id === user?.id) ? user.id : (ownerList[0]?.id || '')` and add placeholder option.
11. **Dependencies & Regression Risks:** None.
12. **Verification Method:** UI check on `RiskAssessmentDetailPage`.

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

### AUDIT-013
1. **Unique Bug ID:** `AUDIT-013`
2. **Severity:** `MEDIUM`
3. **Module Name:** Frontend API Client Auth State (`apiClient`)
4. **Exact Affected File & Line Numbers:** `frontend/src/services/apiClient.js:90-104`
5. **Root Cause:** Only `401` with `error.code === 'TOKEN_EXPIRED'` triggers `onUnauthorizedCallback()`; other `401`s (`UNAUTHORIZED`, `INVALID_TOKEN`) leave `AuthContext.user` populated.
6. **Technical Explanation:** If a user's token is invalidated mid-session, UI stays in an authenticated shell until manual logout/refresh.
7. **Reproduction Steps:** Trigger a `401 UNAUTHORIZED` on an authenticated API call.
8. **Expected Behavior:** Session state clears and redirects to `/login`.
9. **Actual Behavior:** Stale `user` remains in `AuthContext`.
10. **Recommended Fix:** Call `onUnauthorizedCallback()` on `401` when `inMemoryAccessToken` was present and `!skipAuthRefresh`.
11. **Dependencies & Regression Risks:** Ensure `/auth/login` uses `skipAuthRefresh: true`.
12. **Verification Method:** Unit test for `apiClient.js` `401` handling.

### AUDIT-014
1. **Unique Bug ID:** `AUDIT-014`
2. **Severity:** `MEDIUM`
3. **Module Name:** Missing Client-Promised Modules (`reports`, `notifications`, `settings`)
4. **Exact Affected File & Line Numbers:** `frontend/src/utils/navigation.js:158-164`, `frontend/src/routes/AppRoutes.jsx:153-155,555-565`, `frontend/src/modules/placeholder/ModulePlaceholderPage.jsx:18,30-31`, `backend/src/routes/index.js:23-40`
5. **Root Cause:** `/reports` renders `ModulePlaceholderPage` with no `/api/reports` backend; `/notifications`, `/settings`, file upload storage, and `RiskAssessmentTemplate` routes are not implemented.
6. **Technical Explanation:** Promised menu items from the client wireframe/menu specification are incomplete.
7. **Reproduction Steps:** Click `Reports` in sidebar or check routes for `/notifications` and `/settings`.
8. **Expected Behavior:** Functional Reports (with export), Notifications, and Settings modules.
9. **Actual Behavior:** Placeholder page for `/reports`; 404/non-existent for `/notifications` and `/settings`.
10. **Recommended Fix:** Implement in **Phase 11**.
11. **Dependencies & Regression Risks:** New routes, permissions, and UI pages.
12. **Verification Method:** E2E and API integration tests for `/reports`, `/notifications`, `/settings`.

### AUDIT-015
1. **Unique Bug ID:** `AUDIT-015`
2. **Severity:** `MEDIUM`
3. **Module Name:** Testing Fixtures & Tooling (`tests`, `package.json`)
4. **Exact Affected File & Line Numbers:** `backend/tests/rbacMenu.test.js:40-53,89-121`, `backend/package.json:10`
5. **Root Cause:** `rbacMenu.test.js` fixture omits `policies:acknowledge` for `NURSE`/`CARE_WORKER` (contradicting `seed.js` and `navigation.test.js`), and `backend/package.json:10` uses `NODE_ENV=test ...` which fails on Windows `cmd.exe`/PowerShell 5.1; no ESLint/Prettier or CI workflow exists.
6. **Technical Explanation:** Test fixture drift masks RBAC mismatches, and Windows devs cannot run `npm test` without `cross-env`.
7. **Reproduction Steps:** Run `npm test` in `backend/` on Windows PowerShell/CMD; compare `rbacMenu.test.js` vs `seed.js`.
8. **Expected Behavior:** Cross-platform test script (`cross-env` or Node flag), aligned RBAC fixture, and CI lint/test workflow.
9. **Actual Behavior:** Unix-only `NODE_ENV=test` syntax and stale fixture.
10. **Recommended Fix:** Update `rbacMenu.test.js` fixture, use `cross-env` (or Node `--env-file`/inline), and add ESLint + CI in Phase 12.
11. **Dependencies & Regression Risks:** None.
12. **Verification Method:** `npm --prefix backend test` runs on Windows PowerShell/CMD.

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
4. **Exact Affected File & Line Numbers:** `backend/prisma/schema.prisma:885-889,946-960,1003-1017`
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
4. **Exact Affected File & Line Numbers:** `backend/src/services/userService.js:29`, `roleService.js:8,39`, `assignmentService.js:66`, `trainingService.js:58`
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

---

## Previously Reported Bugs Verified Fixed in Phases 9–10 (23 Resolved)

- **Phase 9:** `BUG-001` (rate limiting), `BUG-002` (dashboard RBAC scoping — minor `medications:view` key typo tracked as `AUDIT-004`), `BUG-003` & `BUG-004` (policy/MAR transactions + migration SQL — live DB application tracked as `AUDIT-001`), `BUG-005` (`concernsOnly` + `search`), `BUG-006` (`reviewDueOnly` + `status`), `BUG-007` (date string validation), `BUG-008` (seed idempotency), `BUG-009` (admin lockout guards), `BUG-010` (`Button asChild`), `BUG-011` (`syncLinkedUserEmail` guard), `BUG-012` (atomic token rotation).
- **Phase 10:** `BUG-013` (risk assessment FK checks), `BUG-014` (`errorHandler` `P2003`/`P2023`), `BUG-015` (`createRole` dedup), `BUG-016` (`optionalNullableDate` `"" -> null`), `BUG-018` (`EXPIRED` training date check), `BUG-019` (MAR `listAdministrations` filter — dashboard alert caveat tracked as `AUDIT-007`), `BUG-020` (optimistic locking — frontend `expectedUpdatedAt` wiring tracked as `AUDIT-005`), `BUG-021` (`PATCH` refines), `BUG-022` (`HrManagementPage` count), `BUG-023` (MAR correction `outcomeReason`), `BUG-024` (`React.lazy` + `manualChunks`, main chunk `245.84 kB`).
