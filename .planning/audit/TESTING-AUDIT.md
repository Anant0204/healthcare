# Testing Infrastructure & Verification Audit

**Scope:** `c:\Users\ASUS\Desktop\healthcare` (STRICT READ-ONLY Audit)  
**Test Runners:** Node.js built-in `node --test` (`backend/package.json:10`, `frontend/package.json:10`)  
**Build Tool:** Vite (`frontend/package.json:8`, `frontend/vite.config.js`)  

---

## 1. Executive Summary & Verification Matrix

| Layer | Suite / Check | Mode | Runtime Result (This Session) | Notes / Root Cause |
| :--- | :--- | :--- | :--- | :--- |
| **Frontend Unit** | `frontend/tests/navigation.test.js` (6 cases) | Pure unit (Node `--test`) | **PASSED (6/6)** | Executed `cd frontend; npm test` in this session; only tests `getVisibleSidebarMenus()`. |
| **Backend Unit** | `backend/tests/rbacMenu.test.js` (4 cases) | Pure unit (Node `--test`) | **PASSED (4/4)** | Executed `node --test tests/rbacMenu.test.js` in this session; imports frontend `navigation.js` with stale fixture. |
| **Frontend Build** | `vite build` (`frontend/dist/assets/index-B_VYqTn5.js`) | Static bundle | **PASSED (prior session check)** | `frontend/dist/assets/index-B_VYqTn5.js` is `635,785` bytes (~635.79 kB), exceeding Vite's 500 kB warning limit. |
| **Backend Mocked HTTP** | `backend/tests/health.test.js` (3 cases), `backend/tests/auth.test.js` (7 cases) | Loopback HTTP (`127.0.0.1:0`) + `fetch` | **FAILED (0/10)** | Executed in this session; fails with `TypeError: fetch failed` / `connect EACCES 127.0.0.1:<port>` due to sandbox loopback block. |
| **Backend Live DB** | 8 integration suites (21 cases total) | Live PostgreSQL + Loopback HTTP (`127.0.0.1:0`) | **FAILED / BLOCKED** | `serviceUsers.test.js` failed in `before()` with `fetch failed`; all 8 suites require live PostgreSQL, applied migrations, seed data, and loopback TCP. |
| **Frontend Component / UI** | React components, hooks, context, API client | — | **NOT PRESENT (0 tests)** | No Vitest, Jest, or React Testing Library installed (`frontend/package.json:1-28`). |
| **E2E / Browser** | Full-stack user flows | — | **NOT PRESENT (0 automated tests)** | No Playwright/Cypress installed; earlier manual live browser check observed HTTP 500s when DB migrations were not yet applied. |
| **CI/CD & Linting** | GitHub Actions, ESLint, Prettier | — | **NOT PRESENT** | No `.github/workflows`, ESLint, or Prettier configuration exists in workspace. |

---

## 2. Test Inventory & Coverage Classification

### 2.1 Backend Test Suites (`backend/tests/*.test.js`)
Defined via `"test": "node --test tests/*.test.js"` (`backend/package.json:10`). Total: **11 files, 11 `describe` suites, 34 `it` test cases**.

1. **Pure Unit Tests (No DB, No HTTP)**
   - `backend/tests/rbacMenu.test.js` (4 cases, lines 60–122): Tests `frontend/src/utils/navigation.js` (`getVisibleSidebarMenus`).
2. **Loopback HTTP Tests without PostgreSQL**
   - `backend/tests/health.test.js` (3 cases, lines 9–74): Binds `app.listen(0, '127.0.0.1')` (line 12); tests `GET /api/health`, 404 `ROUTE_NOT_FOUND`, and malformed JSON 400 `INVALID_JSON`.
   - `backend/tests/auth.test.js` (7 cases, lines 159–564): Uses `createInMemoryPrisma` test double (lines 13–157) and binds `app.listen(0, '127.0.0.1')` (line 261); tests login, JWT expiry, RBAC, refresh token rotation/reuse detection, `DEMO_NOT_CONFIGURED`, and demo read-only mode.
