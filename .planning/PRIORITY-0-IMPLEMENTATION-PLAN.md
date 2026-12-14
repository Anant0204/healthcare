# Priority 0 Implementation Plan — `BUG-001` to `BUG-010`

**Date:** 2026-12-12  
**Role:** Senior Software Architect & Project Lead  
**Status:** Pre-Implementation Review (Planning Only — Awaiting Project Lead Approval)  
**Scope:** Strictly `BUG-001` through `BUG-010` only. Excludes Phase 11 (`Reports`, `Notifications`, `Settings`, file uploads) and all architecture rewrites.

---

## 1. Step 1 — Recheck Findings Summary

All 10 Priority 0 bugs (`BUG-001`–`BUG-010`) listed in `.planning/audit/BUG-AND-ERROR-REGISTER.md`, `.planning/audit/RECOMMENDED-FIX-ROADMAP.md`, and `AUDIT_REPORT_PLANNING_AGENT_BUGS.md` were re-verified against the live source files:

- **Security & Access Control:** `BUG-001` (missing rate limiting & `trust proxy`), `BUG-002` (unscoped `GET /api/dashboard/summary` leaking global PHI/staff PII to `CARE_WORKER`), `BUG-008` (`seed.js` wiping customized `RolePermission`s), `BUG-009` (`roleService.js` / `userService.js` allowing admin lockout).
- **Database Concurrency & Uniqueness:** `BUG-003` (`policy_acknowledgements` missing partial unique indexes), `BUG-004` (`medication_administrations` missing partial unique index on scheduled slots + non-transactional check).
- **Query & Validation Bugs:** `BUG-005` (`dailyCareNoteService.js` `where.OR` overwrite), `BUG-006` (`carePlanService.js` & `riskAssessmentService.js` `reviewDueOnly` overwriting `where.status`), `BUG-007` (`dailyCareNoteValidators.js` & `medicationValidators.js` unvalidated date strings causing `500`s).
- **Frontend UI Primitive:** `BUG-010` (`frontend/src/components/ui/button.jsx` ignoring `asChild` across 50 call sites).

---

## 2. Step 2 — Dependency & Database Impact Analysis

### A. `BUG-001` — `express-rate-limit` & Proxy Trust

- **Why `express-rate-limit` is required:**
  - `backend/package.json` currently includes `helmet`, `cors`, `morgan`, `cookie-parser`, `bcryptjs`, `jsonwebtoken`, `zod`, and `@prisma/client`, with **no** rate-limiting package.
  - Without throttling, `/api/auth/login` (`bcrypt.compare` cost 12), `/api/auth/demo-login`, and `/api/auth/refresh` can be brute-forced or CPU-exhausted indefinitely.
- **Exact Routes & Middleware Placement:**
  1. `backend/src/app.js`:
     - Set `app.set('trust proxy', 1)` before middleware so `req.ip` resolves accurately behind reverse proxies (Nginx, Render, Railway, Cloudflare).
     - Mount a general `/api` rate limiter before `app.use('/api', apiRoutes)` (e.g., 15-minute window, generous limit such as 300 req/IP, `standardHeaders: true`, `legacyHeaders: false`).
  2. `backend/src/routes/authRoutes.js`:
     - Apply a strict auth limiter (e.g., 15-minute window, 15–20 requests/IP, returning `429 RATE_LIMITED`) before `validateRequest` / handlers on:
       - `POST /api/auth/login`
       - `POST /api/auth/demo-login`
       - `POST /api/auth/refresh`
- **Testing Requirements:**
  - Use `skip: () => env.NODE_ENV === 'test' && process.env.ENABLE_RATE_LIMIT_IN_TEST !== 'true'` (or an equivalent env/app toggle) so existing 35 integration tests in `backend/tests/*.test.js` (which make repeated `/api/auth/login` and `/api/auth/demo-login` calls from `127.0.0.1`) are not accidentally throttled.
  - Add a dedicated test in `backend/tests/auth.test.js` that enables the limiter (`ENABLE_RATE_LIMIT_IN_TEST=true` or isolated test app) and asserts HTTP `429` after exceeding the threshold.

### B. `BUG-003` & `BUG-004` — Partial Unique Indexes & Migration Plan

