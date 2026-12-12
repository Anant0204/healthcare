# Bug and Error Register

**Audit Date:** 2026-12-12  
**Audit Mode:** Read-Only (Static Code Inspection + Observed Session Runtime Results)  
**Total Bugs Registered:** 36 (`1 CRITICAL`, `9 HIGH`, `15 MEDIUM`, `11 LOW`)

---

## Summary by Severity

| Severity | Count | Bug IDs |
| --- | --- | --- |
| **CRITICAL** | 1 | `BUG-001` |
| **HIGH** | 9 | `BUG-002` – `BUG-010` |
| **MEDIUM** | 15 | `BUG-011` – `BUG-025` |
| **LOW** | 11 | `BUG-026` – `BUG-036` |

---

## CRITICAL

### BUG-001
1. **Unique Bug ID:** `BUG-001`
2. **Severity:** `CRITICAL`
3. **Module Name:** Security / Authentication (`auth`)
4. **Exact Affected File & Line Numbers:** `backend/src/app.js:10-39`, `backend/src/routes/authRoutes.js:9-13`, `backend/package.json:16-27`
5. **Root Cause:** No request rate-limiting middleware (`express-rate-limit` or equivalent) or `trust proxy` configuration exists on `/api/auth/login`, `/api/auth/demo-login`, `/api/auth/refresh`, or `/api/*`.
6. **Technical Explanation:** Authentication endpoints accept unlimited consecutive POST requests without per-IP or per-account throttling, enabling automated credential stuffing, brute-force password guessing, and refresh-token flooding.
7. **Reproduction Steps:** Send 1,000+ rapid `POST /api/auth/login` requests with varying passwords for an active user email.
8. **Expected Behavior:** Requests exceeding a threshold (e.g., 10–20 auth attempts per 15 minutes) return `429 Too Many Requests` with `Retry-After`.
9. **Actual Behavior:** Every request reaches `bcrypt.compare` and PostgreSQL until CPU/DB saturates; no `429` response is ever returned.
10. **Recommended Fix:** Install `express-rate-limit`, configure `app.set('trust proxy', 1)` in `backend/src/app.js` for reverse-proxy deployments, and apply strict rate limiters on `/api/auth/login`, `/api/auth/demo-login`, and `/api/auth/refresh`, plus a general `/api` limiter.
11. **Dependencies & Regression Risks:** Ensure `auth.test.js` and E2E suites are not throttled in `NODE_ENV=test` or use high/disabled limits in test mode.
12. **Verification Method:** Automated API test sending >N failed `POST /api/auth/login` requests and asserting HTTP `429`.

---

## HIGH

### BUG-002
1. **Unique Bug ID:** `BUG-002`
2. **Severity:** `HIGH`
3. **Module Name:** Dashboard / RBAC & PHI Isolation (`dashboard`)
4. **Exact Affected File & Line Numbers:** `backend/src/routes/dashboardRoutes.js:7-9`, `backend/src/services/dashboardService.js:7-216`, `backend/prisma/seed.js:134`
5. **Root Cause:** `GET /api/dashboard/summary` only checks `dashboard:view` (granted to `CARE_WORKER`) and runs unscoped global Prisma queries across all service users, all staff profiles, and all user login events.
6. **Technical Explanation:** A `CARE_WORKER` who is restricted to assigned service users receives `medicationAlertRows` (names & medications of unassigned service users), `upcomingTrainingRows` (staff names/codes), `expiringDocumentRows` (staff HR documents), and `recentLogins` (all system users).
7. **Reproduction Steps:** Log in as `CARE_WORKER` (or Demo Care Worker) and call `GET /api/dashboard/summary`.
8. **Expected Behavior:** `CARE_WORKER` only sees counts/alerts scoped to their active `ServiceUserAssignment` records, and HR/staff/login widgets are omitted unless the actor holds `hr:view`/`staff_records:view`/`users:manage`.
9. **Actual Behavior:** Global PHI and staff PII are returned in the JSON payload.
10. **Recommended Fix:** Pass `req.user` to `getDashboardSummary(actor, prisma)`, scope service-user/medication/care-plan/risk queries with `getAssignedServiceUserFilter`, and gate HR/admin widgets by permissions.
11. **Dependencies & Regression Risks:** `DashboardPage.jsx` must handle `null`/omitted widget sections gracefully when a role lacks permission for that widget.
12. **Verification Method:** Integration test calling `GET /api/dashboard/summary` as `CARE_WORKER` and asserting unassigned PHI and staff PII are absent.

### BUG-003
1. **Unique Bug ID:** `BUG-003`
2. **Severity:** `HIGH`
3. **Module Name:** Policies / Database Integrity (`policies`)
4. **Exact Affected File & Line Numbers:** `backend/prisma/schema.prisma:839-858`, `backend/prisma/migrations/20261211125733_phase5_policies_compliance/migration.sql:101-108`, `backend/src/services/policyService.js:334-351`
5. **Root Cause:** `acknowledgePolicy` relies on `rethrowIfConflict` catching `P2002`, but `policy_acknowledgements` has no partial unique index on `(policyVersionId, staffId)` or `(policyVersionId, userId)` where `supersededAt IS NULL`.
6. **Technical Explanation:** Without a DB unique constraint or pre-insert check inside `$transaction`, concurrent or repeated acknowledgement requests insert duplicate active acknowledgement rows.
7. **Reproduction Steps:** Send two concurrent `POST /api/policies/:id/acknowledgements` requests for the same active policy version and user/staff.
8. **Expected Behavior:** First succeeds (`201`), second fails with `409 Conflict`.
9. **Actual Behavior:** Both requests succeed and create duplicate active acknowledgement rows.
10. **Recommended Fix:** Add partial unique indexes on `policy_acknowledgements` (`WHERE "supersededAt" IS NULL`) via a new Prisma migration and add an explicit `findFirst` check inside `$transaction` in `acknowledgePolicy`.
11. **Dependencies & Regression Risks:** Existing duplicate rows in any live DB must be cleaned/superseded before applying the unique index migration.
12. **Verification Method:** Integration test firing parallel `POST /api/policies/:id/acknowledgements` calls and asserting one `201` and one `409`.