3. **Live PostgreSQL + Loopback HTTP Integration Tests (8 files, 21 cases)**
   - `backend/tests/serviceUsers.test.js` (3 cases, lines 6–253): ServiceUser CRUD, UK postcode/DOB validation, archive/restore, RBAC.
   - `backend/tests/assignments.test.js` (3 cases, lines 8–360): `ServiceUserAssignment` RBAC, eligible roles, duplicate active pairs, legacy `leadOwnerId` fallback & backfill.
   - `backend/tests/carePlans.test.js` (2 cases, lines 6–306): CarePlan lifecycle, versioned edit, 409 conflict, reviews, `/api/care-plans/owners` privacy.
   - `backend/tests/riskAssessments.test.js` (1 case, lines 6–220): Risk assessment CRUD, 409 concurrency, control actions, status transitions.
   - `backend/tests/dailyCareNotes.test.js` (1 case, lines 6–193): Assignment-based access, immutable notes, atomic amendment sequencing, archived ServiceUser guard.
   - `backend/tests/medications.test.js` (1 case, lines 6–258): Medication CRUD, MAR snapshots, PRN/refusal rules, corrections.
   - `backend/tests/phase4To8.test.js` (6 cases, lines 7–529): Staff profiles, recruitment HIRED→Staff transaction, training, policy versioning/acknowledgement, compliance, audits, action plans.
   - `backend/tests/phase4To8Hardening.test.js` (4 cases, lines 7–580): Policy acknowledgement privacy filtering, `SELF_SERVICE` spoofing rejection, concurrent audit findings, HIRED stage rejection, `CARE_MANAGER` permissions.

### 2.2 Frontend Test Suites (`frontend/tests/*.test.js`)
Defined via `"test": "node --test tests/*.test.js"` (`frontend/package.json:10`). Total: **1 file, 1 `describe` suite, 6 `it` test cases**.

- `frontend/tests/navigation.test.js` (6 cases, lines 1–160): Pure unit test for `getVisibleSidebarMenus` in `frontend/src/utils/navigation.js` across `ADMIN`, `CARE_MANAGER`, `NURSE`, `CARE_WORKER`, demo accounts, and edge cases (`[]`, `['policies:manage']`).

---

## 3. Why Backend Tests Fail in Sandboxed Environments (Runtime-Verified)

Running `node --test` in `backend/` during this session produced two distinct failure modes:

1. **Loopback TCP `EACCES` / `fetch failed` (Affects 10 of 11 backend test files):**
   - **Observed Error (`health.test.js`):** Subtests 1 & 2 failed with `TypeError: fetch failed` (`health.test.js:27, 37`), and subtest 3 (`http.request`) exposed the underlying OS/sandbox error: `connect EACCES 127.0.0.1:49904` (`health.test.js:44`).
   - **Observed Error (`auth.test.js`):** All 7 subtests failed with `TypeError: fetch failed` (`auth.test.js:287, 307, 325, 342, 386, 451, 475`), even though `auth.test.js` uses `createInMemoryPrisma` and requires no database.
   - **Observed Error (`serviceUsers.test.js`):** Failed in the `before()` hook at `fetch(\`${baseUrl}/api/auth/login\`)` (`serviceUsers.test.js:30`) with `TypeError: fetch failed`, cancelling all 3 subtests.
   - **Root Cause:** Every API test binds Express to an ephemeral loopback port (`app.listen(0, '127.0.0.1')`) and makes real TCP requests via `fetch()`/`http.request()`. Sandboxed environments that block outbound TCP connections—even to `127.0.0.1`—cause all 10 HTTP-based backend suites to fail.

2. **Live PostgreSQL + Seed Coupling (Affects 8 of 11 backend test files):**
   - All 8 integration suites (`assignments.test.js:26,41-42`, `carePlans.test.js:20,35-36`, `dailyCareNotes.test.js:20,34-35`, `medications.test.js:18,32-33`, `phase4To8.test.js:52,63-64`, `phase4To8Hardening.test.js:53,64-65`, `riskAssessments.test.js:20,32-33`, `serviceUsers.test.js:18,34-35`) require:
     - `DATABASE_URL` pointing to a running PostgreSQL instance with Prisma migrations applied;
     - Pre-seeded `ADMIN_SEED_EMAIL` / `ADMIN_SEED_PASSWORD`, `Role` rows, and demo user accounts (`/api/auth/demo-login`).
   - Without an automated test database setup/migration step, running `npm test` in `backend/` fails in any fresh or sandboxed environment.

---

## 4. Testing Gaps, Inconsistencies & QA Findings

