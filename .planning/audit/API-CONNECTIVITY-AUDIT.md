# Frontend–Backend API Connectivity Audit Report (Post-Wave 1 Verification)

**Audit Scope:** `frontend/src/services/*.js` & module callers vs `backend/src/routes/*.js`, `backend/src/validators/*.js`, and `backend/src/services/*.js`  
**Date:** 2026-12-14  
**Verification Method:** Strict read-only static code inspection.

---

## 1. Phase 10 Concurrency (`expectedUpdatedAt`) Connectivity Check — AUDIT-005 RESOLVED

Phase 10 introduced optional optimistic concurrency locking (`optionalExpectedUpdatedAt`) in four backend modules. All 8 frontend pages (9 `PATCH` call sites) now capture `updatedAt` and forward `expectedUpdatedAt`:

| Backend Validator & Service | Frontend Service | Frontend Callers (`file:line`) | Sends `expectedUpdatedAt`? |
| --- | --- | --- | --- |
| `staffValidators.js:56` / `staffService.js:189-191` | `staffService.js:36` (`updateStaffProfile`) | `frontend/src/modules/staff/StaffFormPage.jsx:49,70,165`; `frontend/src/modules/staff/StaffDetailPage.jsx:107` | **Yes** |
| `complianceValidators.js:44` / `complianceService.js:202-204` | `complianceService.js:35` (`updateComplianceRecord`) | `frontend/src/modules/compliance/ComplianceFormPage.jsx:46,86,171`; `frontend/src/modules/compliance/ComplianceDetailPage.jsx:61,80` | **Yes** |
| `auditValidators.js:46` / `auditService.js:177-179` | `auditService.js:33` (`updateAudit`) | `frontend/src/modules/audits/AuditFormPage.jsx:37,76,143`; `frontend/src/modules/audits/AuditDetailPage.jsx:96` | **Yes** |
| `actionPlanValidators.js:42` / `actionPlanService.js:245-247` | `actionPlanService.js:37` (`updateActionPlan`) | `frontend/src/modules/actionPlans/ActionPlanFormPage.jsx:63,114,243`; `frontend/src/modules/actionPlans/ActionPlanDetailPage.jsx:59` | **Yes** |

---

## 2. Verification of Previously Reported API Findings

| Audit ID | Area | Status | Evidence (`file:line`) |
| --- | --- | --- | --- |
| **AUDIT-005** (`API-01`) | `expectedUpdatedAt` wired on all 9 `PATCH` call sites | **RESOLVED** | See table in §1 above (`StaffFormPage.jsx:165`, `StaffDetailPage.jsx:107`, `ComplianceFormPage.jsx:171`, `ComplianceDetailPage.jsx:61,80`, `AuditFormPage.jsx:143`, `AuditDetailPage.jsx:96`, `ActionPlanFormPage.jsx:243`, `ActionPlanDetailPage.jsx:59`). |
| **API-03** | `dashboardService.js` `medication_records:*` permission keys | **RESOLVED** | `backend/src/services/dashboardService.js:25-28` checks `perms.has('medication_records:view') || perms.has('medication_records:administer') || perms.has('service_users:view')`. |
| **AUDIT-013** (`API-04`) | `apiClient.js` clears session on non-`TOKEN_EXPIRED` `401` | **RESOLVED** | `frontend/src/services/apiClient.js:78,91-111` clears `setAccessToken(null)` and calls `onUnauthorizedCallback()` when `hadAccessToken` is true on non-`TOKEN_EXPIRED` `401` responses. |

---

## 3. Currently Active Service-to-Route Findings

All active `frontend/src/services/*.js` functions match their corresponding `backend/src/routes/*.js` paths, HTTP methods, and Zod validator schemas, with the following active observation:

### API-02 (Low): Unused frontend service exports & unconsumed backend endpoint
- **Unused Frontend Service Exports:**
  - `frontend/src/services/adminService.js:28` (`createRole` -> `POST /api/roles`) — never imported outside `services/`.
  - `frontend/src/services/authService.js:29` (`fetchCurrentUser` -> `GET /api/auth/me`) — never imported outside `services/`.
  - `frontend/src/services/healthService.js:3` (`fetchHealthStatus` -> `GET /api/health`) — never imported outside `services/`.
- **Unconsumed Backend Endpoint:**
  - `backend/src/routes/medicationRoutes.js:28-33` (`GET /api/medications/administrations`) — no corresponding function in `frontend/src/services/medicationService.js`.
- **Recommended Fix:** Remove unused exports or wire them to UI features (e.g., role creation modal on `RolesPage`, global MAR administration log on `MedicationsListPage`).