### BUG-004
1. **Unique Bug ID:** `BUG-004`
2. **Severity:** `HIGH`
3. **Module Name:** Medication (MAR) / Concurrency (`medications`)
4. **Exact Affected File & Line Numbers:** `backend/prisma/schema.prisma:520-551`, `backend/src/services/medicationService.js:330-370`
5. **Root Cause:** `recordAdministration` checks `(medicationRecordId, scheduledFor)` via a non-transactional `findFirst`, and `schema.prisma:548` only defines a non-unique `@@index`.
6. **Technical Explanation:** Under concurrent requests (e.g., double-click or two staff recording the same scheduled slot simultaneously), both `findFirst` calls return `null` and both insert a dose administration for the same `scheduledFor` timestamp.
7. **Reproduction Steps:** Send two concurrent `POST /api/medications/:id/administrations` requests with identical `scheduledFor`.
8. **Expected Behavior:** Only one dose administration is recorded; the second returns `409 Conflict`.
9. **Actual Behavior:** Both inserts succeed, risking double-dosing records in MAR.
10. **Recommended Fix:** Add a partial unique index on `medication_administrations ("medicationRecordId", "scheduledFor") WHERE "scheduledFor" IS NOT NULL` via migration, wrap `recordAdministration` in `$transaction`, and map `P2002` to `409`.
11. **Dependencies & Regression Risks:** PRN doses (`scheduledFor = null`) must remain unrestricted (handled by `WHERE "scheduledFor" IS NOT NULL`).
12. **Verification Method:** Concurrent `Promise.all` integration test for `POST /api/medications/:id/administrations` with the same `scheduledFor`.

### BUG-005
1. **Unique Bug ID:** `BUG-005`
2. **Severity:** `HIGH`
3. **Module Name:** Daily Care Notes (`daily-care-notes`)
4. **Exact Affected File & Line Numbers:** `backend/src/services/dailyCareNoteService.js:82-90`
5. **Root Cause:** Both `concernsOnly` and `search` filters assign `where.OR = [...]` at the top level of the Prisma `where` object.
6. **Technical Explanation:** When a user enables `concernsOnly=true` and also enters a `search` term, `where.OR` from `search` overwrites `where.OR` from `concernsOnly`, returning non-concern notes that match the search string.
7. **Reproduction Steps:** On `/daily-care-notes`, check `Concerns / Escalations Only`, type a search keyword, and submit filter.
8. **Expected Behavior:** Only notes matching BOTH `concernsOnly` AND `search` are returned.
9. **Actual Behavior:** `concernsOnly` is silently ignored when `search` is non-empty.
10. **Recommended Fix:** Push both `OR` clauses into `where.AND = [...]`.
11. **Dependencies & Regression Risks:** Low risk; ensure `where.AND` also preserves restricted-worker `serviceUserId` filtering.
12. **Verification Method:** Unit/integration test calling `listDailyCareNotes` with both `concernsOnly: true` and `search: 'morning'`.

### BUG-006
1. **Unique Bug ID:** `BUG-006`
2. **Severity:** `HIGH`
3. **Module Name:** Care Plans & Risk Assessments (`care-plans`, `risk-assessments`)
4. **Exact Affected File & Line Numbers:** `backend/src/services/carePlanService.js:182-189`, `backend/src/services/riskAssessmentService.js:156-163`
5. **Root Cause:** `reviewDueOnly=true` overwrites `where.status = { in: ['ACTIVE', 'UNDER_REVIEW'] }`, clobbering any explicit `status` filter and (in `carePlanService.js`) overriding restricted worker status filters.
6. **Technical Explanation:** If a user filters by `status=DRAFT` and `reviewDueOnly=true`, `DRAFT` is overwritten and `ACTIVE`/`UNDER_REVIEW` records are returned instead.
7. **Reproduction Steps:** Query `GET /api/care-plans?status=DRAFT&reviewDueOnly=true` or `GET /api/risk-assessments?status=ARCHIVED&reviewDueOnly=true`.
8. **Expected Behavior:** `status` and `reviewDueOnly` intersect cleanly (returning 0 results if `DRAFT`/`ARCHIVED` is combined with `reviewDueOnly`).
9. **Actual Behavior:** `status` filter is ignored and `ACTIVE`/`UNDER_REVIEW` records are returned.
10. **Recommended Fix:** Combine status constraints via `AND` or intersect `where.status` with `['ACTIVE', 'UNDER_REVIEW']`.
11. **Dependencies & Regression Risks:** Verify `carePlans.test.js` and `riskAssessments.test.js` continue passing.
12. **Verification Method:** API test querying `status=DRAFT&reviewDueOnly=true` and asserting empty list.

### BUG-007
1. **Unique Bug ID:** `BUG-007`
2. **Severity:** `HIGH`
3. **Module Name:** Daily Care Notes & Medication Validators (`daily-care-notes`, `medications`)
4. **Exact Affected File & Line Numbers:** `backend/src/validators/dailyCareNoteValidators.js:14-15`, `backend/src/validators/medicationValidators.js:46-47,90-93`, `backend/src/services/dailyCareNoteService.js:70-74`, `backend/src/services/medicationService.js:242-246`
5. **Root Cause:** `dateFrom`, `dateTo`, and `scheduledFor` accept arbitrary strings without checking `Date.parse` validity before passing `new Date(val)` to Prisma.
6. **Technical Explanation:** Passing `"not-a-date"` creates `Invalid Date`, which causes Prisma to throw a runtime error mapped to `500 Internal Server Error` instead of `400 VALIDATION_ERROR`.
7. **Reproduction Steps:** Call `GET /api/daily-care-notes?dateFrom=invalid` or `POST /api/medications/:id/administrations` with `scheduledFor: "invalid"`.
8. **Expected Behavior:** `400 Bad Request` (`VALIDATION_ERROR`).
9. **Actual Behavior:** `500 Internal Server Error`.
10. **Recommended Fix:** Add a shared Zod `isoDateTimeSchema` / `dateOnlySchema` refinement validating `!Number.isNaN(Date.parse(val))`.
11. **Dependencies & Regression Risks:** Low; ensure valid ISO strings (`YYYY-MM-DD` and full ISO-8601) remain accepted.
12. **Verification Method:** Validator unit test + API test sending `dateFrom=invalid` and asserting `400`.

### BUG-008
1. **Unique Bug ID:** `BUG-008`
2. **Severity:** `HIGH`
3. **Module Name:** Database Seeding / Deployment (`seed.js`)
4. **Exact Affected File & Line Numbers:** `backend/prisma/seed.js:172-178,267-284`
5. **Root Cause:** `seed.js` unconditionally deletes all `RolePermission` rows for `ADMIN`, `CARE_MANAGER`, `NURSE`, `CARE_WORKER` and overwrites demo account passwords/active states on every run.
6. **Technical Explanation:** If an administrator customizes role permissions via `/admin/roles` and `npm run prisma:seed` is later re-executed during deployment, all custom role permissions are wiped.
7. **Reproduction Steps:** Modify `NURSE` permissions in `/admin/roles`, run `npm run prisma:seed`, then inspect `NURSE` permissions.
8. **Expected Behavior:** Re-running seed in an already-configured environment should be idempotent and preserve admin-customized permissions.
9. **Actual Behavior:** Custom permissions are deleted and reset to `PROVISIONAL_ROLES`.
10. **Recommended Fix:** Only seed role permissions when a role has 0 permissions (or guard full reset behind `SEED_RESET_ROLES=true`), and skip demo user creation when `NODE_ENV=production`.
11. **Dependencies & Regression Risks:** Ensure fresh DB setup (`prisma:seed` on empty DB) still seeds all 4 roles and permissions.
12. **Verification Method:** Seed DB, modify a role permission, re-run seed, and assert customization is preserved.

