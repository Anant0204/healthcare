# Backend Audit Report (Post-Phase 9 & Phase 10)

**Audit Date:** 2026-12-14  
**Scope:** `c:\Users\ASUS\Desktop\healthcare\backend\src` (Read-Only Static Code Inspection)  
**Methodology:** Direct line-by-line inspection of routes, controllers, services, validators, middleware, config, and utilities after Phase 9 and Phase 10 remediations. No files outside `.planning/audit/` were modified, no database queries or migrations were executed, and no runtime claims are made beyond static code evidence.

---

## 1. Executive Summary

Phase 9 and Phase 10 remediated **all CRITICAL and HIGH backend bugs** (`BUG-001` through `BUG-009`) and **all targeted MEDIUM backend bugs** (`BUG-011` through `BUG-022`), with only one minor SQL `NULL` edge case remaining in `BUG-017` (`auditService.js:158`) and a secondary dashboard alert query caveat for `BUG-019` (`dashboardService.js:146`).

No new `CRITICAL` or `HIGH` regressions were introduced by Phase 9/10 in `backend/src`. Remaining backend items consist of:
- **1 minor edge case (`BUG-017`)** in `auditService.js:158` (`NOT: { serviceUserId }` missing `NULL` rows when reassigning an audit to a specific service user).
- **1 secondary MAR correction caveat (`BUG-019`)** in `dashboardService.js:146` (dashboard alerts query base `outcome` instead of effective corrected outcome) and in-memory filtering in `medicationService.js:259-283`.
- **4 remaining `LOW` issues** (`BUG-026`, `BUG-028`, `BUG-029`, `BUG-036`) plus optional `expectedUpdatedAt` fallback / non-versioned secondary models (`ServiceUser`, `RecruitmentVacancy`, `RecruitmentApplicant`, `TrainingRecord`, `StaffDocument`, `AuditFinding`).
- **5 missing backend capabilities** (`/api/reports`, `/api/notifications`, `/api/settings`, binary file upload/storage endpoints, and `RiskAssessmentTemplate` routes).

---

## 2. Verification of BUG-001 – BUG-022 Backend Fixes