### Finding 1 — Zero Frontend Component, Hook, Context, or API Client Tests (HIGH)
- **Evidence:** `frontend/package.json:10-27` contains no DOM/React test runner (no Vitest, Jest, `@testing-library/react`, or `jsdom`), and `frontend/tests/` contains only `navigation.test.js` (testing a single utility function).
- **Impact:** All 40+ React page components in `frontend/src/modules/**`, `AuthContext`, `ProtectedRoute`, `PermissionRoute`, `ErrorBoundary`, and `services/api.js` (token refresh/401 handling) have **0% automated test coverage**.

### Finding 2 — Zero Automated E2E / Browser Tests (HIGH)
- **Evidence:** Workspace inspection confirms no Playwright, Cypress, or Puppeteer dependencies or test specs exist.
- **Impact:** End-to-end integration regressions (such as HTTP 500s observed during an earlier live browser check when database migrations were not yet applied) are not caught by any automated pre-release gate.

### Finding 3 — Backend Admin Endpoints (`/api/users`, `/api/roles`) & Live Dashboard Queries Untested (HIGH)
- **Evidence:**
  - `backend/src/routes/userRoutes.js:16-21`: `POST /api/users` and `PATCH /api/users/:id` have **no test coverage** in any `backend/tests/*.test.js` file.
  - `backend/src/routes/roleRoutes.js:20-27`: `GET /api/roles`, `GET /api/roles/permissions`, `POST /api/roles`, and `PUT /api/roles/:id/permissions` have **no test coverage**.
  - `backend/tests/auth.test.js:351-358`: `GET /api/dashboard/summary` is only tested against `createInMemoryPrisma`, asserting legacy `module_pending` placeholders (`totalStaff.status === 'module_pending'`) rather than live PostgreSQL aggregations.

### Finding 4 — Conflicting `ROLE_PERMISSIONS` Fixtures Between Backend and Frontend Unit Tests (MEDIUM)
- **Evidence:**
  - `backend/tests/rbacMenu.test.js:40-53, 89-121`: Hardcodes `NURSE` (5 menus) and `CARE_WORKER` (3 menus) **without** `'policies:acknowledge'`.
  - `frontend/tests/navigation.test.js:44-58, 98-136`: Hardcodes `NURSE` (6 menus) and `CARE_WORKER` (4 menus) **with** `'policies:acknowledge'`.
- **Impact:** Both tests pass independently (`4/4` and `6/6`) against the same `frontend/src/utils/navigation.js` file, masking RBAC drift because neither imports the authoritative role-permission matrix from `backend/prisma/seed.js`.

### Finding 5 — Loopback Socket Dependency in Non-DB Unit/Mock Tests (MEDIUM)
- **Evidence:** `backend/tests/health.test.js:12-27` and `backend/tests/auth.test.js:261-266` bind a TCP listener on `127.0.0.1:0` and use `fetch()` instead of in-process Express request injection.
- **Impact:** Even mock-DB tests cannot run in network-restricted/sandboxed CI or agent environments (`EACCES`).

### Finding 6 — Frontend Production Bundle Exceeds 500 kB Chunk Limit (MEDIUM)
- **Evidence:**
  - `frontend/dist/assets/index-B_VYqTn5.js` is `635,785` bytes (~635.79 kB), exceeding Vite's default 500 kB `chunkSizeWarningLimit`.
  - `frontend/src/routes/AppRoutes.jsx:6-46` statically imports all 40+ page components instead of using `React.lazy()` / `Suspense`.
  - `frontend/vite.config.js:8-24` defines no `build.rollupOptions.output.manualChunks` vendor splitting.
- **Impact:** Single monolithic JS bundle increases initial page load time and parse cost for all roles (even `CARE_WORKER`, who only accesses 4 menu sections).

### Finding 7 — `health.test.js` Accepts `'disconnected'` Database State & No CI/Lint Pipeline (LOW)
- **Evidence:**
  - `backend/tests/health.test.js:33` asserts `['connected', 'unconfigured', 'disconnected'].includes(body.data.database)`, allowing unhealthy/unmigrated DB states to pass health tests.
  - No `.github/workflows`, ESLint, or Prettier configs exist in `backend/package.json` or `frontend/package.json` to enforce code quality or run tests automatically on PRs.