### BUG-009
1. **Unique Bug ID:** `BUG-009`
2. **Severity:** `HIGH`
3. **Module Name:** Admin / User & Role Management (`users`, `roles`)
4. **Exact Affected File & Line Numbers:** `backend/src/services/userService.js:72-120`, `backend/src/services/roleService.js:91-158`
5. **Root Cause:** `updateUser` does not block deactivating or demoting the last active `ADMIN`, and `updateRolePermissions` allows stripping `users:manage` / `roles:manage` from `isSystem: true` (`ADMIN`).
6. **Technical Explanation:** An admin can accidentally demote the only other admin or strip `roles:manage` from `ADMIN`, permanently locking all users out of system administration.
7. **Reproduction Steps:** On `/admin/roles`, uncheck `roles:manage` on `ADMIN` and click Save (or deactivate the only other active admin).
8. **Expected Behavior:** Backend rejects stripping `roles:manage`/`users:manage` from `isSystem` admin roles and prevents deactivating/demoting the last active `ADMIN`.
9. **Actual Behavior:** Operation succeeds and locks out admin access.
10. **Recommended Fix:** In `updateRolePermissions`, forbid removing `roles:manage` or `users:manage` from `isSystem` roles; in `updateUser`, check active `ADMIN` count inside `$transaction` before deactivation/role change.
11. **Dependencies & Regression Risks:** None for normal non-system roles.
12. **Verification Method:** Unit/integration test attempting to strip `roles:manage` from `ADMIN` and asserting `400`.

### BUG-010
1. **Unique Bug ID:** `BUG-010`
2. **Severity:** `HIGH`
3. **Module Name:** Frontend UI Primitives & Navigation (`ui/button`, 18 modules)
4. **Exact Affected File & Line Numbers:** `frontend/src/components/ui/button.jsx:30-41` and 50 `<Button asChild><Link ... /></Button>` call sites (including `HrManagementPage.jsx:124,146,154,266`, `StaffRecordsListPage.jsx:138,145,166`, `RecruitmentListPage.jsx:133,140,161`, `PoliciesListPage.jsx:149,156,177`, `ComplianceListPage.jsx:151,158,179`, `AuditsListPage.jsx:129,136,157`, `ActionPlansListPage.jsx:160,167,188`)
5. **Root Cause:** `Button` in `button.jsx` does not handle `asChild` and spreads `...props` directly onto `<button>`.
6. **Technical Explanation:** Renders invalid nested interactive HTML (`<button aschild="true"><a href="...">...</a></button>`), triggers React DOM warnings (`React does not recognize the asChild prop...`, observed in live browser audit on `/hr`), breaks keyboard focus/accessibility, and makes outer button padding unclickable.
7. **Reproduction Steps:** Open `/hr` or `/staff-records` in Chrome DevTools and inspect Console + DOM of `"Add Staff Profile"` / `"View"` buttons.
8. **Expected Behavior:** `<Button asChild><Link to="...">` renders a single `<a>` element styled with button classes.
9. **Actual Behavior:** Renders `<button aschild="true"><a>...</a></button>` and logs a React error in DevTools Console.
10. **Recommended Fix:** Implement `asChild` in `button.jsx` using `React.cloneElement` (merging `className` and props onto the child element when `asChild && React.isValidElement(children)`).
11. **Dependencies & Regression Risks:** Test all 50 `<Button asChild>` call sites to confirm single-element child (`<Link>`).
12. **Verification Method:** Render check + Chrome DevTools inspection confirming zero `asChild` console warnings and no nested `<button><a>` in DOM.

---

## MEDIUM

### BUG-011
1. **Unique Bug ID:** `BUG-011`
2. **Severity:** `MEDIUM`
3. **Module Name:** Staff Records & Recruitment / Account Integrity (`staff`, `recruitment`)
4. **Exact Affected File & Line Numbers:** `backend/src/services/staffService.js:113-118,185-190`, `backend/src/services/recruitmentService.js:223-225`
5. **Root Cause:** Linking a `User` to a `StaffProfile` or updating `StaffProfile.email` silently overwrites `User.email` without confirmation or revoking active refresh tokens.
6. **Technical Explanation:** An HR manager with `staff_records:manage` (who does not hold `users:manage`) can silently change a user's login email without the user's or admin's knowledge.
7. **Reproduction Steps:** Edit a linked `StaffProfile` email on `/staff-records/:id/edit` and save.
8. **Expected Behavior:** Either require explicit confirmation / `users:manage` or reject mismatched emails on HR edits.
9. **Actual Behavior:** `User.email` is silently overwritten.
10. **Recommended Fix:** Reject `email` changes on `StaffProfile` that diverge from linked `User.email` unless explicitly confirmed, and revoke active `RefreshToken`s when login email changes.
11. **Dependencies & Regression Risks:** Update `StaffFormPage.jsx` to show linked `User.email` sync warning/validation.
12. **Verification Method:** Integration test editing linked `StaffProfile.email` and verifying expected guard.

### BUG-012
1. **Unique Bug ID:** `BUG-012`
2. **Severity:** `MEDIUM`
3. **Module Name:** Authentication / Token Rotation (`auth`)
4. **Exact Affected File & Line Numbers:** `backend/src/services/authService.js:255-273`
5. **Root Cause:** `refreshUserSession` updates `existingRecord` without `revokedAt: null` in the `where` clause or a `FOR UPDATE` row lock.
6. **Technical Explanation:** Two simultaneous `POST /api/auth/refresh` requests with the same refresh token can both read `revokedAt === null` and both mint new token pairs instead of triggering token-reuse family revocation.
7. **Reproduction Steps:** Fire two parallel `POST /api/auth/refresh` calls with the same refresh cookie.
8. **Expected Behavior:** First succeeds; second sees `revokedAt !== null` and revokes the token family (`401 REFRESH_TOKEN_REUSED`).
9. **Actual Behavior:** Race window allows both requests to succeed.
10. **Recommended Fix:** Use `tx.refreshToken.updateMany({ where: { id: existingRecord.id, revokedAt: null }, data: { revokedAt: now, ... } })` and abort with family revocation if `count === 0`.
11. **Dependencies & Regression Risks:** Ensure frontend `performRefresh()` single-flight promise in `apiClient.js` continues working normally.
12. **Verification Method:** Concurrent `Promise.all` refresh test in `auth.test.js`.