| Bug ID | Severity (Orig.) | Area | Status | Evidence (`file:line`) | Notes |
| --- | --- | --- | --- | --- | --- |
| `BUG-001` | CRITICAL | Rate limiting & proxy trust | **FIXED** | `backend/src/app.js:13,15-28,53`; `backend/src/routes/authRoutes.js:10-42` | `trust proxy = 1`; `/api` limited to 300/15m; `/auth/login` & `/auth/demo-login` limited to 10/15m; `/auth/refresh` limited to 30/15m (skipped in `NODE_ENV=test`). |
| `BUG-002` | HIGH | Dashboard RBAC & PHI isolation | **FIXED** | `backend/src/services/dashboardService.js:8-35,64-157,170-300` | `getDashboardSummary(actor, prisma)` uses `getAssignedServiceUserFilter` for `activeClients`, `openRiskActions`, and `medicationAlerts`, and gates all widgets by actor permissions (returning `null` when unauthorized). |
| `BUG-003` | HIGH | Policy acknowledgement concurrency | **FIXED** | `backend/src/services/policyService.js:264-367` | `acknowledgePolicy` wrapped in `prisma.$transaction`, checks `supersededAt: null` via `tx.policyAcknowledgement.findFirst`, and maps `P2002`/`23505` via `rethrowIfConflict` to `409 ALREADY_ACKNOWLEDGED`. |
| `BUG-004` | HIGH | MAR administration concurrency | **FIXED** | `backend/src/services/medicationService.js:356-407` | `recordAdministration` wrapped in `prisma.$transaction`, checks `(medicationRecordId, scheduledFor)` when `scheduledFor` is set, and maps `P2002`/`23505` to `409 DUPLICATE_MAR_SLOT`. |
| `BUG-005` | HIGH | Daily care notes `where.OR` overwrite | **FIXED** | `backend/src/services/dailyCareNoteService.js:77-96` | `concernsOnly` and `search` push separate `OR` clauses into `andConditions` -> `AND: andConditions`. |
| `BUG-006` | HIGH | Care plan & risk `reviewDueOnly` overwrite | **FIXED** | `backend/src/services/carePlanService.js:181-206`; `backend/src/services/riskAssessmentService.js:152-178` | Both services combine `status`, `reviewDueOnly`, and `search` via `andConditions` -> `AND: andConditions`. |
| `BUG-007` | HIGH | Date query/body validation | **FIXED** | `backend/src/validators/dailyCareNoteValidators.js:14-23`; `backend/src/validators/medicationValidators.js:46-55,98-108` | `dateFrom`, `dateTo`, and `scheduledFor` validate `!Number.isNaN(Date.parse(v))` before `new Date(v)`. |
| `BUG-008` | HIGH | Seed idempotency | **FIXED** | `backend/prisma/seed.js:172-184` | Role permissions are only seeded when `existingPermCount === 0` or `SEED_RESET_ROLES === 'true'`. |
| `BUG-009` | HIGH | Admin & system role protection | **FIXED** | `backend/src/services/roleService.js:107-116`; `backend/src/services/userService.js:97-125,138-143` | `updateRolePermissions` blocks removing `roles:manage`/`users:manage` from `isSystem` roles (`ADMIN`); `updateUser` checks `activeAdminCount <= 1` inside `$transaction` before deactivating/demoting an active `ADMIN`, and revokes refresh tokens on deactivation/role change. |
| `BUG-011` | MEDIUM | Linked user email sync guard | **FIXED** | `backend/src/utils/staffLinking.js:77-99`; `backend/src/services/staffService.js:112,186`; `backend/src/services/recruitmentService.js:223` | `syncLinkedUserEmail` throws `409 USER_EMAIL_SYNC_REQUIRED` unless `confirmUserEmailSync === true`, and revokes active `refreshToken`s when `User.email` changes. |
| `BUG-012` | MEDIUM | Refresh token atomic rotation | **FIXED** | `backend/src/services/authService.js:257-293` | Atomic `tx.refreshToken.updateMany({ where: { id: existingRecord.id, revokedAt: null } })` inside `$transaction`; revokes token family on `rotated.count === 0`. |
| `BUG-013` | MEDIUM | Risk assessment FK & ownership checks | **FIXED** | `backend/src/services/riskAssessmentService.js:262-284,334-356` | `createRiskAssessment` validates `templateId` (`isActive`) and `carePlanId` (`serviceUserId` match); `updateRiskAssessment` validates `responsibleUserId` (`isActive`) and `carePlanId` (`serviceUserId` match). |
| `BUG-014` | MEDIUM | Prisma `P2003`/`P2023` error mapping | **FIXED** | `backend/src/middleware/errorHandler.js:32-39` | Maps `P2003` -> `400 FOREIGN_KEY_VIOLATION` and `P2023` -> `400 INVALID_ID_FORMAT`. |
| `BUG-015` | MEDIUM | Role permission key deduplication | **FIXED** | `backend/src/services/roleService.js:49,106` | `createRole` and `updateRolePermissions` deduplicate `data.permissionKeys` via `[...new Set(...)]`. |
| `BUG-016` | MEDIUM | Nullable date clearing (`""` -> `null`) | **FIXED** | `backend/src/validators/common.js:14-22` | `optionalNullableDate` transforms `""` and `null` to `null` while keeping omitted keys `undefined`. Applied in `staffValidators.js`, `recruitmentValidators.js`, `trainingValidators.js`, `policyValidators.js`. |
| `BUG-017` | MEDIUM | Audit `serviceUserId` consistency | **PARTIALLY FIXED** | `backend/src/services/auditService.js:150-169` | Clearing to `null` is now checked (`{ serviceUserId: { not: null } }` at lines 156-157), but reassigning to a non-null `serviceUserId` still uses `{ NOT: { serviceUserId: nextServiceUserId } }` (line 158), which misses `ActionPlan` rows where `serviceUserId IS NULL`. |
| `BUG-018` | MEDIUM | Training `expiryDate >= completedDate` | **FIXED** | `backend/src/services/trainingService.js:10-13` | `validateTrainingStatusDates` enforces `expiryDate >= completedDate` across all statuses (`400 INVALID_TRAINING_DATES`). |
| `BUG-019` | MEDIUM | MAR correction outcome filter | **FIXED (with caveat)** | `backend/src/services/medicationService.js:259-283` | `listAdministrations` fetches candidates matching `OR: [{ outcome }, { corrections: { some: {} } }]`, enriches, and filters on `effectiveValues?.outcome === outcome`. *Caveat:* loads all matching candidates into memory before slicing; `dashboardService.js:146` still queries base `outcome`. |
| `BUG-020` | MEDIUM | Optimistic locking & review tx | **FIXED** | `carePlanService.js:472-518`; `actionPlanService.js:245-264`; `auditService.js:177-197`; `complianceService.js:202-225`; `staffService.js:189-213` | `addCarePlanReview` uses `$transaction` + `FOR UPDATE`. `ActionPlan`, `AuditRecord`, `ComplianceRecord`, and `StaffProfile` implement `expectedUpdatedAt` CAS returning `409 VERSION_CONFLICT`. |
| `BUG-021` | MEDIUM | Empty PATCH body `.refine()` | **FIXED** | `backend/src/validators/common.js:42-46` | `hasAnyMutableField` applied across `policyValidators.js:66`, `riskAssessmentValidators.js:98`, `staffValidators.js:74,110`, `recruitmentValidators.js:50`, `trainingValidators.js:45,80`, `complianceValidators.js:56`, `auditValidators.js:55,72`, `actionPlanValidators.js:50`, `userValidators.js:27`. |
| `BUG-022` | MEDIUM | Dashboard expiring docs count | **FIXED** | `backend/src/services/dashboardService.js:56,113-123,247` | Returns true `prisma.staffDocument.count(...)` instead of `items.length`. |

