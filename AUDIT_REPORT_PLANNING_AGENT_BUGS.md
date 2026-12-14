# Senior Architect Review — `.planning`, `.agent` & Bug Report Audit

**Review Date:** 2026-12-12  
**Reviewer Role:** Senior Software Architect (Read-Only Audit)  
**Repository:** Beaumont Ridge Complex Care Management System  
**Reviewed Commit:** `72989b6171abae4230235d66aa6b6d9b7fb7f729` (merged via `6fb6a2d38453af05b6b46a2386c28e2dd157aaba`)

---

## 1. Executive Summary

The latest pull (`72989b6` / `6fb6a2d`) introduced **429 files (+102,723 lines)** into the repository:

1. **`.agent/` (GSD v1.42.3 Framework):** 34 agent definitions, 69 `gsd-*` skills, 12 hook scripts, workflow/CLI tooling, and `.agent/settings.json`.
2. **`.planning/` (Project Intelligence & Audit Suite):** `STATE.md`, 7 codebase architecture documents (`.planning/codebase/`), 1 completed quick task (`261212-k7b`), and 10 audit reports (`.planning/audit/`, including `BUG-AND-ERROR-REGISTER.md` with **36 bugs**: `1 CRITICAL`, `9 HIGH`, `15 MEDIUM`, `11 LOW`).
3. **Unannounced Application Code & SQL Additions (from Quick Task `261212-k7b` + UI polish):**
   - `frontend/src/components/common/ErrorBoundary.jsx` + `frontend/src/App.jsx`
   - `frontend/src/components/ui/password-input.jsx` + `LoginPage.jsx` + `UsersPage.jsx`
   - `frontend/src/services/apiClient.js` (15s `AbortController` timeout)
   - `backend/src/services/userService.js` (transactional `RefreshToken` revocation on user deactivation or role change)
   - `backend/src/validators/policyValidators.js` (`http://`/`https://` URL validation on `externalDocumentUrl`)
   - `health.sql` (568-line PostgreSQL dump committed at repo root)

**Overall Verdict:** The technical audit in `.planning/audit/` is accurate and high-value—our spot-checks confirmed all Critical and High bugs (`BUG-001` through `BUG-010`) and key Medium bugs (`BUG-012`, `BUG-014`, `BUG-016`, `BUG-024`) directly in the codebase. However, **`.agent/settings.json` has hardcoded Windows paths that fail on macOS**, `health.sql` should not be tracked in git, and **Phase 11 of the proposed fix roadmap (`Notifications`, `Settings`) conflicts with the earlier strict 13-module client scope** unless re-approved by the Project Lead.

---

## 2. `.planning` Folder Review

### Purpose
`.planning/` serves as the persistent project state, codebase documentation, and audit tracking directory for GSD workflows:
- `STATE.md`: Tracks completed quick tasks (`261212-k7b`).
- `.planning/codebase/` (`ARCHITECTURE.md`, `CONCERNS.md`, `CONVENTIONS.md`, `INTEGRATIONS.md`, `STACK.md`, `STRUCTURE.md`, `TESTING.md`): Documents the actual React 19 + Vite + Express + Prisma + PostgreSQL stack.
- `.planning/audit/` (10 files): Domain-by-domain audit (`COMPLETE-AUDIT-REPORT.md`, `FRONTEND-AUDIT.md`, `BACKEND-AUDIT.md`, `DATABASE-AUDIT.md`, `API-CONNECTIVITY-AUDIT.md`, `SECURITY-AUDIT.md`, `DATA-LOSS-RISK-REPORT.md`, `TESTING-AUDIT.md`, `BUG-AND-ERROR-REGISTER.md`, `RECOMMENDED-FIX-ROADMAP.md`).
- `.planning/quick/261212-k7b-audit-and-fix-core-reliability-and-secur/`: `PLAN.md` and `SUMMARY.md` for the 4 reliability/security fixes already applied.

