# Backend Architecture, API & Security Audit (`BACKEND-AUDIT.md`)

**Scope:** `c:\Users\ASUS\Desktop\healthcare\backend\src` (routes, controllers, services, validators, middleware, config, utils) + cross-check against `backend/prisma/schema.prisma` and `backend/prisma/seed.js`.  
**Verification Method:** Static code inspection of every file in `backend/src`. Runtime execution against a live PostgreSQL database was **not** performed in this read-only audit.

---

## 1. Module-by-Module Classification Matrix

| Module | Base Route | Classification | Notes |
|---|---|---|---|
| **Health** | `/api/health` | **Fully implemented** | DB connectivity check (`SELECT 1`); minor stale `phase` label. |
| **Auth & Sessions** | `/api/auth` | **Fully implemented** | Login, demo-login, refresh token rotation + reuse detection, logout, `/me`. Lacks rate limiting. |
| **Users** | `/api/users` | **Partially implemented** | `GET /`, `POST /`, `PATCH /:id` implemented. No pagination/filtering, no `GET /:id`. |
| **Roles & Permissions** | `/api/roles` | **Partially implemented** | `GET /`, `GET /permissions`, `POST /`, `PUT /:id/permissions`. Duplicate key bug in `createRole`; no `ADMIN` system-role protection. |
| **Management Dashboard** | `/api/dashboard` | **Broken (RBAC Leak)** | Real DB aggregations work, but `GET /summary` leaks clinical/HR/MAR/login PII to `CARE_WORKER`. |
| **Service Users** | `/api/service-users` | **Fully implemented** | Paginated list, search, status filter, detail, create, patch, status/archive. |
| **Care Plans** | `/api/care-plans` | **Partially implemented** | Versioned CRUD, reviews, status transitions, worker scoping. `reviewDueOnly` overwrites `status` filter. |
| **Assignments** | `/api/assignments` | **Fully implemented** | List, assignable workers, create, revoke. List is unpaginated. |
| **Risk Assessments** | `/api/risk-assessments` | **Partially implemented** | Versioned CRUD, control actions, status transitions. `reviewDueOnly` bug; `updateRiskAssessment` skips `responsibleUserId`/`carePlanId` validation; `RiskAssessmentTemplate` has no endpoints. |
| **Daily Care Notes** | `/api/daily-care-notes` | **Partially implemented** | Immutable notes + row-locked append-only amendments. `search` overwrites `concernsOnly`; unvalidated `dateFrom`/`dateTo` can trigger 500. |
| **Medications (MAR)** | `/api/medications` | **Partially implemented** | Meds CRUD/status, MAR administration, row-locked corrections. Unvalidated `dateFrom`/`dateTo`/`scheduledFor` can trigger 500; `outcome` filter ignores corrections. |
| **Staff & HR** | `/api/staff` | **Partially implemented** | Staff profiles, user linking, documents metadata. `""` in `PATCH` date fields doesn't clear dates; no file upload. |
| **Recruitment** | `/api/recruitment` | **Fully implemented** | Vacancies, applicants, stage transitions, transactional hire + staff creation + policy ack migration. Minor `optionalNullableDate` `""` issue. |
| **Training** | `/api/training` | **Partially implemented** | Courses & training records. `EXPIRED` status lacks `expiryDate >= completedDate` check; `""` in `PATCH` date fields doesn't clear dates. |
| **Policies** | `/api/policies` | **Partially implemented** | Versioned policies, status, self-service & admin-recorded acknowledgements. Empty `PATCH` bumps version; `effectiveDate: ""` ignored. |
| **Compliance** | `/api/compliance` | **Fully implemented** | Scoped (`ORGANIZATION`/`STAFF`/`SERVICE_USER`) CRUD with action-plan consistency checks. |
| **Audits** | `/api/audits` | **Partially implemented** | Audits + row-locked findings. `updateAudit` `serviceUserId` conflict check mishandles `NULL` / clearing. |
| **Action Plans** | `/api/action-plans` | **Fully implemented** | Multi-source (`AUDIT`/`COMPLIANCE`/`RISK`/`GENERAL`) CRUD with `FOR SHARE` locking. |
| **Reports** | `/api/reports` | **Not implemented** | No routes, controllers, services, or models. |
| **Notifications** | `/api/notifications` | **Not implemented** | No routes, controllers, services, or models. |
| **Settings** | `/api/settings` | **Not implemented** | No routes, controllers, services, or models. |
| **File Uploads** | N/A | **Not implemented** | No upload middleware (`multer`) or file storage/download endpoints. |