- **Existing Schema & Migration History:**
  - 8 migrations currently applied (`20261211071205_phase2_auth_rbac` through `20261211125828_phase6_audits_action_plans`).
  - `20261211125733_phase5_policies_compliance/migration.sql` only creates non-unique indexes on `policy_acknowledgements`.
  - `backend/prisma/schema.prisma` (`MedicationAdministration`, line 548) only defines non-unique `@@index([medicationRecordId, scheduledFor])`.
- **Why Partial Unique Indexes Are Required (and Prisma Limitations):**
  - Prisma's `@@unique` does **not** support PostgreSQL `WHERE` clauses (`partial unique indexes`), and standard `UNIQUE` constraints fail for nullable/soft-superseded rows:
    - `policy_acknowledgements`: Historical superseded acknowledgements (`supersededAt IS NOT NULL`) must remain allowed, and `staffId`/`userId` are individually nullable.
    - `medication_administrations`: PRN doses have `scheduledFor = NULL`, so multiple PRN administrations for the same `medicationRecordId` must remain allowed, while scheduled slots (`scheduledFor IS NOT NULL`) must be unique per `(medicationRecordId, scheduledFor)`.
- **Proposed Migration SQL (`npx prisma migrate dev --create-only --name phase7_p0_partial_unique_indexes`):**
  ```sql
  -- BUG-003: Prevent duplicate active policy acknowledgements per staff or user
  CREATE UNIQUE INDEX "policy_acknowledgements_version_staff_active_key"
    ON "policy_acknowledgements" ("policyVersionId", "staffId")
    WHERE "staffId" IS NOT NULL AND "supersededAt" IS NULL;

  CREATE UNIQUE INDEX "policy_acknowledgements_version_user_active_key"
    ON "policy_acknowledgements" ("policyVersionId", "userId")
    WHERE "userId" IS NOT NULL AND "supersededAt" IS NULL;

  -- BUG-004: Prevent duplicate MAR entries for the same scheduled slot (PRN rows with NULL scheduledFor remain unrestricted)
  CREATE UNIQUE INDEX "medication_administrations_record_scheduled_key"
    ON "medication_administrations" ("medicationRecordId", "scheduledFor")
    WHERE "scheduledFor" IS NOT NULL;
  ```
- **Pre-Migration & Rollback Considerations:**
  - **Pre-check:** Before applying to any database, run a read-only `GROUP BY ... HAVING COUNT(*) > 1` check on `policy_acknowledgements` and `medication_administrations` to confirm zero pre-existing duplicate rows would block index creation.
  - **Rollback:** Drop the three indexes cleanly with `DROP INDEX IF EXISTS ...` without touching table rows or data.
  - **Schema Documentation:** Document the raw SQL partial unique indexes in `schema.prisma` comments (matching the existing pattern used for `ServiceUserAssignment` in `20261211113751_phase3_3_assignments`).

---

## 3. Step 3 — Detailed Fix Plan (`BUG-001` to `BUG-010`)

### `BUG-001` — Auth & API Rate Limiting (`CRITICAL`)
- **Root Cause:** No `express-rate-limit` middleware or `trust proxy` configuration exists.
- **Affected Files:** `backend/package.json`, `backend/src/app.js`, `backend/src/routes/authRoutes.js`, `backend/tests/auth.test.js`.
- **Proposed Minimal Change:** Install `express-rate-limit`; configure `app.set('trust proxy', 1)` + `/api` limiter in `app.js`; apply strict auth limiter on `/login`, `/demo-login`, `/refresh` in `authRoutes.js` returning structured JSON `{ success: false, error: { code: 'RATE_LIMITED', message: ... } }`.
- **Dependencies:** `express-rate-limit` npm package.
- **Regression Risks:** Existing test suites hitting auth endpoints repeatedly from `127.0.0.1` (mitigated via `NODE_ENV=test` skip unless explicitly tested).
- **Tests:** Assert `429 RATE_LIMITED` after threshold in `auth.test.js`.
- **Acceptance Criteria:** Rapid repeated auth calls return `429`; normal login/refresh and all 35 existing tests pass.