### BUG-013
1. **Unique Bug ID:** `BUG-013`
2. **Severity:** `MEDIUM`
3. **Module Name:** Risk Assessments (`risk-assessments`)
4. **Exact Affected File & Line Numbers:** `backend/src/services/riskAssessmentService.js:271-296,299-357`
5. **Root Cause:** `updateRiskAssessment` skips `responsibleUserId` active check and `carePlanId` ownership check; `createRiskAssessment` skips `templateId` existence check.
6. **Technical Explanation:** Invalid `templateId` triggers an unhandled Prisma `P2003` (`500`), and `updateRiskAssessment` can link a `CarePlan` belonging to a different `ServiceUser` or an inactive `responsibleUserId`.
7. **Reproduction Steps:** `POST /api/risk-assessments` with random UUID `templateId`, or `PATCH` with another service user's `carePlanId`.
8. **Expected Behavior:** `400 Bad Request` with clear validation message.
9. **Actual Behavior:** `500` on invalid `templateId`; cross-patient `carePlanId` accepted on `PATCH`.
10. **Recommended Fix:** Validate `templateId`, `responsibleUserId` (`isActive: true`), and `carePlanId` (`serviceUserId` match) in both create and update.
11. **Dependencies & Regression Risks:** None.
12. **Verification Method:** Integration tests in `riskAssessments.test.js`.

### BUG-014
1. **Unique Bug ID:** `BUG-014`
2. **Severity:** `MEDIUM`
3. **Module Name:** Error Handling Middleware (`middleware/errorHandler`)
4. **Exact Affected File & Line Numbers:** `backend/src/middleware/errorHandler.js:28-36`
5. **Root Cause:** Only Prisma error codes `P2002` and `P2025` are mapped; `P2003` (foreign key constraint) and `P2023` (invalid UUID/column format) fall through to `500`.
6. **Technical Explanation:** Any missed FK check in a service leaks a generic `500 INTERNAL_ERROR` instead of a clean `400`/`404` client error.
7. **Reproduction Steps:** Trigger a `P2003` FK violation in any endpoint lacking a pre-check.
8. **Expected Behavior:** `400 INVALID_REFERENCE` (or `400 INVALID_ID` for `P2023`).
9. **Actual Behavior:** `500 INTERNAL_ERROR`.
10. **Recommended Fix:** Map `P2003` → `400` and `P2023` → `400` in `errorHandler.js`.
11. **Dependencies & Regression Risks:** Minimal; only changes unhandled Prisma constraint 500s into structured 400s.
12. **Verification Method:** Unit test calling `errorHandler` with mock `{ code: 'P2003' }` and `{ code: 'P2023' }`.

### BUG-015
1. **Unique Bug ID:** `BUG-015`
2. **Severity:** `MEDIUM`
3. **Module Name:** Role Management (`roles`)
4. **Exact Affected File & Line Numbers:** `backend/src/services/roleService.js:49-58`
5. **Root Cause:** `createRole` compares `permissions.length !== data.permissionKeys.length` without deduplicating `data.permissionKeys`.
6. **Technical Explanation:** Passing `["dashboard:view", "dashboard:view"]` causes `permissions.length` (`1`) !== `permissionKeys.length` (`2`) and throws `400 INVALID_PERMISSION`.
7. **Reproduction Steps:** `POST /api/roles` with duplicate key in `permissionKeys`.
8. **Expected Behavior:** Duplicate keys are deduplicated and role is created.
9. **Actual Behavior:** Fails with `400 INVALID_PERMISSION`.
10. **Recommended Fix:** Deduplicate `const uniqueKeys = [...new Set(data.permissionKeys)]` before querying `prisma.permission.findMany`.
11. **Dependencies & Regression Risks:** None.
12. **Verification Method:** Unit test calling `createRole` with duplicate permission keys.

### BUG-016
1. **Unique Bug ID:** `BUG-016`
2. **Severity:** `MEDIUM`
3. **Module Name:** Validators / Nullable Date Clearing (`staff`, `recruitment`, `training`, `policies`)
4. **Exact Affected File & Line Numbers:** `backend/src/validators/staffValidators.js:16-20`, `backend/src/validators/recruitmentValidators.js:17-21`, `backend/src/validators/trainingValidators.js:16-20`, `backend/src/validators/policyValidators.js:16-20`
5. **Root Cause:** `optionalNullableDate` transforms `""` into `undefined` instead of `null`.
6. **Technical Explanation:** In Prisma `update`, `undefined` means "do not change this field", so clearing an optional date in an HTML form (`""`) leaves the old date intact in PostgreSQL (and blocks `COMPLETED -> SCHEDULED` training status changes).
7. **Reproduction Steps:** Edit a staff profile with an `endDate` or `expiryDate`, clear the date input, and save.
8. **Expected Behavior:** Date is cleared to `null` in DB.
9. **Actual Behavior:** Old date remains unchanged in DB.
10. **Recommended Fix:** Transform `""` to `null` (keeping `undefined` only when the key is omitted).
11. **Dependencies & Regression Risks:** Ensure `create*` schemas still accept `null` or `undefined` cleanly.
12. **Verification Method:** Validator unit test verifying `""` parses to `null` while omitted key parses to `undefined`.

### BUG-017
1. **Unique Bug ID:** `BUG-017`
2. **Severity:** `MEDIUM`
3. **Module Name:** Audits (`audits`)
4. **Exact Affected File & Line Numbers:** `backend/src/services/auditService.js:150-167`
5. **Root Cause:** `updateAudit` skips the linked `ActionPlan` conflict check when clearing `serviceUserId` to `null`, and `NOT: { serviceUserId }` in Prisma SQL misses rows where `serviceUserId IS NULL`.
6. **Technical Explanation:** Clearing `serviceUserId` on an audit that has linked `ActionPlan`s with a `serviceUserId` creates inconsistent cross-record `serviceUserId` values.
7. **Reproduction Steps:** Update an audit that has linked service-user `ActionPlan`s and set `serviceUserId: null`.
8. **Expected Behavior:** `400`/`409` error blocking inconsistent `serviceUserId` change.
9. **Actual Behavior:** Update succeeds and leaves mismatched `serviceUserId` between `AuditRecord` and `ActionPlan`.
10. **Recommended Fix:** Explicitly check `existing` vs `nextServiceUserId` (including `null` cases) and query conflicting `ActionPlan`s with `{ OR: [{ serviceUserId: { not: nextServiceUserId } }, { serviceUserId: null }] }` as appropriate.
11. **Dependencies & Regression Risks:** None.
12. **Verification Method:** Integration test in `phase4To8Hardening.test.js`.