### Alignment & Findings
- **Architecture Match:** Accurately reflects the single React/Vite frontend, single Express REST API backend, and single PostgreSQL/Prisma database (`STACK.md` verified).
- **Issues Found:**
  1. **Hardcoded Windows Paths:** `STATE.md` and `COMPLETE-AUDIT-REPORT.md` contain `file:///c:/Users/ASUS/Desktop/healthcare/...` links, which are broken on macOS/Linux.
  2. **Minor Menu Count Wording:** `COMPLETE-AUDIT-REPORT.md` states "14 of 15 sidebar modules"; in `frontend/src/utils/navigation.js`, there are 8 main sidebar groups containing 15 leaf routes (14 implemented + `/reports` placeholder).
  3. **Scope Expansion in Roadmap:** `RECOMMENDED-FIX-ROADMAP.md` proposes Phase 11 (`Notifications`, `Settings`, file uploads), which were previously excluded during Phase 1–2 scope cleanup.

---

## 3. `.agent` Folder Review

### Purpose
`.agent/` installs **Get Shit Done (GSD) v1.42.3** (`gsd-install-state.json`, `.gsd-profile` = `full`) to orchestrate multi-step planning, execution, verification, and debugging.

### Configured Components
- **34 Agents** (`.agent/agents/gsd-*.md`): Including `gsd-planner`, `gsd-executor`, `gsd-verifier`, `gsd-debugger`, `gsd-code-reviewer`, `gsd-security-auditor`, `gsd-ui-auditor`, `gsd-plan-checker`, etc.
- **69 Skills** (`.agent/skills/gsd-*/`): Including `gsd-plan-phase`, `gsd-execute-phase`, `gsd-quick`, `gsd-debug`, `gsd-audit-fix`, `gsd-code-review`, etc.
- **12 Hooks** (`.agent/hooks/`): Including `gsd-check-update.js`, `gsd-session-state.sh`, `gsd-context-monitor.js`, `gsd-read-injection-scanner.js`, `gsd-phase-boundary.sh`, `gsd-prompt-guard.js`, `gsd-read-guard.js`, `gsd-workflow-guard.js`, `gsd-validate-commit.sh`.
- **CLI & Workflows** (`.agent/get-shit-done/`): `gsd-tools.cjs`, workflow templates, and migration state.

### How It Should Be Used
- Use `.agent/` **only if the team adopts GSD commands** (`/gsd-quick`, `/gsd-plan-phase`, `/gsd-execute-phase`) with a properly configured `.planning/config.json`.
- For normal single-developer or controlled bug-fixing work, existing project conventions and `npm test` / `vite build` remain sufficient without invoking GSD hooks.

### Issues Identified in `.agent/`
1. **Hardcoded Windows Executables (Broken on macOS):** `.agent/settings.json` specifies `"C:/Program Files/nodejs/node.exe"` and `"C:/Program Files/Git/bin/bash.exe"` for all `SessionStart`, `BeforeTool`, and `AfterTool` hooks. Any tool runner executing `.agent/settings.json` on macOS will fail.
2. **Missing `.planning/config.json`:** Hooks such as `gsd-phase-boundary.sh` and `gsd-workflow-guard.js` check `.planning/config.json` (which does not exist), so they currently exit silently.
3. **Repository Bloat:** 350+ generated framework files were committed directly to git instead of being ignored or installed locally per developer.

---

## 4. Bug Report Analysis (`.planning/audit/BUG-AND-ERROR-REGISTER.md`)

Total registered bugs: **36** (`1 CRITICAL`, `9 HIGH`, `15 MEDIUM`, `11 LOW`).

### A. Critical & High Bugs (All 10 Directly Verified in Source Code)