### `BUG-002` — Dashboard RBAC & PHI Scoping (`HIGH`)
- **Root Cause:** `GET /api/dashboard/summary` only checks `dashboard:view` and runs unscoped global queries across all service users, staff profiles, documents, training, and user logins.
- **Affected Files:** `backend/src/routes/dashboardRoutes.js`, `backend/src/controllers/dashboardController.js`, `backend/src/services/dashboardService.js`, `frontend/src/modules/dashboard/DashboardPage.jsx`, `backend/tests/auth.test.js` (or dashboard test).
- **Proposed Minimal Change:** Pass `req.user` into `getDashboardSummary(actor, prisma)`.
  - For `CARE_WORKER` (or callers without `service_users:view`), scope `activeServiceUsers`, `medicationAlerts`, `openActionPlans`, `openRiskActions` to active `ServiceUserAssignment` IDs (or omit if unpermitted).
  - Gate HR/staff/training/compliance/audit/admin widgets (`activeStaffCount`, `expiringDocuments`, `upcomingTraining`, `complianceBreakdown`, `auditBreakdown`, `openFindingsCount`, `openVacanciesCount`, `activePoliciesCount`, `recentLogins`, `totalUsers`/`activeUsers`/`totalRoles`) by the caller's actual permissions (`staff_records:view`/`hr:view`, `training:view`, `compliance:view`, `audits:view`, `recruitment:view`, `policies:view`, `users:manage`, `roles:manage`), returning `null`/omitted sections when unpermitted.
  - Update `DashboardPage.jsx` to render widgets conditionally only when the user has permission / section data is non-null.
- **Dependencies:** Existing `getAssignedServiceUserFilter` / `ServiceUserAssignment` helper.
- **Regression Risks:** `ADMIN` and `CARE_MANAGER` must see identical dashboard data to today.
- **Tests:** Integration tests verifying `CARE_WORKER` does not receive unassigned service user names/medications, staff documents, or `recentLogins`, while `ADMIN` and `CARE_MANAGER` retain full widgets.
- **Acceptance Criteria:** Zero unassigned PHI or staff PII exposed to `CARE_WORKER` on `GET /api/dashboard/summary`.

### `BUG-003` — Policy Acknowledgement Partial Unique Indexes (`HIGH`)
- **Root Cause:** `policy_acknowledgements` lacks partial unique indexes for active (`supersededAt IS NULL`) rows; `acknowledgePolicy` relies on `P2002` catch.
- **Affected Files:** New Prisma migration (`phase7_p0_partial_unique_indexes`), `backend/prisma/schema.prisma` (comment), `backend/src/services/policyService.js`, `backend/tests/phase4To8Hardening.test.js`.
- **Proposed Minimal Change:** Add partial unique indexes in migration + explicit `tx.policyAcknowledgement.findFirst` check inside `acknowledgePolicy` `$transaction`, keeping `rethrowIfConflict` mapping `P2002 -> 409 ALREADY_ACKNOWLEDGED`.
- **Dependencies:** Clean DB state (no pre-existing duplicate active acknowledgements).
- **Regression Risks:** Migration failure if duplicate active rows exist in local DB (check first).
- **Tests:** Concurrent `Promise.all` `POST /api/policies/:id/acknowledgements` test asserting one `201` and one `409`.
- **Acceptance Criteria:** Concurrent identical acknowledgements cannot create duplicate active rows.

### `BUG-004` — MAR Scheduled Slot Concurrency & Partial Unique Index (`HIGH`)
- **Root Cause:** `recordAdministration` runs a non-transactional `findFirst` check for `(medicationRecordId, scheduledFor)` and `medication_administrations` has no unique index.
- **Affected Files:** Same Prisma migration (`phase7_p0_partial_unique_indexes`), `backend/src/services/medicationService.js`, `backend/tests/medications.test.js`.
- **Proposed Minimal Change:** Add partial unique index (`WHERE "scheduledFor" IS NOT NULL`), wrap `recordAdministration` in `prisma.$transaction`, and map `P2002` to `409 DUPLICATE_MAR_SLOT`.
- **Dependencies:** `BUG-003` migration.
- **Regression Risks:** PRN doses (`scheduledFor = null`) must still allow multiple administrations.
- **Tests:** Concurrent `Promise.all` `POST /api/medications/:id/administrations` with identical `scheduledFor` asserting `201` + `409`, plus PRN multiple-dose regression test.
- **Acceptance Criteria:** Double-submit of a scheduled MAR slot returns `409` and never inserts two rows.