### BUG-018
1. **Unique Bug ID:** `BUG-018`
2. **Severity:** `MEDIUM`
3. **Module Name:** Training (`training`)
4. **Exact Affected File & Line Numbers:** `backend/src/services/trainingService.js:26-34`
5. **Root Cause:** `validateRecordDates` checks `completedDate` and `expiryDate` presence for `EXPIRED` training records, but does not verify `expiryDate >= completedDate`.
6. **Technical Explanation:** A training record can be saved with `expiryDate` earlier than `completedDate`.
7. **Reproduction Steps:** `POST /api/training/records` with `status: 'EXPIRED'`, `completedDate: '2026-12-10'`, `expiryDate: '2026-01-01'`.
8. **Expected Behavior:** `400 Validation Error`.
9. **Actual Behavior:** Record is saved with `expiryDate < completedDate`.
10. **Recommended Fix:** Add `if (expiryDate < completedDate) throw new AppError(...)` in `validateRecordDates`.
11. **Dependencies & Regression Risks:** None.
12. **Verification Method:** Unit test for `validateRecordDates`.

### BUG-019
1. **Unique Bug ID:** `BUG-019`
2. **Severity:** `MEDIUM`
3. **Module Name:** Medication (MAR) (`medications`)
4. **Exact Affected File & Line Numbers:** `backend/src/services/medicationService.js:253,80-98`
5. **Root Cause:** `listAdministrations` filters by `where.outcome = outcome` on the original `MedicationAdministration.outcome` column instead of considering `MedicationAdministrationCorrection` overrides.
6. **Technical Explanation:** If an administration was originally recorded as `OMITTED` and later corrected to `ADMINISTERED`, filtering by `outcome=ADMINISTERED` misses it and filtering by `outcome=OMITTED` falsely includes it.
7. **Reproduction Steps:** Record `OMITTED` MAR entry, append correction to `ADMINISTERED`, then query `GET /api/medications/administrations?outcome=ADMINISTERED`.
8. **Expected Behavior:** Filter reflects `effectiveValues.outcome`.
9. **Actual Behavior:** Filter uses stale original `outcome`.
10. **Recommended Fix:** Either materialize `effectiveOutcome` on `MedicationAdministration` when appending corrections or filter post-merge when `outcome` filter is supplied.
11. **Dependencies & Regression Risks:** Post-merge filtering affects DB-level `count`/`skip`/`take`; materializing `effectiveOutcome` preserves pagination accuracy.
12. **Verification Method:** Integration test in `medications.test.js`.

### BUG-020
1. **Unique Bug ID:** `BUG-020`
2. **Severity:** `MEDIUM`
3. **Module Name:** Optimistic Locking / Concurrency (`action-plans`, `audits`, `compliance`, `staff`, `care-plans`)
4. **Exact Affected File & Line Numbers:** `backend/src/services/actionPlanService.js:218-259`, `backend/src/services/auditService.js:121-193`, `backend/src/services/complianceService.js:156-224`, `backend/src/services/staffService.js:151-220`, `backend/src/services/carePlanService.js:460-510`
5. **Root Cause:** `ActionPlan`, `AuditRecord`, `ComplianceRecord`, and `StaffProfile` lack `version` / `expectedVersion` optimistic concurrency checks, and `addCarePlanReview` reads `currentVersion` outside `$transaction`.
6. **Technical Explanation:** Simultaneous edits on these modules silently overwrite each other (lost update), and `addCarePlanReview` can record a stale `resultingVersion` if an edit happens concurrently.
7. **Reproduction Steps:** Open the same Action Plan / Audit / Compliance / Staff edit form in two tabs, save both.
8. **Expected Behavior:** Second save detects version conflict (`409`) or `addCarePlanReview` reads `currentVersion` inside `$transaction` with `FOR UPDATE`.
9. **Actual Behavior:** Last write silently overwrites earlier changes.
10. **Recommended Fix:** Move `addCarePlanReview` read inside `$transaction` (`FOR UPDATE`), and add `version` / `updatedAt` CAS checks to `ActionPlan`, `AuditRecord`, `ComplianceRecord`, and `StaffProfile`.
11. **Dependencies & Regression Risks:** Requires schema migration if adding `version` columns; frontend forms would pass `expectedVersion`.
12. **Verification Method:** Concurrency integration test asserting `409` on stale `expectedVersion`.

### BUG-021
1. **Unique Bug ID:** `BUG-021`
2. **Severity:** `MEDIUM`
3. **Module Name:** PATCH Request Validators (All Modules)
4. **Exact Affected File & Line Numbers:** `backend/src/validators/policyValidators.js:74-84`, `backend/src/validators/riskAssessmentValidators.js:88-107`, `backend/src/validators/staffValidators.js:72-89`, `backend/src/validators/complianceValidators.js:56-67`, `backend/src/validators/auditValidators.js:58-66`, `backend/src/validators/actionPlanValidators.js:50-57`, `backend/src/validators/userValidators.js:19-24`
5. **Root Cause:** `PATCH` schemas make all fields optional without a `.refine()` requiring at least one mutable field; in `policyValidators` and `riskAssessmentValidators`, an empty `PATCH` with only `expectedVersion` + `changeReason` still bumps `currentVersion`.
6. **Technical Explanation:** Empty/no-op `PATCH` payloads succeed and create redundant version snapshots (`PolicyVersion`, `RiskAssessmentVersion`).
7. **Reproduction Steps:** Send `PATCH /api/policies/:id` with only `{ expectedVersion, changeReason }`.
8. **Expected Behavior:** `400 VALIDATION_ERROR` ("At least one field must be updated").
9. **Actual Behavior:** `200 OK` and version number increments with zero field changes.
10. **Recommended Fix:** Add `.refine()` to `PATCH` schemas requiring at least one mutable field to be `!== undefined`.
11. **Dependencies & Regression Risks:** None for valid UI edits.
12. **Verification Method:** Validator unit tests sending empty/metadata-only `PATCH` bodies.