---

## 3. Remaining, Partial, & Newly Observed Backend Issues

### 3.1 Remaining / Partial Issues
1. **`BUG-017` (MEDIUM — Partial Edge Case): `auditService.js` `NOT: { serviceUserId }` misses `NULL` rows**
   - **Location:** `backend/src/services/auditService.js:158`
   - **Detail:** When `nextServiceUserId !== null`, `{ NOT: { serviceUserId: nextServiceUserId } }` in SQL (`NOT ("serviceUserId" = $1)`) evaluates to `UNKNOWN` for `ActionPlan` rows with `serviceUserId IS NULL`. If an audit is reassigned to a service user while having org-wide (`serviceUserId: null`) action plans, this pre-check will not catch them.
2. **`BUG-019` (LOW/MEDIUM — Secondary Caveat): `dashboardService.js` MAR alert query ignores corrections**
   - **Location:** `backend/src/services/dashboardService.js:143-153`
   - **Detail:** `medicationAlertRows` filters on `outcome: { in: ['REFUSED', 'OMITTED'] }` directly on the base `MedicationAdministration` column. An administration originally recorded as `OMITTED` and later corrected to `ADMINISTERED` still appears in dashboard alerts, while an entry corrected from `ADMINISTERED` to `REFUSED` does not. Also, `medicationService.js:259-275` performs in-memory filtering/slicing when `outcome` filter is supplied.
3. **`BUG-026` (LOW): Unbounded `RefreshToken` table growth**
   - **Location:** `backend/src/services/authService.js:230-324`
   - **Detail:** Expired and old revoked `RefreshToken` rows are never purged.
4. **`BUG-028` (LOW): Unpaginated list endpoints**
   - **Location:**
     - `backend/src/services/userService.js:24-35` (`listUsers`)
     - `backend/src/services/roleService.js:3-42` (`listRoles`, `listPermissions`)
     - `backend/src/services/assignmentService.js:61-75` (`listAssignments`)
     - `backend/src/services/trainingService.js:45-61` (`listTrainingCourses`)
   - **Detail:** These `findMany` queries lack `page`/`limit` (`skip`/`take`) pagination.
