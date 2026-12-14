# Testing Infrastructure & Build/Runtime Audit (Post-Phase 9 & Phase 10)

**Audit Date:** 2026-12-14  
**Mode:** Strict Read-Only Audit (no dependencies installed, no source/config files modified)  
**Scope:** `backend/package.json`, `frontend/package.json`, `backend/tests/*.test.js`, `frontend/tests/*.test.js`, `frontend/dist/`, `frontend/vite.config.js`, and Phase 9/10 test coverage.

---

## 1. Runtime-Verified vs. Static Inspection Summary

| Check | Method | Result | Notes |
| --- | --- | --- | --- |
| `cd frontend; npm test` | **Runtime-verified** | **PASS (6/6)** | Executes `node --test tests/*.test.js` (`frontend/tests/navigation.test.js`). Pure function unit test; no React/DOM rendering. |
| `cd backend; node --test tests/rbacMenu.test.js` | **Runtime-verified** | **PASS (4/4)** | Pure function unit test importing `frontend/src/utils/navigation.js` against a **stale local fixture** (see §4). |
| Remaining 10 `backend/tests/*.test.js` suites | **Static inspection only** | **Not executed** | Bind loopback HTTP (`127.0.0.1:0`) and 9 suites require a live PostgreSQL instance (`assignments`, `carePlans`, `dailyCareNotes`, `medications`, `phase4To8`, `phase4To8Hardening`, `riskAssessments`, `serviceUsers`, plus DB-backed cases). |
| `frontend/dist/` production build output | **Static disk inspection** | **Present (post-Phase 10)** | Timestamp `2026-12-14 10:26:36 AM`; `vite build` was not re-run. Code splitting verified in `dist/index.html` and `dist/assets/` (76 asset files). |

---

## 2. Test Inventory & Tooling Configuration

### 2.1 `backend/package.json`
- **Test script (`backend/package.json:10`):** `"test": "NODE_ENV=test node --test tests/*.test.js"`
  - **Windows compatibility bug:** Inline `NODE_ENV=test` uses POSIX shell syntax and fails under Windows `cmd.exe` / PowerShell 5.1 without `cross-env` or `$env:NODE_ENV='test'`.
- **Dependencies:** No test runner, mocking library, linter, or formatter in `devDependencies` (`prisma` only). Uses Node's built-in `node:test` and `node:assert/strict`.
- **Test files (`backend/tests/` — 11 files):**
  1. `health.test.js` — Express app health/404/malformed-JSON integration tests (loopback HTTP, no DB required).
  2. `auth.test.js` — In-memory Prisma double for JWT, bcrypt, refresh token rotation/reuse, RBAC, and demo login.
  3. `rbacMenu.test.js` — Sidebar menu visibility unit test (stale fixture).
  4. `assignments.test.js` — Live PostgreSQL integration test.
  5. `serviceUsers.test.js` — Live PostgreSQL integration test.
  6. `carePlans.test.js` — Live PostgreSQL integration test.
  7. `riskAssessments.test.js` — Live PostgreSQL integration test.
  8. `dailyCareNotes.test.js` — Live PostgreSQL integration test.
  9. `medications.test.js` — Live PostgreSQL integration test.
  10. `phase4To8.test.js` — Live PostgreSQL integration test (Staff, Recruitment, Training, Policies, Compliance, Audits, Action Plans, Dashboard).
  11. `phase4To8Hardening.test.js` — Live PostgreSQL edge-case & concurrency hardening tests.

### 2.2 `frontend/package.json`
- **Test script (`frontend/package.json:10`):** `"test": "node --test tests/*.test.js"`
- **Dependencies:** No `vitest`, `@testing-library/react`, `jsdom`, `happy-dom`, `@playwright/test`, `eslint`, or `prettier`.
- **Test files (`frontend/tests/` — 1 file):**
  1. `navigation.test.js` — 6 unit tests for `getVisibleSidebarMenus` (`frontend/src/utils/navigation.js`).

---

## 3. Post-Phase 10 Build Output (`frontend/dist/`)

