# Frontend–Backend API Connectivity Audit Report (Post-Phase 9 & Phase 10)

**Audit Scope:** `frontend/src/services/*.js` & module callers vs `backend/src/routes/*.js`, `backend/src/validators/*.js`, and `backend/src/services/*.js`  
**Date:** 2026-12-14  
**Verification Method:** Strict read-only static code inspection.

---

## 1. Phase 10 Concurrency (`expectedUpdatedAt`) Connectivity Check

Phase 10 introduced optional optimistic concurrency locking (`optionalExpectedUpdatedAt`) in four backend modules:

| Backend Validator & Service | Frontend Service | Frontend Callers | Sends `expectedUpdatedAt`? |
| --- | --- | --- | --- |
| `staffValidators.js:56` / `staffService.js:189-191` | `staffService.js:36` (`updateStaffProfile`) | `StaffFormPage.jsx:161`, `StaffDetailPage.jsx:104` | **No (omitted)** |
| `complianceValidators.js:44` / `complianceService.js:202-204` | `complianceService.js:35` (`updateComplianceRecord`) | `ComplianceFormPage.jsx:166`, `ComplianceDetailPage.jsx:59,75` | **No (omitted)** |
| `auditValidators.js:46` / `auditService.js:177-179` | `auditService.js:33` (`updateAudit`) | `AuditFormPage.jsx:139`, `AuditDetailPage.jsx:94` | **No (omitted)** |
| `actionPlanValidators.js:42` / `actionPlanService.js:245-247` | `actionPlanService.js:37` (`updateActionPlan`) | `ActionPlanFormPage.jsx:234`, `ActionPlanDetailPage.jsx:57` | **No (omitted)** |

### API-01 (Medium): Frontend omits `expectedUpdatedAt` on all 9 Phase 10 `PATCH` call sites
- **Root Cause:** None of the edit forms or detail pages capture `existing.updatedAt` or include `expectedUpdatedAt` in `PATCH` payloads.
- **Expected vs Actual:** Because `optionalExpectedUpdatedAt` defaults to `existing.updatedAt` on the backend when omitted, requests do **not** error—however, optimistic concurrency protection against stale-tab overwrites (`409 Conflict`) is completely bypassed in the UI.
- **Recommended Fix:** Store `updatedAt` when loading the record in `StaffFormPage`, `StaffDetailPage`, `ComplianceFormPage`, `ComplianceDetailPage`, `AuditFormPage`, `AuditDetailPage`, `ActionPlanFormPage`, and `ActionPlanDetailPage`, and pass `expectedUpdatedAt: updatedAt` in `PATCH` payloads.

---

## 2. Service-to-Route Mapping & Dead Code

All active `frontend/src/services/*.js` functions match their corresponding `backend/src/routes/*.js` paths, HTTP methods, and Zod validator schemas, with the following exceptions/observations:

### API-02 (Low): Unused frontend service exports & unconsumed backend endpoint
- **Unused Frontend Service Exports:**
  - `frontend/src/services/adminService.js:28` (`createRole` -> `POST /api/roles`) — never imported outside `services/`.
  - `frontend/src/services/authService.js:29` (`fetchCurrentUser` -> `GET /api/auth/me`) — never imported outside `services/`.
  - `frontend/src/services/healthService.js:3` (`fetchHealthStatus` -> `GET /api/health`) — never imported outside `services/`.
- **Unconsumed Backend Endpoint:**
  - `backend/src/routes/medicationRoutes.js:28-33` (`GET /api/medications/administrations`) — no corresponding function in `frontend/src/services/medicationService.js`.
- **Recommended Fix:** Remove unused exports or wire them to UI features (e.g., role creation modal on `RolesPage`, global MAR administration log on `MedicationsListPage`).

### API-03 (Low): `dashboardService.js` checks `medications:*` instead of `medication_records:*`
- **Files:**
  - `backend/src/services/dashboardService.js:25-29` (`perms.has('medications:view') || perms.has('medications:administer')`)
  - `backend/src/routes/medicationRoutes.js:30,75` (`medication_records:view`, `medication_records:administer`)
  - `frontend/src/routes/AppRoutes.jsx:533` (`medication_records:view`)
- **Root Cause:** Permission key prefix mismatch (`medications:*` vs `medication_records:*`) in `dashboardService.js`. Currently masked for most clinical users by the `service_users:view` or `CARE_WORKER` fallback on lines 28-29, but a role with `medication_records:view` and without `service_users:view` would receive `medicationAlerts: null`.
- **Recommended Fix:** Update `dashboardService.js:26-27` to check `medication_records:view` and `medication_records:administer`.

### API-04 (Medium): `apiClient.js` leaves stale session active on non-`TOKEN_EXPIRED` `401` responses
- **File:** `frontend/src/services/apiClient.js:90-104`
- **Root Cause:** `onUnauthorizedCallback()` is only triggered inside the `data?.error?.code === 'TOKEN_EXPIRED'` refresh catch block. Any `401` with `UNAUTHORIZED` or `INVALID_TOKEN` throws an error without clearing `AuthContext.user`.
- **Recommended Fix:** Call `onUnauthorizedCallback()` whenever a `401` response is received on an authenticated request (outside `/auth/login` and `/auth/demo-login`) and refresh does not succeed.
