# Backend Change Audit — Reports Module Implementation

**Date:** 2026-12-14  
**Scope:** Exact distinction between pre-existing backend functionality, newly created Reports files, and modified backend files.  
**HEAD Commit Before Reports Work:** `ac233cd009041fe159fe21b50c7d868503110cb8` (`origin/main`, `2026-12-14 10:38:30 +0530`)

---

## 1. Newly Created Backend Files (5 Files)

All 5 files below were created strictly for the Reports module and did not exist before this task:

1. `backend/src/validators/reportValidators.js` — Zod validation schemas (`reportKeyParamSchema`, `reportQuerySchema`) for `reportKey`, `page`, `limit` (`max 100`), `search`, `dateFrom`/`dateTo` (`Date.parse` + `dateFrom <= dateTo`), `status`, `category`, `staffId`, `serviceUserId`, and `isPrn`.
2. `backend/src/services/reportService.js` — Report catalog (`REPORT_DEFINITIONS`: 25 reports across 5 categories), permission-filtered catalog (`getReportCatalog`), query/aggregation runner (`runReport`), MAR effective-outcome helper (`getEffectiveMar`), and CSV exporter (`exportReportCsv`) with RFC-4180 escaping and spreadsheet formula-injection protection.
3. `backend/src/controllers/reportController.js` — Express route handlers (`getReportsOverview`, `getReportByKey`, `makeCategoryReportHandler`, `downloadReportCsv`).
4. `backend/src/routes/reportRoutes.js` — Express router mounted at `/api/reports` with `authenticate`, `rejectDemoWrites`, `requirePermissions(...)`, and `validateRequest(...)`.
5. `backend/tests/reports.test.js` — Live PostgreSQL integration test suite (5 test cases) verifying RBAC, catalog filtering, `CARE_WORKER` assignment scoping, all 25 report keys, validation errors (`400`/`404`), MAR missed-administration filtering, `DEMO` read-only access, and CSV export escaping.

---

## 2. Modified Existing Backend Files (1 File)

Only **1** existing backend file was modified during the Reports task:

1. `backend/src/routes/index.js`

*(All other backend files—including `package.json`, `package-lock.json`, `app.js`, `prisma/schema.prisma`, `prisma/migrations/*`, `prisma/seed.js`, `middleware/*`, `utils/*`, and all existing module controllers/services/validators—were untouched by the Reports task.)*

---

## 3. Exact Changes Made in Each Backend File

- **`backend/src/routes/index.js` (Modified — +2 lines):**
  - Imported `reportRoutes` from `./reportRoutes.js` (`line 20`).
  - Mounted `router.use('/reports', reportRoutes)` (`line 42`).
- **`backend/src/validators/reportValidators.js` (New — 61 lines):**
  - Validates report query parameters and `:reportKey` route param.
- **`backend/src/services/reportService.js` (New — 836 lines):**
  - Implements read-only Prisma `findMany` / `count` / `groupBy` queries and CSV serialization for 25 reports.
- **`backend/src/controllers/reportController.js` (New — 38 lines):**
  - Delegates HTTP requests to `reportService.js` and streams CSV downloads with `Content-Type: text/csv; charset=utf-8` and `Content-Disposition: attachment`.
- **`backend/src/routes/reportRoutes.js` (New — 140 lines):**
  - Exposes `GET /`, `GET /staff`, `GET /training`, `GET /recruitment`, `GET /service-users`, `GET /care-plans`, `GET /risk-assessments`, `GET /care-notes`, `GET /medication`, `GET /policies`, `GET /compliance`, `GET /audits`, `GET /action-plans`, `GET /run/:reportKey`, and `GET /export/:reportKey`.
- **`backend/tests/reports.test.js` (New — 284 lines):**
  - Isolated test suite creating and cleaning up its own synthetic test rows.

---

## 4. Existing Prisma Models & Services Reused

### Reused Prisma Models (Zero Schema Changes / Zero New Tables)
- **Staff & HR:** `StaffProfile`, `StaffDocument`, `TrainingRecord`, `TrainingCourse`, `RecruitmentVacancy`, `RecruitmentApplicant`
- **Service Users:** `ServiceUser`
- **Care Management:** `CarePlan`, `CarePlanReview`, `RiskAssessment`, `DailyCareNote`, `ServiceUserAssignment`
- **Medication (MAR):** `MedicationAdministration`, `MedicationAdministrationCorrection`
- **Compliance & Governance:** `PolicyAcknowledgement`, `PolicyVersion`, `PolicyDocument`, `ComplianceRecord`, `AuditRecord`, `AuditFinding`, `ActionPlan`

### Reused Backend Utilities & Middleware
- `backend/src/config/prisma.js` (`getPrismaClient`, `disconnectPrisma`)
- `backend/src/middleware/auth.js` (`authenticate`, `rejectDemoWrites`, `requirePermissions`)
- `backend/src/middleware/validate.js` (`validateRequest`)
- `backend/src/utils/asyncHandler.js` (`asyncHandler`)
- `backend/src/utils/AppError.js` (`AppError`)
- `backend/src/utils/assignmentAccess.js` (`getAssignedServiceUserFilter`)

---

## 5. Was Any Existing Backend Functionality Modified?

