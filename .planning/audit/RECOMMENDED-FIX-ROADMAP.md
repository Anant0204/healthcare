# Recommended Fix Roadmap & GSD Phases

**Audit Date:** 2026-12-12  
**Goal:** Bring Beaumont Ridge Complex Care Management System from current brownfield state to production-ready, client-complete delivery.

---

## Prioritized Fixing Roadmap

### Priority 0 — Immediate Security & Concurrency Hardening (CRITICAL + HIGH)
1. **Add Rate Limiting & Proxy Trust (`BUG-001`):** Install `express-rate-limit`, configure `trust proxy`, and protect `/api/auth/login`, `/api/auth/demo-login`, `/api/auth/refresh`, and `/api/*`.
2. **Scope Dashboard Data by Role & Assignments (`BUG-002`):** Update `backend/src/services/dashboardService.js` and `dashboardRoutes.js` so `CARE_WORKER` only sees assigned service user alerts and never receives unassigned PHI or HR/staff PII.
3. **Enforce DB Uniqueness for Policy Acknowledgements & MAR Administrations (`BUG-003`, `BUG-004`):** Add partial unique indexes in a new Prisma migration + transactional `P2002` handling in `policyService.js` and `medicationService.js`.
4. **Protect Admin Lockout & Seed Idempotency (`BUG-008`, `BUG-009`):** Prevent stripping `roles:manage`/`users:manage` from `ADMIN`, block deactivating/demoting the last active `ADMIN`, and guard `seed.js` role-permission reset behind an explicit flag.
5. **Fix Query Overwrite & Date Validation Bugs (`BUG-005`, `BUG-006`, `BUG-007`):** Fix `concernsOnly` + `search` in `dailyCareNoteService.js`, `reviewDueOnly` + `status` in `carePlanService.js` & `riskAssessmentService.js`, and validate `dateFrom`/`dateTo`/`scheduledFor` in Zod.
6. **Fix `<Button asChild>` React Primitive (`BUG-010`):** Implement `asChild` in `frontend/src/components/ui/button.jsx` to eliminate nested `<button><a>` HTML and React console errors across 50 call sites.

### Priority 1 — Data Integrity, Concurrency & Validation Fixes (MEDIUM)
1. **Token Rotation Race & Email Sync Guards (`BUG-011`, `BUG-012`):** Atomic conditional `updateMany` in `refreshUserSession`; require explicit confirmation and revoke tokens when `User.email` changes via `StaffProfile`.
2. **Prisma Error Mapping & FK Validation (`BUG-013`, `BUG-014`, `BUG-015`, `BUG-017`, `BUG-018`):** Map `P2003`/`P2023` in `errorHandler.js`; validate `templateId`/`carePlanId`/`responsibleUserId` in `riskAssessmentService.js`; deduplicate `permissionKeys` in `createRole`; fix `updateAudit` null check; enforce `expiryDate >= completedDate` in `trainingService.js`.
3. **Nullable Date Clearing & Empty-PATCH Guards (`BUG-016`, `BUG-021`):** Fix `optionalNullableDate` `"" -> null` and add `.refine()` on `PATCH` schemas.
4. **Optimistic Locking & MAR Correction Filter (`BUG-019`, `BUG-020`):** Move `addCarePlanReview` read inside `$transaction` (`FOR UPDATE`), add version checks on governance/HR updates, and align `listAdministrations` `outcome` filter with corrections.
5. **Frontend UX & Bundle Splitting (`BUG-022`, `BUG-023`, `BUG-024`):** Fix HR expiring-docs KPI count, MAR correction `outcomeReason` required state, and add `React.lazy()` + `manualChunks` in `AppRoutes.jsx` / `vite.config.js`.

### Priority 2 — Missing Client-Promised Features (Feature Completion)
1. **Reports & Analytics Module (`/reports`):** Implement `/api/reports` summary/export endpoints (CSV/printable views across Compliance, Training, Audits, Care Plans, MAR) and replace `ModulePlaceholderPage.jsx`.
2. **Notifications & Reminders Module:** Implement notification model/endpoints (expiring training, expiring staff documents, overdue care plan/risk reviews, overdue action plans) and UI bell/page.
3. **Settings Module (`/settings`) & Admin UI Completion:** Add organization/account settings page and wire `createRole` / user edit UI in `/admin/roles` and `/admin/users`.
4. **Document File Upload Storage (if required by client):** Add `multipart/form-data` upload with MIME/size validation and local/S3 storage for `StaffDocument` and `PolicyDocument`.

### Priority 3 — Automated QA, Linting & Low-Priority Polish (LOW)
1. **Testing & CI (`BUG-025`):** Align `rbacMenu.test.js` fixture with `seed.js`, add Vitest + React Testing Library for frontend auth/forms/API client, add Playwright E2E suite for critical workflows, and add ESLint + Prettier.
2. **Database & UI Polish (`BUG-026` – `BUG-036`):** Refresh token cleanup job, missing indexes (`ComplianceRecord.dueDate`, `AuditRecord.serviceUserId`), pagination on admin/training list endpoints, local-timezone `datetime-local` defaults, sidebar prefix active state, and `apiClient` `401` logout handling.

---

## Recommended GSD Implementation Phases

| GSD Phase | Title | Scope |
| --- | --- | --- |
| **Phase 9** | Security, RBAC & Concurrency Hardening | `BUG-001` – `BUG-010`, `BUG-011`, `BUG-012` (Rate limiting, Dashboard RBAC scoping, DB unique constraints, Admin lockout protection, Query/Date fixes, `Button asChild`) |
| **Phase 10** | Validation, Optimistic Locking & Performance | `BUG-013` – `BUG-024` (Error handler, Nullable dates, `PATCH` refines, Version CAS, MAR correction filter, Frontend lazy-loading & KPI fixes) |
| **Phase 11** | Client Feature Completion (Reports, Notifications, Settings) | Implement `/reports` (API + UI + CSV export), `/notifications` (API + UI), `/settings`, and `createRole` / User Edit UI |
| **Phase 12** | QA Automation, E2E & Polish | `BUG-025` – `BUG-036` (Vitest + RTL, Playwright E2E, ESLint/Prettier, DB indexes, token purge, UI polish) |