---

## 2. Detailed Findings & Bug Register

### HIGH Severity

#### BE-01: Dashboard Summary Leaks Clinical, HR, MAR, and User PII to `CARE_WORKER`
- **Module:** Dashboard (`backend/src/routes/dashboardRoutes.js:7-9`, `backend/src/services/dashboardService.js:7-216`)
- **Root Cause:** `GET /api/dashboard/summary` only checks `requirePermissions('dashboard:view')`, which `CARE_WORKER` possesses (`backend/prisma/seed.js:134`). `getDashboardSummary()` unconditionally queries and returns `medicationAlertRows` (service user names + medication names), `upcomingTrainingRows` (staff names + employee codes), `expiringDocumentRows` (staff names + document titles), and `recentLogins` (user names + roles + timestamps), even though `CARE_WORKER` lacks `service_users:view`, `medication_records:view`, `staff_records:view`, `hr:view`, `training:view`, `compliance:view`, `audits:view`, and `action_plans:view`.
- **Expected vs Actual:** Dashboard widgets should be filtered by `req.user.permissions` (and active assignments for clinical data). Currently, any `CARE_WORKER` receives organization-wide sensitive PII.
- **Recommended Fix:** Pass `req.user` into `getDashboardSummary(req.user, prisma)` and gate each query/widget on the corresponding permission (and `getAssignedServiceUserFilter` where applicable).

#### BE-02: `dailyCareNoteService.listDailyCareNotes` — `search` Silently Overwrites `concernsOnly`
- **Module:** Daily Care Notes (`backend/src/services/dailyCareNoteService.js:82-90`)
- **Root Cause:** Both `concernsOnly` (line 82) and `search` (lines 83-90) spread an `OR` key directly onto the top-level `where` object. When both query params are supplied, `search`'s `OR` overwrites `concernsOnly`'s `OR`.
- **Expected vs Actual:** Both filters should apply together (`AND`). Currently `concernsOnly=true` is silently ignored whenever `search` is non-empty.
- **Recommended Fix:** Push both `OR` clauses into `where.AND = [...]`.

#### BE-03: Unvalidated Date Strings Cause `Invalid Date` -> Unhandled `500 INTERNAL_ERROR`
- **Module:** Daily Care Notes & Medications
  - `backend/src/validators/dailyCareNoteValidators.js:14-15` + `backend/src/services/dailyCareNoteService.js:70-74` (`dateFrom`, `dateTo`)
  - `backend/src/validators/medicationValidators.js:46-47` + `backend/src/services/medicationService.js:242-246` (`dateFrom`, `dateTo`)
  - `backend/src/validators/medicationValidators.js:90-93` (`scheduledFor` in `createAdministrationSchema`)
- **Root Cause:** `dateFrom`, `dateTo`, and `scheduledFor` are accepted as arbitrary strings and passed to `new Date(v)` without checking `!Number.isNaN(parsed.getTime())`. Passing an invalid date string produces `Invalid Date`, causing Prisma to throw a runtime error that `errorHandler.js` reports as `500 INTERNAL_ERROR`.
- **Recommended Fix:** Validate all date/datetime inputs in Zod with `.refine((v) => !Number.isNaN(new Date(v).getTime()), 'Invalid date.')`.

#### BE-04: `reviewDueOnly=true` Overwrites `status` Filter & Bypasses `CARE_WORKER` Status Restriction
- **Module:** Care Plans & Risk Assessments
  - `backend/src/services/carePlanService.js:182-189`
  - `backend/src/services/riskAssessmentService.js:156-163`
