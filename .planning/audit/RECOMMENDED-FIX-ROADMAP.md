# Recommended Fix Roadmap & GSD Phases (Post-Phase 10)

**Audit Date:** 2026-12-14  
**Status:** Phases 9 and 10 complete in code; live DB verification, client feature completion (Phase 11), and automated QA (Phase 12) remaining.

---

## Prioritized Fixing Roadmap

### Immediate Operational Check (Before Next Deployment)
1. **Verify & Apply Phase 9 DB Migration (`AUDIT-001`):**
   - Start PostgreSQL on `127.0.0.1:5432`, run `npx prisma migrate status` and `npx prisma migrate deploy` in `backend/` to ensure `20261212105000_phase9_unique_constraints` is applied.

### Priority 1 — Remaining Security, Concurrency & Bug Fixes (MEDIUM)
1. **Fix `dashboardService.js` `canViewMeds` Permission Keys (`AUDIT-004`):** Replace `medications:view`/`medications:administer` with `medication_records:view`/`medication_records:administer` and remove the `CARE_WORKER` role-name fallback.
2. **Wire `expectedUpdatedAt` on Frontend `PATCH` Calls (`AUDIT-005`):** Pass `expectedUpdatedAt` from loaded records in `StaffFormPage`, `StaffDetailPage`, `ComplianceFormPage`, `ComplianceDetailPage`, `AuditFormPage`, `AuditDetailPage`, `ActionPlanFormPage`, and `ActionPlanDetailPage` so Phase 10 optimistic locking is active end-to-end.
3. **Fix `auditService.js` `NULL` Conflict Check & `effectiveOutcome` (`AUDIT-006`, `AUDIT-007`):** Fix `NOT: { serviceUserId }` in `auditService.js:158` to also check `serviceUserId: null`, and materialize `effectiveOutcome` on `MedicationAdministration` for accurate dashboard alerts.
4. **Harden JWT Min Secret & Non-`TOKEN_EXPIRED` 401 Logout (`AUDIT-008`, `AUDIT-013`):** Raise `env.js` production min secret length to 32 chars and invoke `onUnauthorizedCallback()` on authenticated `401` responses in `apiClient.js`.
5. **Fix Frontend Date Defaults & Risk Owner Selector (`AUDIT-010`, `AUDIT-011`):** Use local-timezone `datetime-local` formatting and add a placeholder/safe default for `act-owner` in `RiskAssessmentDetailPage.jsx`.

### Priority 2 — Client Feature Completion (GSD Phase 11)
1. **Reports & Analytics (`/reports`, `AUDIT-014`):** Build `/api/reports/overview` and `/api/reports/export` (CSV) + `ReportsPage.jsx` replacing `ModulePlaceholderPage.jsx`.
2. **Notifications & Reminders (`/notifications`, `AUDIT-014`):** Build `/api/notifications` (expiring training/docs, overdue reviews/action plans, MAR escalations) + bell indicator in `Header.jsx` and `NotificationsPage.jsx`.
3. **Settings & Complete Admin UI (`/settings`, `/admin/roles`, `/admin/users`, `AUDIT-014`, `AUDIT-024`):** Build `/settings` page, wire `createRole` in `RolesPage.jsx`, and add user edit modal in `UsersPage.jsx`.
4. **File Upload Storage & `RiskAssessmentTemplate` Routes (if required by client):** Add `multipart/form-data` upload/download pipeline for `StaffDocument`/`PolicyDocument` and template management endpoints.

### Priority 3 — Automated QA, DB Polish & Low-Priority Fixes (GSD Phase 12)
1. **Automated Testing & CI (`AUDIT-002`, `AUDIT-003`, `AUDIT-015`):**
   - Align `backend/tests/rbacMenu.test.js` with `seed.js` (`policies:acknowledge`).
   - Add Windows-safe test script (`cross-env`), ESLint/Prettier, and backend tests for rate limiting (`429`), dashboard RBAC, `expectedUpdatedAt` (`409`), `/api/users`, and `/api/roles`.
   - Install Vitest + React Testing Library + Playwright E2E for frontend & end-to-end verification.
2. **Database & UI Polish (`AUDIT-009`, `AUDIT-012`, `AUDIT-016` – `AUDIT-023`):**
   - Add `RefreshToken` purge job, `ComplianceRecord.dueDate` & `AuditRecord.serviceUserId` / `ActionPlan.serviceUserId` indexes, `createCarePlan` `rethrowIfConflict`, `/options` endpoints for >50 dropdowns, `Sidebar.jsx` prefix active state, `RolesPage` demo checkboxes disable, and list `meta` KPI counts.

---

## Recommended GSD Implementation Phases

| GSD Phase | Status | Scope |
| --- | --- | --- |
| **Phase 9** | **Complete (Code)** | Rate limiting, DB partial unique indexes (pending live DB `migrate deploy`), Dashboard RBAC, Admin lockout, Query/Date fixes, `Button asChild` |
| **Phase 10** | **Complete (Code)** | `ErrorHandler` `P2003`/`P2023`, Nullable dates, `PATCH` refines, Version CAS, MAR filter, Frontend lazy-loading (`245.84 kB` main chunk) |
| **Phase 11** | **Planned (Next)** | `/reports` (API + CSV), `/notifications`, `/settings`, `createRole` & User Edit UI + quick `AUDIT-004`/`AUDIT-005`/`AUDIT-006` fixes |
| **Phase 12** | **Planned** | Vitest + RTL, Playwright E2E, `rbacMenu.test.js` alignment, ESLint/CI, DB indexes, `RefreshToken` purge, and `LOW` polish |