| ID | Severity | Module & Files | Root Cause & Verification Status | Expected vs Actual | Recommended Fix & Regression Risk |
|---|---|---|---|---|---|
| **BUG-001** | **CRITICAL** | `auth` (`backend/src/app.js:10-39`, `authRoutes.js:9-13`, `backend/package.json`) | **Verified:** No `express-rate-limit` dependency and no `trust proxy` setting. | Expected: `429` after threshold. Actual: Unlimited `POST /api/auth/login`, `/demo-login`, `/refresh` attempts allowed. | Install `express-rate-limit`, set `trust proxy`, exempt/raise limits in `NODE_ENV=test` so `auth.test.js` does not fail. |
| **BUG-002** | **HIGH** | `dashboard` (`dashboardRoutes.js:7-9`, `dashboardService.js:7-216`, `seed.js:134`) | **Verified:** Route only checks `dashboard:view`; `getDashboardSummary` runs unscoped global queries (`medicationAlertRows`, `expiringDocumentRows`, `recentLogins`). | Expected: `CARE_WORKER` sees only assigned service user data. Actual: Leaks global PHI and staff PII/logins. | Pass `req.user` to `getDashboardSummary`, filter by `ServiceUserAssignment`, gate HR/admin widgets by permissions, handle omitted sections in `DashboardPage.jsx`. |
| **BUG-003** | **HIGH** | `policies` (`schema.prisma:839-858`, `phase5` migration, `policyService.js`) | **Verified:** `policy_acknowledgements` migration lacks partial unique index where `supersededAt IS NULL`. | Expected: Concurrent acks return `201` + `409`. Actual: Duplicate active rows can be inserted. | New migration adding partial unique indexes (`WHERE "supersededAt" IS NULL`) + `$transaction` pre-check. Clean duplicates before migrating. |
| **BUG-004** | **HIGH** | `medications` (`schema.prisma:520-551`, `medicationService.js:330-370`) | **Verified:** Non-transactional `findFirst` check on `(medicationRecordId, scheduledFor)` and non-unique `@@index` in schema. | Expected: Duplicate scheduled MAR slot returns `409`. Actual: Concurrent requests can insert double-dose records. | New migration adding partial unique index (`WHERE "scheduledFor" IS NOT NULL`) + `$transaction` + `P2002 -> 409`. Keep PRN (`scheduledFor: null`) unrestricted. |
| **BUG-005** | **HIGH** | `daily-care-notes` (`dailyCareNoteService.js:82-90`) | **Verified:** `...(concernsOnly ? { OR: ... } : {})` and `...(search ? { OR: ... } : {})` overwrite `where.OR`. | Expected: `concernsOnly` + `search` intersect. Actual: `search` silently drops `concernsOnly`. | Push both `OR` clauses into `where.AND = [...]` while preserving worker `serviceUserId` filter. |
| **BUG-006** | **HIGH** | `care-plans`, `risk-assessments` (`carePlanService.js:182-189`, `riskAssessmentService.js:156-163`) | **Verified:** `if (reviewDueOnly)` overwrites `where.status = { in: ['ACTIVE', 'UNDER_REVIEW'] }`, clobbering explicit `status` and restricted worker filters. | Expected: `status` and `reviewDueOnly` intersect. Actual: `status=DRAFT` is ignored. | Intersect status filter inside `where.AND` instead of overwriting `where.status`. |
| **BUG-007** | **HIGH** | `daily-care-notes`, `medications` (`dailyCareNoteValidators.js:14-15`, `medicationValidators.js`) | **Verified:** `dateFrom`/`dateTo` accept plain strings (`z.string().trim().optional()`) without `Date.parse` validation. | Expected: `400 VALIDATION_ERROR`. Actual: `Invalid Date` passed to Prisma throws `500`. | Add shared Zod date/datetime validation refinement. Low regression risk. |
| **BUG-008** | **HIGH** | `seed` (`backend/prisma/seed.js:172-178,267-284`) | **Verified:** `seed.js` unconditionally runs `rolePermission.deleteMany` and resets role permissions + demo passwords on every run. | Expected: Preserve admin role customizations in existing DBs. Actual: Wipes custom `RolePermission` rows. | Only seed permissions when a role has 0 permissions unless `SEED_RESET_ROLES=true`; skip demo users in production. |
| **BUG-009** | **HIGH** | `users`, `roles` (`roleService.js:96-135`, `userService.js:72-120`) | **Verified:** `roleService.js` selects `isSystem` on line 98 but never enforces it; `userService.js` does not guard last active `ADMIN`. | Expected: Block stripping `roles:manage`/`users:manage` from `ADMIN` or deactivating last `ADMIN`. Actual: Admin lockout possible. | Enforce `isSystem` guard in `updateRolePermissions` and active-admin count check in `updateUser` `$transaction`. |
| **BUG-010** | **HIGH** | `ui/button` (`frontend/src/components/ui/button.jsx:30-41` + 50 call sites) | **Verified:** `Button` does not implement `asChild` and spreads props onto `<button>`. | Expected: `<Button asChild><Link>` renders single `<a>`. Actual: Renders `<button aschild="true"><a>` and logs React console warnings. | Implement `React.cloneElement` `asChild` support in `button.jsx`. Verify all 50 call sites pass a single React element child. |

