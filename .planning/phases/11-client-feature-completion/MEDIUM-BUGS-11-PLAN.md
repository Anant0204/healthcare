---
phase: 11
plan: 11-medium-bugs
title: Implementation Plan for MEDIUM Bugs (AUDIT-004 through AUDIT-015)
status: planned
bugs_addressed: [AUDIT-004, AUDIT-005, AUDIT-006, AUDIT-007, AUDIT-008, AUDIT-009, AUDIT-010, AUDIT-011, AUDIT-012, AUDIT-013, AUDIT-014, AUDIT-015]
---

# Implementation Plan: MEDIUM Bugs (`AUDIT-004` – `AUDIT-015`)

## Wave 1 — Independent Backend, Frontend & Test-Fixture Fixes
*(No DB schema migration required; safe to execute first)*

1. **`AUDIT-004` — Fix Dashboard `canViewMeds` Permission Keys**
   - **File:** `backend/src/services/dashboardService.js:25-29`
   - **Change:** Replace `'medications:view'` / `'medications:administer'` with `'medication_records:view'` / `'medication_records:administer'` and remove the `actor?.role?.name === 'CARE_WORKER'` fallback.
   - **Verify:** `CARE_WORKER` receives `medicationAlerts: null` on `GET /api/dashboard/summary`; custom role with `medication_records:view` receives scoped alerts.

2. **`AUDIT-006` — Fix `updateAudit` `NULL` ActionPlan Conflict Check**
   - **File:** `backend/src/services/auditService.js:158`
   - **Change:** When `nextServiceUserId !== null`, query `OR: [{ serviceUserId: { not: nextServiceUserId } }, { serviceUserId: null }]` on `prisma.actionPlan.findFirst`.
   - **Verify:** Reassigning an org-wide audit (`null`) with org-wide linked action plans to a `serviceUserId` returns `400`/`409`.

3. **`AUDIT-008` — Enforce 32-Char Minimum JWT Secrets in Production**
   - **File:** `backend/src/config/env.js:11-12`
   - **Change:** Require `>= 32` chars for `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` when `NODE_ENV === 'production'`.
   - **Verify:** Unit check with 16-char vs 32-char secret in `NODE_ENV=production`.

4. **`AUDIT-009` — Document Partial Unique Indexes in `schema.prisma`**
   - **File:** `backend/prisma/schema.prisma:520-551,839-858` (and `ServiceUserAssignment`)
   - **Change:** Add clear schema comments documenting the raw SQL partial unique indexes in `20261211113751_phase3_3_assignments` and `20261212105000_phase9_unique_constraints` so `prisma db push` is never used over migrations.
   - **Verify:** `npx prisma validate` passes.

5. **`AUDIT-010` — Fix Local-Timezone `datetime-local` Defaults**
   - **Files:** `frontend/src/utils/dateTime.js` (new helper `toLocalDateTimeInput`), `frontend/src/modules/dailyCareNotes/DailyCareNoteFormPage.jsx:24,150`, `frontend/src/modules/medications/MedicationDetailPage.jsx:42,226`
   - **Change:** Format local `YYYY-MM-DDTHH:mm` using `getFullYear/getMonth/getDate/getHours/getMinutes` instead of `toISOString().slice(0, 16)`.
   - **Verify:** Default value matches local wall-clock time in non-UTC timezones.

6. **`AUDIT-011` — Fix `RiskAssessmentDetailPage` Control Action Owner Select**
   - **File:** `frontend/src/modules/riskAssessments/RiskAssessmentDetailPage.jsx:73,283-294`
   - **Change:** Add `<option value="" disabled>Select owner...</option>`, validate `actionOwnerId` against `ownerList` on init, and disable submit when `!actionOwnerId`.
   - **Verify:** `vite build` passes; no empty-owner submit possible.

7. **`AUDIT-013` — Clear Auth State on Non-`TOKEN_EXPIRED` 401**
   - **Files:** `frontend/src/services/apiClient.js:90-104`, `frontend/src/services/authService.js`
   - **Change:** Ensure `/auth/login` and `/auth/demo-login` pass `skipAuthRefresh: true`, and invoke `onUnauthorizedCallback()` on any `401` when `inMemoryAccessToken` was present and `!skipAuthRefresh`.
   - **Verify:** Authenticated `401 UNAUTHORIZED` clears `AuthContext.user` and redirects to `/login`.