- **Root Cause:** `where` spreads `status` (or `restrictedWhere.status`) and then `reviewDueOnly` spreads `status: { in: ['ACTIVE', 'UNDER_REVIEW'] }`, overwriting `where.status`.
- **Expected vs Actual:** Passing `status=ARCHIVED&reviewDueOnly=true` should return 0 items (since archived plans are not review-due); instead it ignores `status=ARCHIVED` and returns `ACTIVE`/`UNDER_REVIEW` items.
- **Recommended Fix:** Combine `status` and `reviewDueOnly` via `AND` or intersect the allowed status sets.

#### BE-05: Missing Rate Limiting on Authentication Endpoints
- **Module:** Auth / App (`backend/src/app.js:10-36`, `backend/src/routes/authRoutes.js:9-13`)
- **Root Cause:** No rate-limiting middleware is applied to `/api/auth/login`, `/api/auth/demo-login`, or `/api/auth/refresh`.
- **Recommended Fix:** Add `express-rate-limit` on `/api/auth` write endpoints.

---

### MEDIUM Severity

#### BE-06: `updateRiskAssessment` Skips `responsibleUserId` & `carePlanId` Validation; `createRiskAssessment` Skips `templateId` Validation
- **Module:** Risk Assessments (`backend/src/services/riskAssessmentService.js:271-296, 299-357`)
- **Root Cause:** `updateRiskAssessment` does not check that a new `responsibleUserId` is an active user or that a new `carePlanId` belongs to `existing.serviceUserId` (unlike `createRiskAssessment` at lines 226-269). `createRiskAssessment` also passes `data.templateId` directly to Prisma without checking existence in `riskAssessmentTemplate`, causing an unhandled `P2003` 500 error if non-existent.
- **Recommended Fix:** Validate `responsibleUserId`, `carePlanId`, and `templateId` explicitly before persistence.

#### BE-07: `errorHandler.js` Does Not Handle Prisma `P2003` (FK Violation) or `P2023`
- **Module:** Middleware (`backend/src/middleware/errorHandler.js:28-36`)
- **Root Cause:** Only `P2002` (409) and `P2025` (404) are handled; `P2003` foreign-key failures fall through to `500 INTERNAL_ERROR`.
- **Recommended Fix:** Map `P2003` to `400` (`FOREIGN_KEY_CONSTRAINT`) and `P2023` to `400`.

#### BE-08: `roleService.createRole` Fails on Duplicate `permissionKeys` & No Protection for `ADMIN` System Role
- **Module:** Roles (`backend/src/services/roleService.js:49-58, 91-158`)
- **Root Cause:** `createRole` compares `permissions.length !== data.permissionKeys.length` without deduplicating `data.permissionKeys` (unlike `updateRolePermissions` at line 105). Additionally, `updateRolePermissions` allows stripping `roles:manage`/`users:manage` from `ADMIN` (`isSystem: true`).
- **Recommended Fix:** Deduplicate `data.permissionKeys` in `createRole`; prevent removing core admin permissions from `ADMIN`.

#### BE-09: `optionalNullableDate` Transforms `""` to `undefined`, Blocking Date Clearing on `PATCH`
- **Module:** Staff, Recruitment, Training, Policies
  - `backend/src/validators/staffValidators.js:16-20`
  - `backend/src/validators/recruitmentValidators.js:17-21`
  - `backend/src/validators/trainingValidators.js:16-20`
  - `backend/src/validators/policyValidators.js:16-20`
- **Root Cause:** `optionalNullableDate` transforms `v === '' || v === undefined ? undefined : v`. Sending `""` on `PATCH` becomes `undefined`, so `data.field !== undefined` is `false` and the existing DB date is retained. In `trainingService.updateTrainingRecord`, transitioning `COMPLETED` -> `SCHEDULED` with `completedDate: ""` fails because `existing.completedDate` is kept.
- **Recommended Fix:** Transform `""` to `null` (only `undefined` should remain `undefined`).