### B. Medium Bugs (`BUG-011` – `BUG-025`)

- **Verified in Code (`4`):**
  - `BUG-012` (`authService.js:256-263`): `refreshUserSession` updates `RefreshToken` by `id` without `revokedAt: null` in `where`, allowing a concurrent refresh race.
  - `BUG-014` (`errorHandler.js:28-36`): Only maps `P2002` and `P2025`; `P2003` (FK) and `P2023` (invalid UUID) fall through to `500`.
  - `BUG-016` (`staffValidators.js:16-20` + recruitment/training/policy validators): `optionalNullableDate` transforms `""` to `undefined` instead of `null`, preventing clearing optional dates on `PATCH`.
  - `BUG-024` (`AppRoutes.jsx` + `vite.config.js`): All routes eagerly imported, producing a `632.88 kB`–`635.79 kB` single JS chunk.
- **Reported & Consistent with Architecture (Pending Individual Line/Runtime Reproduction, `11`):**
  - `BUG-011` (`staffService.js`, `recruitmentService.js`): Updating `StaffProfile.email` silently overwrites linked `User.email` without confirmation or token revocation.
  - `BUG-013` (`riskAssessmentService.js`): Missing `templateId` check on create and `carePlanId`/`responsibleUserId` checks on update.
  - `BUG-015` (`roleService.js`): `createRole` fails if `permissionKeys` contains duplicates.
  - `BUG-017` (`auditService.js`): `updateAudit` skips `ActionPlan` conflict check when clearing `serviceUserId` to `null`.
  - `BUG-018` (`trainingService.js`): `validateRecordDates` does not reject `expiryDate < completedDate`.
  - `BUG-019` (`medicationService.js`): `listAdministrations` filters by original `outcome` instead of corrected effective `outcome`.
  - `BUG-020` (`actionPlanService.js`, `auditService.js`, `complianceService.js`, `staffService.js`, `carePlanService.js`): Missing optimistic locking on 4 modules + `addCarePlanReview` reading `currentVersion` outside `$transaction`.
  - `BUG-021` (`*Validators.js`): `PATCH` schemas allow empty/no-op updates that still bump version numbers.
  - `BUG-022` (`HrManagementPage.jsx`, `dashboardService.js`): HR expiring-docs KPI capped at `5` due to `take: 5` on dashboard widget.
  - `BUG-023` (`MedicationDetailPage.jsx`): Correction form missing conditional `required` on `outcomeReason`.
  - `BUG-025` (`tests`): `backend/tests/rbacMenu.test.js` omits `policies:acknowledge` (unlike `frontend/tests/navigation.test.js`); zero React component/E2E tests; mocked-DB tests bind loopback sockets.