8. **`AUDIT-015` — Align `rbacMenu.test.js` Fixture & Windows-Safe Test Script**
   - **Files:** `backend/tests/rbacMenu.test.js:40-53,89-121`, `backend/package.json:10`
   - **Change:** Add `'policies:acknowledge'` to `NURSE` and `CARE_WORKER` fixtures (matching `seed.js` and `frontend/tests/navigation.test.js`), and make `backend/package.json` `test` script Windows-safe.
   - **Verify:** `npm --prefix backend test` executes on Windows PowerShell/CMD and `rbacMenu.test.js` passes.

---

## Wave 2 — End-to-End Optimistic Locking, MAR Alerts & Dropdown Scalability
*(Includes 1 small Prisma migration for `effectiveOutcome`)*

9. **`AUDIT-005` — Wire `expectedUpdatedAt` Across 8 Frontend Pages (9 `PATCH` Calls)**
   - **Files:** `StaffFormPage.jsx:161`, `StaffDetailPage.jsx:104`, `ComplianceFormPage.jsx:166`, `ComplianceDetailPage.jsx:59,75`, `AuditFormPage.jsx:139`, `AuditDetailPage.jsx:94`, `ActionPlanFormPage.jsx:234`, `ActionPlanDetailPage.jsx:57`
   - **Change:** Store `updatedAt` from initial `GET` response and pass `expectedUpdatedAt` on every `PATCH` payload; surface `409 VERSION_CONFLICT` with a clear reload prompt.
   - **Verify:** Concurrent two-tab edit returns `409` on the second save.

10. **`AUDIT-007` — Persist `effectiveOutcome` on `MedicationAdministration`**
    - **Files:** `backend/prisma/schema.prisma`, new Prisma migration, `backend/src/services/medicationService.js`, `backend/src/services/dashboardService.js:146`
    - **Change:** Add `effectiveOutcome` column (defaulting to `outcome`, updated inside `appendAdministrationCorrection` transaction), and query `effectiveOutcome` in both `listAdministrations` and `dashboardService.js` `medicationAlertRows`.
    - **Verify:** Corrected `OMITTED -> ADMINISTERED` MAR dose no longer triggers a stale Dashboard alert.

11. **`AUDIT-012` — Remove `limit: 50` Truncation on Form Dropdowns & Recruitment KPI**
    - **Files:** Backend `/options` endpoints (or `?limit=200` / search support) + `ActionPlanFormPage.jsx`, `AuditFormPage.jsx`, `CarePlanFormPage.jsx`, `ComplianceFormPage.jsx`, `DailyCareNoteFormPage.jsx`, `MedicationFormPage.jsx`, `PolicyDetailPage.jsx`, `PolicyFormPage.jsx`, `RecruitmentListPage.jsx`, `VacancyFormPage.jsx`, `RiskAssessmentFormPage.jsx`, `TrainingPage.jsx`
    - **Change:** Provide lightweight `/options` endpoints (id + label) for selectors and return applicant totals directly on vacancy list items.
    - **Verify:** Form selectors and `RecruitmentListPage` KPI work accurately with >50 records.

---

## Wave 3 — Missing Client-Promised Modules (`AUDIT-014`)
*(Covered by Phase 11 Plan `11-01-PLAN.md`)*

12. **`AUDIT-014` — Implement `/reports`, `/notifications`, `/settings` & Admin UI Gaps**
    - **Backend:** `reportRoutes.js` (`/api/reports/overview`, `/api/reports/export` CSV), `notificationRoutes.js` (`/api/notifications`), `settingsRoutes.js` (or org/profile settings).
    - **Frontend:** `ReportsPage.jsx` (replacing `ModulePlaceholderPage.jsx`), `NotificationsPage.jsx` + `Header.jsx` bell, `SettingsPage.jsx`, plus `createRole` / User Edit UI in `/admin/roles` and `/admin/users`.
    - **Verify:** All sidebar/header routes render live data; `vite build` and RBAC checks pass.