### BUG-022
1. **Unique Bug ID:** `BUG-022`
2. **Severity:** `MEDIUM`
3. **Module Name:** HR Management UI (`hr`)
4. **Exact Affected File & Line Numbers:** `frontend/src/modules/hr/HrManagementPage.jsx:131,223`, `backend/src/services/dashboardService.js:73`
5. **Root Cause:** `HrManagementPage` displays `expiringDocs.length` from `dashboard.widgets.expiringDocuments.items`, which is capped at `take: 5` in `dashboardService.js`.
6. **Technical Explanation:** If there are 12 expiring staff documents, the HR KPI card displays `5` instead of `12`.
7. **Reproduction Steps:** Create 6+ expiring staff documents and open `/hr`.
8. **Expected Behavior:** KPI card displays the true total count of expiring/expired documents.
9. **Actual Behavior:** Displays at most `5`.
10. **Recommended Fix:** Return `expiringDocumentsCount` from `dashboardService.js` via `prisma.staffDocument.count(...)` and display it in `HrManagementPage.jsx`.
11. **Dependencies & Regression Risks:** None.
12. **Verification Method:** Unit/integration check with >5 expiring documents.

### BUG-023
1. **Unique Bug ID:** `BUG-023`
2. **Severity:** `MEDIUM`
3. **Module Name:** Medication (MAR) UI (`medications`)
4. **Exact Affected File & Line Numbers:** `frontend/src/modules/medications/MedicationDetailPage.jsx:394-400`, `backend/src/validators/medicationValidators.js:131-141`
5. **Root Cause:** The "Append MAR Correction" form does not mark `outcomeReason` as `required` when `correctionForm.outcome` is `REFUSED`, `OMITTED`, `UNAVAILABLE`, or `OTHER`.
6. **Technical Explanation:** Unlike the administration form, the correction form submits empty `outcomeReason` to the backend and fails with `400 VALIDATION_ERROR`.
7. **Reproduction Steps:** Open a medication detail page, click Correct on an administration, select `REFUSED`, leave reason blank, submit.
8. **Expected Behavior:** Client-side form validation prompts for reason before hitting API.
9. **Actual Behavior:** Submits to API and displays `400` validation error.
10. **Recommended Fix:** Add conditional `required` and visual `*` indicator on `outcomeReason` when `outcome` is `REFUSED`/`OMITTED`/`UNAVAILABLE`/`OTHER`.
11. **Dependencies & Regression Risks:** None.
12. **Verification Method:** Manual/E2E UI check on `MedicationDetailPage`.