**No.** Zero existing endpoints, controllers, services, validators, migrations, or seed files were modified during the Reports implementation. Only `backend/src/routes/index.js` received a 2-line mount for `/reports`.

---

## 6. Were Authentication, RBAC, Assignment Scoping, or Dashboard Logic Changed?

- **Authentication (`authService.js`, `authRoutes.js`, `middleware/auth.js`):** **Unchanged** by Reports.
- **RBAC (`seed.js`, `roleService.js`, `requirePermissions`):** **Unchanged** by Reports. Reports strictly consumes existing permission keys (`staff_records:view`, `training:view`, `recruitment:view`, `service_users:view`, `care_plans:view`, `risk_assessments:view`, `daily_care_notes:view`, `medication_records:view`, `policies:view`, `compliance:view`, `audits:view`, `action_plans:view`).
- **Assignment Scoping (`utils/assignmentAccess.js`):** **Unchanged** by Reports; `reportService.js` reuses `getAssignedServiceUserFilter(actor, prisma)` for `care-plan-status`, `care-plan-reviews`, and `daily-care-notes`.
- **Dashboard Logic (`dashboardService.js`, `dashboardController.js`):** **Unchanged** by Reports. Those files were modified *prior* to the Reports task in commit `ac233cd009041fe159fe21b50c7d868503110cb8`.

---

## 7. Were Any Packages Added or Versions Changed?

**No.** Neither `backend/package.json` nor `backend/package-lock.json` was modified by the Reports task (`git diff backend/package.json` and `git diff backend/package-lock.json` are both empty).

---

## 8. Origin of `express-rate-limit` (`BUG-001` vs Reports Task)

**`express-rate-limit` was added as part of the earlier `BUG-001` work in commit `ac233cd009041fe159fe21b50c7d868503110cb8`, NOT by the Reports task.**

Verified via `git log`:
- Commit `ac233cd009041fe159fe21b50c7d868503110cb8` (`Author: Anant`, `Date: Mon Dec 14 10:38:30 2026 +0530`) modified `backend/package.json`, `backend/package-lock.json`, and `backend/src/app.js` to add `"express-rate-limit": "^8.7.6"`.
- Because `backend/node_modules` on this machine did not yet have `express-rate-limit` installed after pulling `ac233cd`, `npm install` was executed in `backend/` to sync `node_modules` with the already-committed `package.json` / `package-lock.json`.

---

## 9. Exact Git Diff for Every Changed Backend File

```diff
diff --git a/backend/src/routes/index.js b/backend/src/routes/index.js
index 57b1e9f..d665532 100644
--- a/backend/src/routes/index.js
+++ b/backend/src/routes/index.js
@@ -17,6 +17,7 @@ import policyRoutes from './policyRoutes.js';
 import complianceRoutes from './complianceRoutes.js';
 import auditRoutes from './auditRoutes.js';
 import actionPlanRoutes from './actionPlanRoutes.js';
+import reportRoutes from './reportRoutes.js';
 
 const router = Router();
 
@@ -38,5 +39,6 @@ router.use('/policies', policyRoutes);
 router.use('/compliance', complianceRoutes);
 router.use('/audits', auditRoutes);
 router.use('/action-plans', actionPlanRoutes);
+router.use('/reports', reportRoutes);
 
 export default router;
```

---

## 10. Root Cause of the Two Failing `auth.test.js` Tests

Both failing tests in `backend/tests/auth.test.js` fail on `GET /api/dashboard/summary` returning HTTP `500` instead of `200`:
1. `enforces RBAC permissions on backend endpoints and protects user privacy` (`auth.test.js:341`, assertion at `line 354` for `CARE_WORKER` user)
2. `authenticates all 4 role-based demo accounts and enforces backend read-only mode` (`auth.test.js:462`, assertion at `line 490` for `DEMO` `CARE_WORKER` / non-`service_users:view` user)

### Verified Root Cause
1. In commit `ac233cd` (prior to Reports), `backend/src/services/dashboardService.js` was updated (`BUG-002` fix) to call:
   - `backend/src/services/dashboardService.js:30`: `const assignedIds = await getAssignedServiceUserFilter(actor, prisma);`
2. Inside `backend/src/utils/assignmentAccess.js:15`, when `actor` is `CARE_WORKER` (or lacks `service_users:view`), `getAssignedServiceUserFilter` executes:
   - `prisma.serviceUserAssignment.findMany({ where: { userId: actor.id, isActive: true }, select: { serviceUserId: true } })`
3. However, `backend/tests/auth.test.js` (`lines 55-120`) uses an **in-memory mocked `prisma` object** that defines only `user`, `role`, `permission`, `serviceUser`, and `refreshToken` — **`prisma.serviceUserAssignment` is `undefined`**.
4. Calling `prisma.serviceUserAssignment.findMany(...)` throws `TypeError: Cannot read properties of undefined (reading 'findMany')`, which `errorHandler` maps to `500 INTERNAL_ERROR` (and `auth.test.js:356-357` also still asserts the old pre-Phase-4 response `widgets.totalStaff.status === 'module_pending'`).

**Conclusion:** The `auth.test.js` failures are a **pre-existing mock-out-of-sync issue from `ac233cd` (`BUG-002` dashboard scoping)** and are completely unrelated to the Reports implementation.