### C. Low Bugs (`BUG-026` – `BUG-036`)
Reported technical debt & UX polish items (all plausible and low-risk):
- `BUG-026`: Unpurged expired/revoked `RefreshToken` rows.
- `BUG-027`: `ServiceUserAssignment` partial unique index in migration SQL not represented in `schema.prisma`; missing indexes on `ComplianceRecord.dueDate` and `AuditRecord.serviceUserId`.
- `BUG-028`: Unbounded `findMany` on `users`, `roles`, `assignments`, `training/courses`.
- `BUG-029`: Production JWT secret min length `16` (should be `32`) and `permissions` embedded in JWT payload.
- `BUG-030`: `datetime-local` defaults use UTC `.toISOString()` instead of local wall-clock time.
- `BUG-031`: `RiskAssessmentDetailPage` `act-owner` `<Select>` lacks disabled placeholder.
- `BUG-032`: `RolesPage.jsx` checkboxes not disabled in Demo Mode.
- `BUG-033`: Form dropdowns capped at `limit: 50`.
- `BUG-034`: `Sidebar.jsx` `isGroupActive` uses exact path match instead of prefix match for nested routes.
- `BUG-035`: `apiClient.js` non-`TOKEN_EXPIRED` `401` does not clear `AuthContext`; list pages fire 4–7 parallel KPI requests.
- `BUG-036`: `healthService.js` hardcodes `'Phase 1 - Foundation'`; unused `createRole`/`fetchCurrentUser`/`fetchHealthStatus` exports; `UsersPage.jsx` lacks user edit UI.

---

## 5. Architecture and Code Impact

| Area | Impact of Pulled Changes (`72989b6`) | Regression Risk |
|---|---|---|
| **Existing Architecture** | Preserved (single React SPA + Express API + PostgreSQL/Prisma). | Low |
| **Database Schema & Migrations** | `schema.prisma` and `migrations/` were **not** modified. However, `health.sql` (568 lines) was added at repo root. | Low (repo hygiene risk if `health.sql` contains local data) |
| **API Contracts** | Preserved. `policyValidators.js` now enforces `http://`/`https://` on `externalDocumentUrl` (valid improvement). | Very Low |
| **Authentication & RBAC** | `userService.js` now revokes `RefreshToken`s inside `$transaction` when `isActive === false` or `roleId` changes (positive security fix). | Very Low |
| **Frontend Routes & Modules** | Routes preserved. Added `ErrorBoundary.jsx` in `App.jsx`, `PasswordInput` in `LoginPage.jsx` / `UsersPage.jsx`, and 15s timeout in `apiClient.js`. | Low (note: 15s timeout could abort slow requests if backend stalls) |
| **Build & Test Configuration** | `backend` (`35/35` tests) and `frontend` (`6/6` tests + `vite build`) pass. `.agent/settings.json` hooks fail on macOS due to Windows paths. | Medium for `.agent/` hook execution on macOS |

---

## 6. Conflicting or Risky Instructions

1. **Scope Conflict (`RECOMMENDED-FIX-ROADMAP.md` vs Project Scope):** Phase 11 proposes building `/notifications`, `/settings`, and file uploads, which were previously excluded to keep the system strictly within the 13 client-approved modules.
2. **OS Path Conflict (`.agent/settings.json`):** Hardcodes Windows `C:/Program Files/nodejs/node.exe` and `C:/Program Files/Git/bin/bash.exe` in a macOS active workspace.
3. **Read-Only Audit Claim vs Actual Commit:** `COMPLETE-AUDIT-REPORT.md` states "STRICT READ-ONLY", yet the same commit (`72989b6`) included Quick Task `261212-k7b` code changes, UI `PasswordInput` edits, and `health.sql`.
4. **Root SQL Dump (`health.sql`):** Tracking a raw SQL dump in git risks exposing environment/database contents.
5. **Local Testing Flag Reminder:** `backend/.env` currently has `DEMO_READ_ONLY=false` for local testing; before any production or public deployment, `DEMO_READ_ONLY=true` and `DEMO_LOGIN_ENABLED=false` must be restored.

---

## 7. Recommended Fix Priority