#### BE-10: `auditService.updateAudit` `serviceUserId` Conflict Check Mishandles `NULL` and Clearing
- **Module:** Audits (`backend/src/services/auditService.js:150-167`)
- **Root Cause:** `if (nextServiceUserId !== null && nextServiceUserId !== existing.serviceUserId)` skips the check when clearing `serviceUserId` to `null`, and `NOT: { serviceUserId: nextServiceUserId }` fails to match rows where `serviceUserId IS NULL` in SQL.
- **Recommended Fix:** Check whenever `nextServiceUserId !== existing.serviceUserId` and explicitly handle `null` in the Prisma filter.

#### BE-11: `trainingService.validateTrainingStatusDates` Missing `expiryDate < completedDate` Check for `EXPIRED`
- **Module:** Training (`backend/src/services/trainingService.js:26-34`)
- **Root Cause:** `COMPLETED` enforces `expiryDate >= completedDate` (line 23), but `EXPIRED` only checks that both dates are non-null.
- **Recommended Fix:** Add `if (expiryDate < completedDate)` check for `EXPIRED`.

#### BE-12: `medicationService.listAdministrations` Filters on Original `outcome`, Ignoring Corrections
- **Module:** Medications (`backend/src/services/medicationService.js:253, 80-98`)
- **Root Cause:** `where.outcome` filters against `MedicationAdministration.outcome` rather than the latest `MedicationAdministrationCorrection.correctedValues.outcome`.
- **Recommended Fix:** Document or support filtering by effective outcome (e.g., via a `latestOutcome` column or subquery).

#### BE-13: `staffService.updateStaffProfile` Silently Overwrites Linked `User.email`
- **Module:** Staff (`backend/src/services/staffService.js:169-190`)
- **Root Cause:** Linking a `userId` to an existing `StaffProfile` without passing `email` overwrites `User.email` with `existing.email`.
- **Recommended Fix:** Only sync `User.email` when `data.email` is explicitly updated, or validate email match explicitly.

#### BE-14: Missing Empty-Body `.refine()` on `PATCH` Validators (Version-Bumping Side Effects)
- **Module:** Policies, Risk Assessments, Staff, Compliance, Audits, Action Plans, Users
  - `backend/src/validators/policyValidators.js:74-84` (empty editable fields still increment `currentVersion` and create a duplicate `PolicyVersion`)
  - `backend/src/validators/riskAssessmentValidators.js:88-107` (same — bumps `currentVersion`)
  - `backend/src/validators/staffValidators.js:72-89`, `complianceValidators.js:56-67`, `auditValidators.js:58-66`, `actionPlanValidators.js:50-57`, `userValidators.js:19-24`
- **Recommended Fix:** Add `.refine()` requiring at least one editable field on all `PATCH` schemas.

---

### LOW Severity

#### BE-15: Unpaginated List Endpoints & Inconsistent Response Envelopes
- **Modules:** `backend/src/services/userService.js:24-35`, `roleService.js:3-42`, `assignmentService.js:61-75`, `trainingService.js:41-58`
- **Root Cause:** These 4 list endpoints return raw arrays (`{ users }`, `{ roles }`, `{ permissions }`, `{ assignments }`, `{ courses }`) without `page`/`limit` pagination, unlike the other 12 modules (`{ items, pagination }`).

#### BE-16: Stale Phase Label in Health Endpoint
- **Module:** Health (`backend/src/services/healthService.js:20`)
- **Root Cause:** Returns hardcoded `phase: 'Phase 1 - Foundation'`.

---

## 3. Missing Implementations Summary

1. **`/api/reports`:** Not implemented (no routes, controllers, services, or models).
2. **`/api/notifications`:** Not implemented (no routes, controllers, services, or models).
3. **`/api/settings`:** Not implemented (no routes, controllers, services, or models).
4. **File Uploads:** Not implemented (no `multer` or storage/download endpoints for `StaffDocument` or `PolicyDocument`).
5. **`RiskAssessmentTemplate` API:** Model exists in `backend/prisma/schema.prisma:321`, and `templateId` is accepted in `createRiskAssessmentSchema`, but no endpoints exist to list or manage templates.