Inspected `frontend/vite.config.js:15-24` and `frontend/dist/index.html:7-10`:
- `manualChunks` splits `react-vendor` (`react`, `react-dom`, `react-router-dom` -> `react-vendor-CpEqlwMK.js`, 51,654 B) and `ui-vendor` (`lucide-react`, `clsx`, `tailwind-merge` -> `ui-vendor-DD7CSdDB.js`, 43,593 B).
- Main entry bundle `index-DhoAQVVh.js` is 245,843 B alongside `index-CYdJgZmM.css` (25,639 B).
- Route-level lazy loading produces individual page and service chunks across **76 files** in `frontend/dist/assets/` (e.g., `DashboardPage-D2GCA57z.js`, `TrainingPage-DdYS7g60.js`, `ActionPlanFormPage-kl5wpv2m.js`, `LoginPage-BMyY7RFI.js`).

---

## 4. Identified Testing & QA Gaps

### Gap 1 (Medium): Stale RBAC Fixture in `backend/tests/rbacMenu.test.js` vs `frontend/tests/navigation.test.js`
- **Evidence:** `backend/prisma/seed.js:126` (`NURSE`) and `backend/prisma/seed.js:139` (`CARE_WORKER`) both grant `'policies:acknowledge'`.
- `frontend/tests/navigation.test.js:44-58,98-136` reflects this and asserts `NURSE` sees **6** main menus and `CARE_WORKER` sees **4** main menus (including `Compliance & Governance -> Policies`).
- `backend/tests/rbacMenu.test.js:40-53,89-121` omits `'policies:acknowledge'` from its hardcoded `ROLE_PERMISSIONS` fixture and asserts `NURSE` sees **5** menus and `CARE_WORKER` sees **3** menus. Both tests pass simultaneously only because each tests its own hardcoded fixture, masking real RBAC drift.

### Gap 2 (High): Untested Phase 9/10 Auth Rate Limiting
- **Evidence:** `backend/src/routes/authRoutes.js:10-42` configures `authRateLimiter` (10 req / 15 min) on `/login` and `/demo-login`, and `refreshRateLimiter` (30 req / 15 min) on `/refresh`, but both set `skip: () => process.env.NODE_ENV === 'test'` (lines 15, 30).
- Zero tests in `backend/tests/*.test.js` verify `429 RATE_LIMITED` responses or rate-limit headers.

### Gap 3 (High): Untested Phase 9/10 Dashboard RBAC & Assignment Scoping
- **Evidence:** `backend/src/services/dashboardService.js:13-36` gates `totalUsers`, `activeUsers`, `totalRoles`, `activeStaffCount`, `openVacanciesCount`, `complianceGrouped`, `auditGrouped`, `openActionPlans`, etc. by caller permissions and `getAssignedServiceUserFilter`.
- Existing tests (`auth.test.js:351,487`, `phase4To8.test.js:514`, `serviceUsers.test.js:217`) only assert `200` or `ADMIN` aggregations. No test verifies that `CARE_WORKER` or `NURSE` receive `null`/redacted restricted widgets or assignment-scoped counts.

### Gap 4 (Medium): Untested Phase 9/10 `expectedUpdatedAt` Optimistic Locking
- **Evidence:** `staffService.js:190-213`, `complianceService.js:219-225`, `auditService.js:191-197`, and `actionPlanService.js:245-264` implement CAS optimistic locking via `expectedUpdatedAt` returning `409 VERSION_CONFLICT`.
- Searching `backend/tests/*.test.js` for `expectedUpdatedAt` returns **0 matches**. (Only `expectedVersion` on `carePlans`, `riskAssessments`, and `policies` is tested.)

### Gap 5 (High): Zero Frontend Component / UI Tests (No Vitest / React Testing Library)
- **Evidence:** `frontend/package.json` has no `vitest`, `@testing-library/react`, or DOM environment (`jsdom`/`happy-dom`). None of the 30+ React pages, `AuthContext`, `ProtectedRoute`, `AppLayout`, form validation, or 409 conflict UI flows are tested.

### Gap 6 (High): Zero End-to-End (E2E) Tests
- **Evidence:** No Playwright or Cypress configuration or specs exist in the repository. Full-stack flows (login -> cookie refresh -> RBAC routing -> CRUD -> 409 conflict recovery) are unverified end-to-end.

### Gap 7 (Medium): No CI/CD Pipeline, Linting, or Windows-Safe Backend Test Script
- **Evidence:** No `.github/workflows/` directory exists at repo root; neither `package.json` defines `lint` or `format` scripts; `backend/package.json:10` (`NODE_ENV=test ...`) breaks on Windows shells.
