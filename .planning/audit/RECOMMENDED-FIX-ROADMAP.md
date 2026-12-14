# Recommended Fix Roadmap & GSD Phases (Current State)

**Audit Date:** 2026-12-14  
**Status:** Phases 9, 10, and 9 of 12 `MEDIUM` fixes complete in code; live DB verification (`AUDIT-001`), 3 remaining `MEDIUM` items (`AUDIT-007`, `012`, `014`), and automated QA (Phase 12) remain.

---

## Prioritized Fixing Roadmap

### Immediate Operational Check (Before Next Deployment)
1. **Verify & Apply Phase 9 DB Migration (`AUDIT-001`):**
   - Ensure PostgreSQL is running on `127.0.0.1:5432` and run `npx prisma migrate status` + `npx prisma migrate deploy` in `backend/`.

### Priority 1 — Remaining Medium Scope (Wave 2 & Phase 11)
1. **Persist `effectiveOutcome` on `MedicationAdministration` (`AUDIT-007`):** Small Prisma migration + update `appendAdministrationCorrection`, `listAdministrations`, and `dashboardService.js` MAR alerts.
2. **Remove `limit: 50` Dropdown Caps (`AUDIT-012`):** Add lightweight `/options` endpoints (or search params) for selector dropdowns and return applicant counts on vacancy list items.
3. **Implement Client-Promised Modules (`AUDIT-014`, Phase 11 `11-01-PLAN.md`):**
   - `/reports` (`GET /api/reports/overview`, `GET /api/reports/export` CSV, `ReportsPage.jsx`).
   - `/notifications` (`GET /api/notifications`, `Header.jsx` bell, `NotificationsPage.jsx`).
   - `/settings` (`SettingsPage.jsx`), plus `createRole` & User Edit UI (`AUDIT-024`).

### Priority 2 — Automated QA, CI & Low-Priority Polish (GSD Phase 12)
1. **Automated Testing & CI (`AUDIT-002`, `AUDIT-003`, `AUDIT-015`):**
   - Add Vitest + React Testing Library for frontend auth/API/UI primitives (`AuthContext`, `apiClient`, `ErrorBoundary`, `PasswordInput`, `Button asChild`).
   - Add Playwright E2E smoke suite.
   - Add backend integration tests for rate limiting (`429`), dashboard RBAC, `expectedUpdatedAt` (`409`), `/api/users`, and `/api/roles`.
   - Add ESLint/Prettier + GitHub Actions CI.
2. **Database & UI Polish (`AUDIT-016` – `AUDIT-023`):**
   - `RefreshToken` purge job, `ComplianceRecord.dueDate` & `AuditRecord.serviceUserId` / `ActionPlan.serviceUserId` indexes, `createCarePlan` `rethrowIfConflict`, optional pagination on admin/training lists, remove redundant `permissions` from JWT, `RolesPage` demo checkbox disable, `Sidebar` prefix active state, and list `meta` KPI counts.