1. **Priority 0 (Immediate Security, Data Integrity & UI Bugs):** `BUG-001` (rate limiting), `BUG-002` (dashboard PHI/PII scoping), `BUG-003` & `BUG-004` (DB partial unique indexes + `$transaction`), `BUG-005` & `BUG-006` (query filter overwrites), `BUG-007` (date validation), `BUG-008` & `BUG-009` (seed idempotency + admin lockout protection), `BUG-010` (`Button asChild`).
2. **Priority 1 (Validation, Concurrency & UX Fixes):** `BUG-011`–`BUG-024` (token rotation race, Prisma error mapping, `optionalNullableDate`, `PATCH` empty guards, `addCarePlanReview` lock, HR KPI count, MAR correction validation, route lazy-loading).
3. **Priority 2 (Client Scope Decision Required):** `/reports` completion, `/notifications`, `/settings`, file upload storage, and `createRole`/user edit UI.
4. **Priority 3 (QA Automation & Polish):** `BUG-025`–`BUG-036` (align `rbacMenu.test.js`, add Vitest/Playwright, token purge, DB indexes, UI polish).

---

## 8. Files That May Need Changes

- **P0 Backend:** `backend/package.json`, `backend/src/app.js`, `backend/src/routes/authRoutes.js`, `backend/src/routes/dashboardRoutes.js`, `backend/src/services/dashboardService.js`, `backend/src/services/policyService.js`, `backend/src/services/medicationService.js`, `backend/src/services/dailyCareNoteService.js`, `backend/src/services/carePlanService.js`, `backend/src/services/riskAssessmentService.js`, `backend/src/services/roleService.js`, `backend/src/services/userService.js`, `backend/src/validators/dailyCareNoteValidators.js`, `backend/src/validators/medicationValidators.js`, `backend/prisma/schema.prisma`, new Prisma migration, `backend/prisma/seed.js`.
- **P0 Frontend:** `frontend/src/components/ui/button.jsx`, `frontend/src/modules/dashboard/DashboardPage.jsx`.
- **P1 Backend & Frontend:** `backend/src/services/authService.js`, `backend/src/middleware/errorHandler.js`, `backend/src/services/staffService.js`, `backend/src/services/recruitmentService.js`, `backend/src/services/auditService.js`, `backend/src/services/trainingService.js`, `backend/src/services/actionPlanService.js`, `backend/src/services/complianceService.js`, `*Validators.js`, `frontend/src/modules/hr/HrManagementPage.jsx`, `frontend/src/modules/medications/MedicationDetailPage.jsx`, `frontend/src/routes/AppRoutes.jsx`, `frontend/vite.config.js`.
- **Tooling / Hygiene (Upon Approval):** `.agent/settings.json` (or `.gitignore`), `health.sql` (remove/ignore), `backend/tests/rbacMenu.test.js`.

---

## 9. Questions Requiring Project Lead Approval

1. **Feature Scope (Phase 11):** Should `/reports` be implemented now, and are `/notifications`, `/settings`, and file uploads approved for this release (or still out of scope)?
2. **`.agent/`, `.planning/`, and `health.sql`:** Should `.agent/` and `health.sql` be removed/gitignored, or should `.agent/settings.json` be updated to cross-platform `node`/`bash` commands?
3. **Dependencies & Schema Migration:** Are we approved to install `express-rate-limit` (`BUG-001`) and create a new Prisma migration for `BUG-003`, `BUG-004`, and `BUG-027`?
4. **HR Email Sync (`BUG-011`):** Should editing `StaffProfile.email` forbid changing a linked `User.email` without `users:manage`, or require explicit confirmation + refresh-token revocation?
5. **Demo Mode During QA:** Confirm keeping `DEMO_READ_ONLY=false` in local `.env` during bug-fix testing and restoring `DEMO_READ_ONLY=true` / `DEMO_LOGIN_ENABLED=false` before deployment.

---

## 10. Final Recommendation

**Verdict: Ready for controlled bug fixing on Priority 0 (`BUG-001`–`BUG-010`) and Priority 1 (`BUG-011`–`BUG-024`), subject to Project Lead approval on `express-rate-limit` and the `BUG-003`/`BUG-004` Prisma migration.**  
Priority 2 feature additions (`Reports`, `Notifications`, `Settings`, file uploads) and `.agent/`/`health.sql` repository cleanup require Project Lead clarification before execution.