### `BUG-005` — Daily Care Notes `where.OR` Overwrite (`HIGH`)
- **Root Cause:** `concernsOnly` and `search` both assign `where.OR` in `listDailyCareNotes`, so `search` overwrites `concernsOnly`.
- **Affected Files:** `backend/src/services/dailyCareNoteService.js` (`lines 77-91`), `backend/tests/dailyCareNotes.test.js`.
- **Proposed Minimal Change:** Build an `andConditions = []` array and push `{ OR: [...] }` for `concernsOnly` and `{ OR: [...] }` for `search`, attaching `...(andConditions.length ? { AND: andConditions } : {})`.
- **Dependencies:** None.
- **Regression Risks:** Minimal; preserves `assignedIds`, `serviceUserId`, `category`, and `activityRange` filters.
- **Tests:** Integration test calling `GET /api/daily-care-notes?concernsOnly=true&search=<keyword>` confirming non-concern notes matching `<keyword>` are excluded.
- **Acceptance Criteria:** `concernsOnly` and `search` combine with logical `AND`.

### `BUG-006` — Care Plans & Risk Assessments `reviewDueOnly` Overwriting `status` (`HIGH`)
- **Root Cause:** `if (reviewDueOnly)` assigns `where.status = { in: ['ACTIVE', 'UNDER_REVIEW'] }`, overwriting explicit `status` and restricted worker filters.
- **Affected Files:** `backend/src/services/carePlanService.js` (`lines 181-190`), `backend/src/services/riskAssessmentService.js` (`lines 155-164`), `backend/tests/carePlans.test.js`, `backend/tests/riskAssessments.test.js`.
- **Proposed Minimal Change:** Push `{ status: { in: ['ACTIVE', 'UNDER_REVIEW'] }, nextReviewDate: { lte: dueCutoff } }` into `where.AND` alongside existing `restrictedWhere` / `status` conditions instead of overwriting `where.status`.
- **Dependencies:** None.
- **Regression Risks:** Low; verify `CARE_WORKER` status restrictions still apply.
- **Tests:** Test `status=DRAFT&reviewDueOnly=true` and `status=ARCHIVED&reviewDueOnly=true` return empty arrays.
- **Acceptance Criteria:** `reviewDueOnly` intersects with explicit `status` and role-based status restrictions.

### `BUG-007` — Date String Validation in Daily Care Notes & Medication Validators (`HIGH`)
- **Root Cause:** `dateFrom`, `dateTo`, and `scheduledFor` accept arbitrary strings without checking `Date.parse`, causing `Invalid Date` Prisma `500` errors.
- **Affected Files:** `backend/src/validators/dailyCareNoteValidators.js`, `backend/src/validators/medicationValidators.js`, `backend/tests/dailyCareNotes.test.js`, `backend/tests/medications.test.js`.
- **Proposed Minimal Change:** Add Zod `.refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid date format.')` on `dateFrom`, `dateTo`, and `scheduledFor` (accepting valid `YYYY-MM-DD` and ISO-8601 strings).
- **Dependencies:** None.
- **Regression Risks:** Must keep accepting both `YYYY-MM-DD` and full ISO-8601 strings sent by existing frontend filters.
- **Tests:** Assert `GET /api/daily-care-notes?dateFrom=not-a-date` and `POST /api/medications/:id/administrations` with invalid `scheduledFor` return `400 VALIDATION_ERROR`.
- **Acceptance Criteria:** Invalid dates return `400`, never `500`.

### `BUG-008` — Non-Idempotent Role-Permission Reset in `seed.js` (`HIGH`)
- **Root Cause:** `seed.js` unconditionally deletes all `RolePermission` rows for the 4 roles and overwrites demo passwords/active states on every run.
- **Affected Files:** `backend/prisma/seed.js` (`lines 172-178, 267-284`).
- **Proposed Minimal Change:**
  - Preserve existing role permissions if a role already has `rolePermission` rows (unless `process.env.SEED_RESET_ROLES === 'true'`).
  - Skip demo user seeding when `process.env.NODE_ENV === 'production'` unless explicitly enabled.
  - Ensure fresh/empty roles still get all default permissions, and missing new permission keys can be synced safely without wiping custom grants when `SEED_RESET_ROLES` is unset (or document `SEED_RESET_ROLES=true` for full reset).