### BUG-024
1. **Unique Bug ID:** `BUG-024`
2. **Severity:** `MEDIUM`
3. **Module Name:** Frontend Build / Performance (`frontend`)
4. **Exact Affected File & Line Numbers:** `frontend/src/routes/AppRoutes.jsx:6-46`, `frontend/vite.config.js:8-24`
5. **Root Cause:** All ~40 page components are eagerly imported in `AppRoutes.jsx` with no `React.lazy()`/`Suspense` and no `manualChunks` in `vite.config.js`.
6. **Technical Explanation:** `vite build` produces a single monolithic `635.79 kB` JS bundle (exceeding Vite's 500 kB threshold), increasing initial load time on mobile/slow connections.
7. **Reproduction Steps:** Run `npm --prefix frontend run build`.
8. **Expected Behavior:** Route-level code splitting keeps initial chunk well under 500 kB.
9. **Actual Behavior:** `dist/assets/index-*.js` is `635.79 kB` with Vite chunk-size warning.
10. **Recommended Fix:** Convert non-auth routes in `AppRoutes.jsx` to `React.lazy()` + `<Suspense>` and configure `manualChunks` (`react`, `router`, `lucide`) in `vite.config.js`.
11. **Dependencies & Regression Risks:** Verify route transitions show a clean loading fallback.
12. **Verification Method:** Run `vite build` and verify chunk sizes < 500 kB.

### BUG-025
1. **Unique Bug ID:** `BUG-025`
2. **Severity:** `MEDIUM`
3. **Module Name:** Testing Infrastructure (`tests`)
4. **Exact Affected File & Line Numbers:** `backend/tests/rbacMenu.test.js:40-53`, `frontend/tests/navigation.test.js:44-58`, `frontend/package.json:10-27`, `backend/tests/health.test.js:12-27`, `backend/tests/auth.test.js:261-266`
5. **Root Cause:** (a) Zero frontend UI/component/auth/API-client tests and zero E2E tests; (b) `rbacMenu.test.js` fixture omits `policies:acknowledge` (diverging from `navigation.test.js` and `seed.js`); (c) `health.test.js` and `auth.test.js` require binding `127.0.0.1:0` loopback sockets even for mocked-DB tests (failing with `EACCES` in sandboxed runners).
6. **Technical Explanation:** Critical UI flows, token refresh, and admin endpoints (`/api/users`, `/api/roles`) have zero test coverage, and mock-DB backend tests cannot run in restricted sandboxes.
7. **Reproduction Steps:** Run `npm test` in `backend/` inside sandbox; compare `rbacMenu.test.js` vs `navigation.test.js`.
8. **Expected Behavior:** Unit/mock tests pass without network sockets; fixtures match `seed.js`; UI & E2E tests cover auth and CRUD.
9. **Actual Behavior:** Mocked-DB HTTP tests fail with `fetch failed` / `EACCES` in sandbox; UI/E2E/Admin tests do not exist.
10. **Recommended Fix:** Align `rbacMenu.test.js` fixture with `seed.js`, add Vitest + React Testing Library + Playwright E2E, and add supertest/in-process mock tests for admin & controller layers.
11. **Dependencies & Regression Risks:** Adding Vitest/Playwright adds devDependencies (explicitly deferred until after audit approval).
12. **Verification Method:** Run `npm test` in both `backend` and `frontend` and Playwright E2E suite.

---

## LOW

### BUG-026
1. **Unique Bug ID:** `BUG-026`
2. **Severity:** `LOW`
3. **Module Name:** Database / Refresh Token Lifecycle (`auth`)
4. **Exact Affected File & Line Numbers:** `backend/prisma/schema.prisma:65-82`, `backend/src/services/authService.js`
5. **Root Cause:** Expired and revoked `RefreshToken` rows are never purged.
6. **Technical Explanation:** Table grows unboundedly over time.
7. **Reproduction Steps:** Repeatedly log in, refresh, and log out; inspect `refresh_tokens` row count.
8. **Expected Behavior:** Periodic cleanup purges expired/old revoked tokens.
9. **Actual Behavior:** Rows remain indefinitely.
10. **Recommended Fix:** Add a periodic cleanup task or startup purge for `expiresAt < now()` / `revokedAt < 30 days ago`.
11. **Dependencies & Regression Risks:** Keep recently revoked tokens briefly for replay detection if needed.
12. **Verification Method:** Verify cleanup query deletes expired tokens while keeping active ones.

### BUG-027
1. **Unique Bug ID:** `BUG-027`
2. **Severity:** `LOW`
3. **Module Name:** Database Schema Drift / Indexes (`prisma/schema.prisma`)
4. **Exact Affected File & Line Numbers:** `backend/prisma/schema.prisma:294-309`, `backend/prisma/migrations/20261211113751_phase3_3_assignments/migration.sql:23-24`, `backend/prisma/schema.prisma:767-776`, `backend/prisma/schema.prisma:899-907`
5. **Root Cause:** Partial unique index on `service_user_assignments` exists in migration SQL but is not represented in `schema.prisma`; `ComplianceRecord.dueDate` and `AuditRecord.serviceUserId` lack indexes.
6. **Technical Explanation:** `prisma db push` or schema diffs could miss the manual partial unique index, and dashboard/audit queries on `dueDate`/`serviceUserId` do sequential scans at scale.
7. **Reproduction Steps:** Compare `schema.prisma` `ServiceUserAssignment` indexes with `phase3_3_assignments/migration.sql`.
8. **Expected Behavior:** Documented/indexed foreign keys and filter columns.
9. **Actual Behavior:** Missing indexes on `ComplianceRecord.dueDate` and `AuditRecord.serviceUserId`.
10. **Recommended Fix:** Add `@@index([dueDate])` on `ComplianceRecord`, `@@index([serviceUserId])` on `AuditRecord`, and document the raw SQL partial unique index clearly.
11. **Dependencies & Regression Risks:** Requires a small Prisma migration.
12. **Verification Method:** `npx prisma validate` and migration diff check.

### BUG-028
1. **Unique Bug ID:** `BUG-028`
2. **Severity:** `LOW`
3. **Module Name:** Backend Pagination (`users`, `roles`, `assignments`, `training`)
4. **Exact Affected File & Line Numbers:** `backend/src/services/userService.js:24-35`, `backend/src/services/roleService.js:3-42`, `backend/src/services/assignmentService.js:61-75`, `backend/src/services/trainingService.js:41-58`
5. **Root Cause:** `listUsers`, `listRoles`, `listPermissions`, `listAssignments`, and `listTrainingCourses` run unbounded `findMany` queries without `take`/`skip`.
6. **Technical Explanation:** As user/assignment/course counts grow, responses grow unboundedly.
7. **Reproduction Steps:** Call `GET /api/users` or `GET /api/training/courses` with 1,000+ rows.
8. **Expected Behavior:** Paginated or capped response.
9. **Actual Behavior:** Returns all rows in one query.
10. **Recommended Fix:** Add optional `page`/`limit` pagination consistent with `staffService.js`.
11. **Dependencies & Regression Risks:** Update frontend callers (`adminService.js`, `TrainingPage.jsx`) if response shape changes.
12. **Verification Method:** API test with `page` and `limit` query params.

### BUG-029
1. **Unique Bug ID:** `BUG-029`
2. **Severity:** `LOW`
3. **Module Name:** Auth / Configuration (`env.js`, `jwt.js`)
4. **Exact Affected File & Line Numbers:** `backend/src/config/env.js:6-13`, `backend/src/utils/jwt.js:1-14`
5. **Root Cause:** Production JWT secret length check only requires `>= 16` chars (`env.js:11`) instead of `>= 32`, and JWT payload embeds `permissions` array (`jwt.js:13`) even though `authenticate` reloads permissions from PostgreSQL.
6. **Technical Explanation:** Short secrets weaken HS256 signing; embedding permissions inflates JWT header size unnecessarily.
7. **Reproduction Steps:** Inspect `env.js:11` and `jwt.js:13`.
8. **Expected Behavior:** `>= 32` chars in production and minimal JWT claims (`sub`, `role`, `isDemo`).
9. **Actual Behavior:** Accepts 16-char secrets and embeds full `permissions` array.
10. **Recommended Fix:** Increase production min length to 32 chars and omit `permissions` from JWT payload (if frontend only reads `/auth/me` & login response `user`).
11. **Dependencies & Regression Risks:** Check `auth.test.js` test tokens before changing JWT payload.
12. **Verification Method:** Unit test for `env.js` validation and `jwt.js` payload.

### BUG-030
1. **Unique Bug ID:** `BUG-030`
2. **Severity:** `LOW`
3. **Module Name:** Frontend Form Date/Time Defaults (`daily-care-notes`, `medications`)
4. **Exact Affected File & Line Numbers:** `frontend/src/modules/dailyCareNotes/DailyCareNoteFormPage.jsx:24`, `frontend/src/modules/medications/MedicationDetailPage.jsx:42`
5. **Root Cause:** `new Date().toISOString().slice(0, 16)` formats UTC time into `datetime-local` inputs instead of local wall-clock time.
6. **Technical Explanation:** In non-UTC timezones (e.g., IST `+05:30`), default `activityAt` and `administeredAt` appear 5.5 hours behind local time.
7. **Reproduction Steps:** Open `/daily-care-notes/new` in a non-UTC browser timezone.
8. **Expected Behavior:** Default timestamp matches local browser clock.
9. **Actual Behavior:** Shows UTC timestamp.
10. **Recommended Fix:** Format local `YYYY-MM-DDTHH:mm` using `getFullYear()`, `getMonth()`, `getDate()`, `getHours()`, `getMinutes()`.
11. **Dependencies & Regression Risks:** None.
12. **Verification Method:** Check default input value in browser in `+05:30` timezone.

### BUG-031
1. **Unique Bug ID:** `BUG-031`
2. **Severity:** `LOW`
3. **Module Name:** Risk Assessment UI (`risk-assessments`)
4. **Exact Affected File & Line Numbers:** `frontend/src/modules/riskAssessments/RiskAssessmentDetailPage.jsx:73,283-294`
5. **Root Cause:** `<Select id="act-owner">` lacks a placeholder option and submit guard when `actionOwnerId` is `''`.
6. **Technical Explanation:** If `owners` list is empty or unselected, form can submit `actionOwnerId: ''` and hit a 400 error.
7. **Reproduction Steps:** Open `/risk-assessments/:id` Add Control Action when `actionOwnerId` is empty.
8. **Expected Behavior:** Disabled placeholder option + disabled submit until owner selected.
9. **Actual Behavior:** Submits empty `actionOwnerId`.
10. **Recommended Fix:** Add `<option value="" disabled>Select owner...</option>` and disable submit if `!actionOwnerId`.
11. **Dependencies & Regression Risks:** None.
12. **Verification Method:** UI inspection on `RiskAssessmentDetailPage`.

### BUG-032
1. **Unique Bug ID:** `BUG-032`
2. **Severity:** `LOW`
3. **Module Name:** Roles Admin UI (`roles`)
4. **Exact Affected File & Line Numbers:** `frontend/src/modules/admin/RolesPage.jsx:168-173`
5. **Root Cause:** Permission checkboxes are not disabled when `isDemoMode` is `true` (only Save button is disabled).
6. **Technical Explanation:** Demo users can toggle checkboxes in UI even though Save is disabled.
7. **Reproduction Steps:** Log in as Demo Admin, navigate to `/admin/roles`, click permission checkboxes.
8. **Expected Behavior:** Checkboxes are disabled in Demo Mode.
9. **Actual Behavior:** Checkboxes toggle visually.
10. **Recommended Fix:** Add `disabled={isDemoMode || saving}` to checkboxes.
11. **Dependencies & Regression Risks:** None.
12. **Verification Method:** Check `/admin/roles` in Demo Mode.

### BUG-033
1. **Unique Bug ID:** `BUG-033`
2. **Severity:** `LOW`
3. **Module Name:** Frontend Dropdown Pagination Caps (Multiple Modules)
4. **Exact Affected File & Line Numbers:** `CarePlanFormPage.jsx:58`, `RiskAssessmentFormPage.jsx:58`, `DailyCareNoteFormPage.jsx:44,48`, `MedicationFormPage.jsx:41`, `RecruitmentListPage.jsx:55,64-73`, `VacancyFormPage.jsx:50`, `PolicyFormPage.jsx:55`, `PolicyDetailPage.jsx:67`, `ComplianceFormPage.jsx:63,65`, `AuditFormPage.jsx:54,56`, `ActionPlanFormPage.jsx:84,86-91`, `TrainingPage.jsx:132`
5. **Root Cause:** Form dropdowns and `RecruitmentListPage` applicant totals fetch only page 1 with `limit: 50`.
6. **Technical Explanation:** Once service users, staff, or vacancies exceed 50 records, items beyond #50 disappear from dropdowns and `RecruitmentListPage` applicant KPI miscounts.
7. **Reproduction Steps:** Seed >50 service users or staff profiles and open `/care-plans/new` or `/training`.
8. **Expected Behavior:** Searchable/paginated selectors or dedicated `/options` endpoints.
9. **Actual Behavior:** Truncated at 50 items.
10. **Recommended Fix:** Add lightweight `/options` endpoints or async search inputs.
11. **Dependencies & Regression Risks:** Medium refactor; low urgency for <50 active records.
12. **Verification Method:** Test with 55+ records.

### BUG-034
1. **Unique Bug ID:** `BUG-034`
2. **Severity:** `LOW`
3. **Module Name:** Sidebar Navigation (`layout`)
4. **Exact Affected File & Line Numbers:** `frontend/src/layouts/Sidebar.jsx:55`
5. **Root Cause:** `isGroupActive` checks `location.pathname === c.path` instead of prefix matching.
6. **Technical Explanation:** Navigating to nested routes like `/staff-records/new` or `/care-plans/:id` does not auto-highlight/expand the parent sidebar group.
7. **Reproduction Steps:** Navigate to `/staff-records/new` and inspect sidebar group highlight.
8. **Expected Behavior:** Parent group *Staff & HR* remains active.
9. **Actual Behavior:** Parent group loses active state on nested routes.
10. **Recommended Fix:** Use `location.pathname === c.path || location.pathname.startsWith(`${c.path}/`)`.
11. **Dependencies & Regression Risks:** None.
12. **Verification Method:** Navigate to `/staff-records/new` and inspect sidebar active state.

### BUG-035
1. **Unique Bug ID:** `BUG-035`
2. **Severity:** `LOW`
3. **Module Name:** Frontend API Client & Chatty KPIs (`apiClient`, List Pages)
4. **Exact Affected File & Line Numbers:** `frontend/src/services/apiClient.js:90-114`, `HrManagementPage.jsx:50-66`, `PoliciesListPage.jsx:54-71`, `ComplianceListPage.jsx:54-67`, `AuditsListPage.jsx:51-57`, `ActionPlansListPage.jsx:70-83`, `RecruitmentListPage.jsx:53-58`, `TrainingPage.jsx:110-133`
5. **Root Cause:** (a) Non-`TOKEN_EXPIRED` `401` responses in `apiClient.js` do not clear `AuthContext` state via `onUnauthorizedCallback()`; (b) List pages fire 4–7 parallel `limit: 1` requests on every filter change just to compute KPI counts.
6. **Technical Explanation:** (a) If a user's token is invalidated (`UNAUTHORIZED`), UI keeps stale `user` state until refresh; (b) Extra network chatter on every list load.
7. **Reproduction Steps:** Deactivate/revoke a user session while logged in and trigger an API call; observe Network tab on `/policies` or `/compliance`.
8. **Expected Behavior:** `401` on authenticated request logs out cleanly; list endpoint returns KPI counts in `meta`.
9. **Actual Behavior:** Stale auth state remains; 4–7 parallel requests per list load.
10. **Recommended Fix:** Invoke `onUnauthorizedCallback()` on `401` when `inMemoryAccessToken` was present; add status counts to list `meta`.
11. **Dependencies & Regression Risks:** Ensure login `401` does not trigger `onUnauthorizedCallback()` (use `skipAuthRefresh: true` on login).
12. **Verification Method:** Network tab check + auth state test.

### BUG-036
1. **Unique Bug ID:** `BUG-036`
2. **Severity:** `LOW`
3. **Module Name:** Health Endpoint & Unused Exports / Missing UI Features (`health`, `admin`, `reports`)
4. **Exact Affected File & Line Numbers:** `backend/src/services/healthService.js:20`, `frontend/src/services/adminService.js:28`, `frontend/src/services/authService.js:29`, `frontend/src/services/healthService.js:3`, `frontend/src/modules/admin/UsersPage.jsx`
5. **Root Cause:** `healthService.js` hardcodes `phase: 'Phase 1 - Foundation'`; `createRole`, `fetchCurrentUser`, and `fetchHealthStatus` are exported but unused in UI; `UsersPage.jsx` has no UI to edit a user's name/role or create a new custom role.
6. **Technical Explanation:** Minor dead code/stale metadata and missing UI wiring for `POST /api/roles` and user name/role editing.
7. **Reproduction Steps:** `GET /api/health` and inspect `RolesPage.jsx` / `UsersPage.jsx`.
8. **Expected Behavior:** Accurate health metadata and UI support for `createRole` / user editing if required.
9. **Actual Behavior:** Stale `"Phase 1"` string and unused service exports.
10. **Recommended Fix:** Update `healthService.js` metadata and wire `createRole` / user edit UI if needed by admin workflow.
11. **Dependencies & Regression Risks:** None.
12. **Verification Method:** `GET /api/health` response check.