5. **`BUG-029` (LOW): JWT secret min length & redundant `permissions` claim**
   - **Location:** `backend/src/config/env.js:11-12`, `backend/src/services/authService.js:40-46`, `backend/src/middleware/auth.js:74`
   - **Detail:** `envSchema` allows 16-character JWT secrets (`min(16)`) instead of `min(32)`. `buildAccessTokenForUser` embeds the full `permissions` array in the JWT payload even though `authenticate` reloads permissions from PostgreSQL on every request.
6. **`BUG-036` (LOW): Stale phase metadata in health endpoint**
   - **Location:** `backend/src/services/healthService.js:20`
   - **Detail:** `getSystemHealth()` still hardcodes `phase: 'Phase 1 - Foundation'`.
7. **Additional Observations (Informational / Low):**
   - `backend/src/services/dashboardService.js:25-29`: `canViewMeds` grants `medicationAlerts` if `perms.has('service_users:view') || actor?.role?.name === 'CARE_WORKER'` even if the role lacks `medications:view`/`medications:administer` (mitigated by `marScope`).
   - `backend/src/services/dashboardService.js:69-71`: `openActionPlans` count is unscoped by `assignedIds` when `action_plans:view` is held.
   - `ServiceUser`, `RecruitmentVacancy`, `RecruitmentApplicant`, `TrainingRecord`, `StaffDocument`, and `AuditFinding` updates do not yet use `expectedUpdatedAt` CAS; and for `ActionPlan`/`AuditRecord`/`ComplianceRecord`/`StaffProfile`, `expectedUpdatedAt` is optional (falling back to `existing.updatedAt` when omitted).

---

## 4. Missing Implementations

Verified against `backend/src/routes/index.js:23-40` and `backend/src/routes/riskAssessmentRoutes.js:1-91`:

1. **`/api/reports` (Missing Module):** No reporting or export endpoints (PDF/CSV for CQC inspection packs, MAR logs, compliance matrices, or audit summaries).
2. **`/api/notifications` (Missing Module):** No notification or reminder endpoints for overdue care plan reviews, expiring staff documents, training renewals, or MAR escalations.
3. **`/api/settings` (Missing Module):** No organization/system settings API (e.g., review reminder lead days, password/session policy configuration).
4. **File Uploads / Binary Attachments (Missing Capability):** No `multipart/form-data` upload middleware or object-storage/file-serving endpoints (`StaffDocument` and `PolicyDocument` store metadata and optional `externalDocumentUrl` only).
5. **`RiskAssessmentTemplate` Routes (Missing Routes):** `riskAssessmentService.js:262-270` validates `templateId` against `prisma.riskAssessmentTemplate`, but `riskAssessmentRoutes.js` exposes no `GET/POST/PATCH` endpoints to list or manage templates.

---

## 5. Module-by-Module CRUD & Cross-Module Classification