- **Dependencies:** None.
- **Regression Risks:** Note that existing `ADMIN` roles missing newly added permissions must still receive them if `rolePermission` count is 0 or via additive `createMany({ skipDuplicates: true })` for `ADMIN`.
- **Tests:** Run seed -> customize a non-admin role permission -> re-run seed -> verify customization is preserved.
- **Acceptance Criteria:** Re-running `prisma:seed` does not wipe admin-configured role permissions.

### `BUG-009` — Admin Lockout Protection (`users`, `roles`) (`HIGH`)
- **Root Cause:** `updateRolePermissions` ignores `existingRole.isSystem` (allowing stripping `roles:manage` / `users:manage` from `ADMIN`); `updateUser` allows deactivating or demoting the last active `ADMIN`.
- **Affected Files:** `backend/src/services/roleService.js`, `backend/src/services/userService.js`, `backend/tests/auth.test.js` (or new admin test).
- **Proposed Minimal Change:**
  - In `roleService.js` `updateRolePermissions`: when `existingRole.isSystem === true`, reject if `uniqueKeys` omits `'roles:manage'` or `'users:manage'` (`400 SYSTEM_ADMIN_PERMISSIONS_LOCKED`).
  - In `userService.js` `updateUser`: inside `$transaction`, if existing user is an active `ADMIN` and `data.isActive === false` or `data.roleId` changes away from `ADMIN`, count remaining active `ADMIN` users (`excluding id`) and throw `400 LAST_ADMIN_PROTECTED` if count is `0`.
- **Dependencies:** None.
- **Regression Risks:** Non-system roles (`CARE_MANAGER`, `NURSE`, `CARE_WORKER`, custom roles) remain fully editable.
- **Tests:** Attempt stripping `roles:manage` from `ADMIN` (`400`) and deactivating last active `ADMIN` (`400`).
- **Acceptance Criteria:** System cannot be locked out of user/role administration.

### `BUG-010` — `Button` `asChild` Support (`HIGH`)
- **Root Cause:** `frontend/src/components/ui/button.jsx` does not handle `asChild`, rendering `<button aschild="true"><a ...>` across 50 call sites and logging React DOM warnings.
- **Affected Files:** `frontend/src/components/ui/button.jsx`, `frontend/tests/navigation.test.js` (or UI unit check).
- **Proposed Minimal Change:** Accept `asChild = false` in `Button`; when `asChild && React.isValidElement(children)`, return `React.cloneElement(children, { ...props, ref, className: cn(buttonVariants({ variant, size, className }), children.props.className) })`.
- **Dependencies:** None.
- **Regression Risks:** Verify disabled `asChild` links (if any) and confirm all 50 `<Button asChild>` call sites pass a single valid React element child.
- **Tests:** Run `frontend` build (`vite build`) + unit test verifying `asChild` renders `<a>` without `<button>` wrapper or `asChild` DOM attribute.
- **Acceptance Criteria:** Zero `asChild` React console warnings and valid accessible HTML on all 50 call sites.

---

## 4. Step 4 — Scope Protection

Strictly excluded from this implementation phase:
- No `/reports` backend/UI implementation.
- No `/notifications` or `/settings` modules.
- No file upload infrastructure.
- No changes to `.agent/` or `.planning/audit/` content.
- No schema changes beyond `BUG-003` and `BUG-004` partial unique indexes.

---

## 5. Approval Gate

Waiting for Project Lead approval to execute **Priority 0 (`BUG-001`–`BUG-010`)**:
1. Approve installing `express-rate-limit` in `backend/`.
2. Approve creating Prisma migration `phase7_p0_partial_unique_indexes` for `policy_acknowledgements` (`BUG-003`) and `medication_administrations` (`BUG-004`).
3. Approve applying the `BUG-001`–`BUG-010` fixes and running full backend + frontend verification.

