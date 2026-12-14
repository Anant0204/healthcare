# Testing Infrastructure & Build/Runtime Audit (Post-Wave 1 Verification)

**Audit Date:** 2026-12-14  
**Mode:** Strict Read-Only Audit (no dependencies installed, no source/config files modified)  
**Scope:** `backend/package.json`, `frontend/package.json`, `backend/tests/*.test.js`, `frontend/tests/*.test.js`, `frontend/dist/`, `frontend/vite.config.js`, and Phase 9/10 test coverage.

---

## 1. Runtime-Verified vs. Static Inspection Summary

| Check | Method | Result | Notes |
| --- | --- | --- | --- |
| `cd frontend; npm test` | **Runtime-verified** | **PASS (6/6)** | Executes `node --test tests/*.test.js` (`frontend/tests/navigation.test.js`). Pure function unit test; no React/DOM rendering. |
| `cd backend; node --test tests/rbacMenu.test.js` | **Runtime-verified** | **PASS (4/4)** | Pure function unit test importing `frontend/src/utils/navigation.js`; `ROLE_PERMISSIONS` fixture is now aligned with `backend/prisma/seed.js` (`AUDIT-015` resolved). |
| Remaining 10 `backend/tests/*.test.js` suites | **Static inspection only** | **Not executed** | Bind loopback HTTP (`127.0.0.1:0`) and 9 suites require a live PostgreSQL instance (`assignments`, `carePlans`, `dailyCareNotes`, `medications`, `phase4To8`, `phase4To8Hardening`, `riskAssessments`, `serviceUsers`, plus DB-backed cases). |
| `frontend/dist/` production build output | **Static disk inspection** | **Present (post-Phase 10)** | Timestamp `2026-12-14 10:26:36 AM`; `vite build` was not re-run. Code splitting verified in `dist/index.html` and `dist/assets/` (76 asset files). |

---

## 2. Verification of Previously Reported Testing Findings

| Audit ID | Area | Status | Evidence (`file:line`) |
| --- | --- | --- | --- |
| **AUDIT-015** (`Gap 1`) | `backend/tests/rbacMenu.test.js` aligned with `seed.js` | **RESOLVED** | `backend/tests/rbacMenu.test.js:40-54,91-133` now includes `'policies:acknowledge'` for `NURSE` and `CARE_WORKER` matching `backend/prisma/seed.js:126,139`, and asserts 6 menus for `NURSE` and 4 menus for `CARE_WORKER` matching `frontend/tests/navigation.test.js:44-58,98-136`. |

---

## 3. Test Inventory & Tooling Configuration

### 3.1 `backend/package.json`
- **Test script (`backend/package.json:10`):** `"test": "NODE_ENV=test node --test tests/*.test.js"`
  - **Windows compatibility bug:** Inline `NODE_ENV=test` uses POSIX shell syntax and fails under Windows `cmd.exe` / PowerShell 5.1 without `cross-env` or `$env:NODE_ENV='test'`.
- **Dependencies:** No test runner, mocking library, linter, or formatter in `devDependencies` (`prisma` only). Uses Node's built-in `node:test` and `node:assert/strict`.
- **Test files (`backend/tests/` — 11 files):**
  1. `health.test.js` — Express app health/404/malformed-JSON integration tests (loopback HTTP, no DB required).
  2. `auth.test.js` — In-memory Prisma double for JWT, bcrypt, refresh token rotation/reuse, RBAC, and demo login.
  3. `rbacMenu.test.js` — Sidebar menu visibility unit test (aligned with `seed.js`).
  4. `assignments.test.js` — Live PostgreSQL integration test.
  5. `serviceUsers.test.js` — Live PostgreSQL integration test.
  6. `carePlans.test.js` — Live PostgreSQL integration test.
  7. `riskAssessments.test.js` — Live PostgreSQL integration test.
  8. `dailyCareNotes.test.js` — Live PostgreSQL integration test.
  9. `medications.test.js` — Live PostgreSQL integration test.
  10. `phase4To8.test.js` — Live PostgreSQL integration test (Staff, Recruitment, Training, Policies, Compliance, Audits, Action Plans, Dashboard).
  11. `phase4To8Hardening.test.js` — Live PostgreSQL edge-case & concurrency hardening tests.

### 3.2 `frontend/package.json`
- **Test script (`frontend/package.json:10`):** `"test": "node --test tests/*.test.js"`
- **Dependencies:** No `vitest`, `@testing-library/react`, `jsdom`, `happy-dom`, `@playwright/test`, `eslint`, or `prettier`.
- **Test files (`frontend/tests/` — 1 file):**
  1. `navigation.test.js` — 6 unit tests for `getVisibleSidebarMenus` (`frontend/src/utils/navigation.js`).

---

## 4. Currently Active Testing & QA Gaps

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