| Module (`routes/index.js`) | Primary Entities | CRUD & Lifecycle Support | Cross-Module Integration | Status |
| --- | --- | --- | --- | --- |
| `health` (`/api/health`) | System status | `GET` health check (`SELECT 1`) | Prisma DB connectivity | **Operational** (stale `phase` string) |
| `auth` (`/api/auth`) | `User`, `RefreshToken` | `POST` login, demo-login, refresh (atomic rotation), logout; `GET` me | Loads `Role` & `Permission`s; enforces `DEMO_READ_ONLY` | **Operational** (rate-limited; no token purge) |
| `users` (`/api/users`) | `User` | `GET` list (unpaginated), `POST` create, `PATCH` update (last-admin guard, token revocation) | Links to `Role`, `StaffProfile` | **Operational** |
| `roles` (`/api/roles`) | `Role`, `Permission`, `RolePermission` | `GET` roles & permissions (unpaginated), `POST` create, `PATCH` permissions (system-role guard) | Drives `requirePermissions` across all modules | **Operational** |
| `dashboard` (`/api/dashboard`) | Aggregations | `GET /summary` (permission- & assignment-scoped) | Aggregates all 12 domain modules | **Operational** (MAR alert base-outcome caveat) |
| `service-users` (`/api/service-users`) | `ServiceUser` | `GET` list (paginated), `GET /:id`, `POST`, `PATCH`, `PATCH /:id/status` | Scoped by `ServiceUserAssignment`; parent of care/MAR/notes/risk | **Operational** |
| `assignments` (`/api/assignments`) | `ServiceUserAssignment` | `GET` list (unpaginated), `GET /workers`, `POST` assign, `PATCH /:id/deactivate` | Enforces `CARE_WORKER` PHI isolation across modules | **Operational** |
| `care-plans` (`/api/care-plans`) | `CarePlan`, `CarePlanVersion`, `CarePlanReview` | `GET` list/detail, `POST`, `PATCH` (versioned + `expectedVersion`), `POST /:id/reviews` (`FOR UPDATE`), `PATCH /:id/status` | Linked to `ServiceUser`, `RiskAssessment`, `DailyCareNote` | **Operational** |
| `risk-assessments` (`/api/risk-assessments`) | `RiskAssessment`, `RiskAssessmentVersion`, `RiskControlAction` | `GET` list/detail/owners, `POST`, `PATCH` (`expectedVersion`), `POST/PATCH` control actions, `PATCH /:id/status` | Linked to `ServiceUser`, `CarePlan`, `RiskAssessmentTemplate` (no template routes) | **Operational** |
| `daily-care-notes` (`/api/daily-care-notes`) | `DailyCareNote`, `DailyCareNoteAmendment` | `GET` list/detail, `POST` (immutable), `POST /:id/amendments` | Linked to `ServiceUser`, `CarePlan` | **Operational** |
| `medications` (`/api/medications`) | `MedicationRecord`, `MedicationAdministration`, `MedicationAdministrationCorrection` | `GET` meds/MAR, `POST` med, `PATCH /:id/status`, `POST /:id/administrations` (`$transaction`), `POST /administrations/:adminId/corrections` | Linked to `ServiceUser`; dashboard MAR alerts | **Operational** |
| `staff` (`/api/staff`) | `StaffProfile`, `StaffDocument` | `GET` list/detail/users, `POST`, `PATCH` (`expectedUpdatedAt` CAS), `POST/PATCH` documents | Links `User` (`syncLinkedUserEmail`, policy ack migration) | **Operational** |
| `recruitment` (`/api/recruitment`) | `RecruitmentVacancy`, `RecruitmentApplicant` | `GET` list/detail, `POST`, `PATCH`, `POST /:id/applicants`, `PATCH` stage, `POST` hire (`$transaction`) | Hiring creates `StaffProfile` & links `User` | **Operational** |
| `training` (`/api/training`) | `TrainingCourse`, `TrainingRecord` | `GET` courses (unpaginated) & records (paginated), `POST/PATCH` courses & records | Linked to `StaffProfile`; dashboard upcoming/expired | **Operational** |
| `policies` (`/api/policies`) | `PolicyDocument`, `PolicyVersion`, `PolicyAcknowledgement` | `GET` list/detail, `POST`, `PATCH` (`expectedVersion`), `PATCH /:id/status`, `POST /:id/acknowledgements` (`$transaction`) | Links `StaffProfile` & `User` | **Operational** |
| `compliance` (`/api/compliance`) | `ComplianceRecord` | `GET` list/detail, `POST`, `PATCH` (`expectedUpdatedAt` CAS) | Scope-validated (`ORGANIZATION`/`STAFF`/`SERVICE_USER`); linked to `ActionPlan` | **Operational** |
| `audits` (`/api/audits`) | `AuditRecord`, `AuditFinding` | `GET` list/detail, `POST`, `PATCH` (`expectedUpdatedAt` CAS), `POST/PATCH` findings | Linked to `ServiceUser` & `ActionPlan` | **Operational** (`BUG-017` `NULL` edge case) |
| `action-plans` (`/api/action-plans`) | `ActionPlan` | `GET` list/detail, `POST`, `PATCH` (`expectedUpdatedAt` CAS) | Cross-linked to `ComplianceRecord`, `AuditFinding`, `ServiceUser` | **Operational** |
