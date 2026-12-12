# Codebase Concerns

**Analysis Date:** 2026-12-12

## Tech Debt

**Duplicated Zod Validator Helpers:**
- Issue: `dateOnlySchema`, `optionalNullableDate`, and `optionalNullableString` helper functions are copy-pasted across multiple validator files instead of being shared from a single utility.
- Files: `backend/src/validators/staffValidators.js`, `backend/src/validators/policyValidators.js` (and sibling validators in `backend/src/validators/`)
- Impact: Validation rules or error-message fixes must be applied in multiple files, increasing drift risk.
- Fix approach: Extract shared date, nullable-string, and pagination query schemas into `backend/src/validators/common.js` and import them across module validators.

**Duplicated Worker Assignment Scoping in Care Plans:**
- Issue: `carePlanService.js` implements its own local `isWorkerRestricted` and `serviceUserAssignment` lookup logic instead of reusing the shared helper module.
- Files: `backend/src/services/carePlanService.js`, `backend/src/utils/assignmentAccess.js`
- Impact: Any change to assignment-scoping rules (such as role checks or active-assignment filtering) must be maintained in two places; `dailyCareNoteService.js`, `medicationService.js`, and `riskAssessmentService.js` already use `assignmentAccess.js`.
- Fix approach: Refactor `backend/src/services/carePlanService.js` to use `isWorkerRestricted`, `getAssignedServiceUserFilter`, and `assertAssignedServiceUserAccess` from `backend/src/utils/assignmentAccess.js`.

**Monolithic Frontend Page Components:**
- Issue: Several feature pages combine list tables, filter bars, multiple create/edit forms, and inline state management in single large JSX files.
- Files: `frontend/src/modules/training/TrainingPage.jsx` (924 lines), `frontend/src/modules/recruitment/VacancyDetailPage.jsx` (669 lines), `frontend/src/modules/actionPlans/ActionPlanFormPage.jsx` (529 lines), `frontend/src/modules/staff/StaffDetailPage.jsx` (512 lines), `frontend/src/modules/dashboard/DashboardPage.jsx` (502 lines)
- Impact: Harder to maintain, review, and unit-test individual workflows (e.g., training course modal vs. training record matrix, or applicant hiring flow vs. vacancy details).
- Fix approach: Split sub-sections (forms, modals, tables, and summary cards) into focused components under each module directory.

**No Linting or Formatting Scripts:**
- Issue: Neither package defines ESLint, Prettier, or static type-checking (`tsc --noEmit` / JSDoc check) in its scripts or devDependencies.
- Files: `backend/package.json`, `frontend/package.json`
- Impact: Unused imports, inconsistent formatting, or subtle JS/JSX bugs are not caught automatically before runtime or manual review.
- Fix approach: Add ESLint and Prettier configs and wire `lint` scripts into both `backend/package.json` and `frontend/package.json`.

## Known Bugs

**Placeholder Reports Route:**
- Symptoms: Navigating to `/reports` renders the generic `ModulePlaceholderPage` ("module pending") instead of an operational reporting view.
- Files: `frontend/src/routes/AppRoutes.jsx`, `frontend/src/utils/navigation.js`, `frontend/src/modules/placeholder/ModulePlaceholderPage.jsx`
- Trigger: Any user with `compliance:view` permission clicking "Reports" in the sidebar.
- Workaround: None; reporting data must currently be viewed per-module or via `DashboardPage`.

**Live PostgreSQL & Responsive Browser QA Pending for Foundation:**
- Symptoms: Documentation notes that live `prisma migrate dev`, `prisma:seed`, and multi-viewport Chrome responsive checks (`1440px` down to `320px`) were deferred when the Phase 2 report was written.
- Files: `docs/PHASE_COMPLETION.md`
- Trigger: Deploying or verifying UI layout across breakpoints in a live browser environment.
- Workaround: Run `prisma migrate deploy` / `prisma:seed` against a running PostgreSQL instance and perform manual Chrome DevTools responsive QA.

## Security Considerations

**No Rate Limiting on Authentication Endpoints:**
- Risk: `POST /api/auth/login` and `POST /api/auth/demo-login` have no brute-force or request-rate throttling, exposing password login to credential stuffing and automated guessing.
- Files: `backend/src/app.js`, `backend/src/routes/authRoutes.js`, `backend/package.json`
- Current mitigation: `helmet` security headers, CORS origin allowlist, `bcryptjs` (cost 12) password hashing, and 12+ character password complexity on user creation (`backend/src/validators/userValidators.js`).
- Recommendations: Add `express-rate-limit` (or reverse-proxy rate limiting) on `/api/auth/login`, `/api/auth/demo-login`, and `/api/auth/refresh`.

**Unvalidated External URL Scheme on Policy Documents:**
- Risk: `externalDocumentUrl` in `createPolicySchema` and `updatePolicySchema` uses `optionalNullableString(500)` rather than a strict `http:`/`https:` URL validator, which could allow malformed strings or `javascript:` URIs if rendered as an `<a href>`.
- Files: `backend/src/validators/policyValidators.js`
- Current mitigation: Max length 500 and string trimming; React escapes text by default.
- Recommendations: Validate `externalDocumentUrl` with Zod `.url()` and an explicit `https://` or `http://` protocol check on both backend and frontend.

**Refresh Tokens Not Revoked on User Deactivation or Role Change:**
- Risk: `updateUser` updates `isActive` or `roleId` without revoking active `RefreshToken` rows for that user in the same transaction.
- Files: `backend/src/services/userService.js`, `backend/src/services/authService.js`
- Current mitigation: `authenticate` (`backend/src/middleware/auth.js`) and `refreshUserSession` (`backend/src/services/authService.js`) check `user.isActive` on every request and reload permissions from PostgreSQL on `authenticate`, blocking deactivated users from obtaining new tokens.
- Recommendations: Revoke all non-revoked `RefreshToken` records (`revokedAt: new Date()`) inside a transaction whenever `isActive: false` or `roleId` is updated in `updateUser`.

**Environment Configuration Files Present:**
- Risk: Environment files exist on disk (`backend/.env`, `frontend/.env`). Contents were not inspected.
- Files: `backend/.env`, `frontend/.env`, `backend/src/config/env.js`
- Current mitigation: `backend/src/config/env.js` enforces `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` presence and distinctness when `NODE_ENV === 'production'`.
- Recommendations: Ensure `.env` files remain excluded from version control and rotate secrets per deployment environment.

## Performance Bottlenecks

**Eager Route Imports and Single-Bundle Frontend Build:**
- Problem: All ~37 page components are eagerly imported in `AppRoutes.jsx` with no `React.lazy`/`Suspense` splitting and no `manualChunks` in `vite.config.js`.
- Files: `frontend/src/routes/AppRoutes.jsx`, `frontend/vite.config.js`
- Cause: Direct static ES imports for every module page (HR, Staff, Recruitment, Training, Policies, Compliance, Audits, Action Plans, Care Plans, Risk Assessments, Daily Care Notes, Medications, Admin) in `AppRoutes.jsx`.
- Improvement path: Convert route-level module pages to `React.lazy()` with a `Suspense` fallback and configure vendor chunking (`react`, `react-router-dom`, `lucide-react`) in `vite.config.js`.

**Unbounded List Queries on Admin & Assignment Endpoints:**
- Problem: `listUsers`, `listRoles`, `listPermissions`, and assignment queries call Prisma `findMany` without `take`/`skip` pagination.
- Files: `backend/src/services/userService.js`, `backend/src/services/roleService.js`, `backend/src/services/assignmentService.js`
- Cause: Foundation/admin endpoints were implemented without pagination parameters unlike the Phase 3–6 domain services.
- Improvement path: Add `page`/`limit` query validation and `take`/`skip` pagination (consistent with `staffService.js`, `carePlanService.js`, etc.) as user and assignment counts grow.

**Unbounded `RefreshToken` Table Growth:**
- Problem: `RefreshToken` rows are created on every login and token rotation, and marked with `revokedAt` on logout/rotation, but expired or revoked rows are never purged.
- Files: `backend/src/services/authService.js`, `backend/prisma/schema.prisma`
- Cause: No scheduled cleanup job or periodic delete query for `expiresAt < now()` or old revoked tokens.
- Improvement path: Add a periodic maintenance script or startup/cron cleanup deleting expired/revoked `RefreshToken` rows older than the refresh retention window.

## Fragile Areas

**Frontend Request Lifecycle & Missing Error Boundary:**
- Files: `frontend/src/App.jsx`, `frontend/src/services/apiClient.js`
- Why fragile: `App.jsx` has no React `ErrorBoundary`, so any uncaught rendering error in a page crashes the entire React tree to a blank screen. Additionally, `apiClient.js` issues `fetch` calls without an `AbortController` timeout, meaning hung backend requests leave UI loading spinners stuck indefinitely.
- Safe modification: Wrap `<AppRoutes />` in a top-level `ErrorBoundary` with a recovery action, and add a configurable timeout (`AbortController`) in `apiRequest` (`frontend/src/services/apiClient.js`).
- Test coverage: Zero unit tests for `apiClient.js` or React rendering error states.

**Care Plan Worker Assignment Scoping:**
- Files: `backend/src/services/carePlanService.js`, `backend/src/utils/assignmentAccess.js`
- Why fragile: `carePlanService.js` duplicates restricted-worker checks and `CARE_WORKER_VISIBLE_STATUSES` filtering inline rather than using the shared `assignmentAccess.js` helper used by other clinical modules.
- Safe modification: Align `carePlanService.js` with `assignmentAccess.js` and run `backend/tests/carePlans.test.js` and `backend/tests/assignments.test.js` after changes.
- Test coverage: Covered by `backend/tests/carePlans.test.js`, though divergence from `assignmentAccess.js` remains a maintenance risk.

## Scaling Limits

**Single-Process Express API & In-Memory Auth Refresh Deduplication:**
- Current capacity: Single Node.js process (`backend/src/server.js`) backed by PostgreSQL via Prisma (`@prisma/client` 6.5.0).
- Limit: Concurrent heavy dashboard aggregations (`backend/src/services/dashboardService.js` executes 16 parallel Prisma `count`/`findMany`/`groupBy` queries per request) and unpaginated admin/assignment lists will increase DB connection pressure as data volume grows.
- Scaling path: Add short-TTL caching or materialized summaries for `/api/dashboard/summary`, paginate remaining `findMany` endpoints, and tune PostgreSQL connection pooling.

## Dependencies at Risk

**React 19 Ecosystem Compatibility:**
- Risk: `frontend/package.json` targets `react` `^19.0.0` and `react-dom` `^19.0.0` alongside `react-router-dom` `^7.2.0` and `lucide-react` `^0.475.0`. Major-version upgrades to React 19 can surface peer-dependency or runtime edge cases if third-party UI libraries are added later.
- Impact: Adding new chart, date-picker, or rich-text libraries may require `--legacy-peer-deps` or library updates.
- Migration plan: Verify React 19 peer compatibility before introducing any new UI packages (e.g., for `/reports` charts or file uploaders).

## Missing Critical Features

**Document & File Upload Storage:**
- Problem: `StaffDocument` (`backend/src/validators/staffValidators.js`) and `PolicyDocument` (`backend/src/validators/policyValidators.js`) only store metadata (`referenceNumber`, `title`, `contentText`, `externalDocumentUrl`); there is no `multipart/form-data` upload pipeline or object/file storage for PDFs, DBS certificates, or signed documents.
- Blocks: End-to-end attachment of compliance evidence, staff HR documents, and downloadable controlled policy PDFs.

**Operational Reports Module:**
- Problem: `/reports` is registered in `frontend/src/utils/navigation.js` and `frontend/src/routes/AppRoutes.jsx` as a `ModulePlaceholderPage` with no backend `/api/reports` endpoints or CSV/PDF export.
- Blocks: Cross-module regulatory/CQC inspection reporting and export workflows.

## Test Coverage Gaps

**Frontend UI, Form, and Auth Client Tests:**
- What's not tested: Only `frontend/tests/navigation.test.js` (sidebar menu filtering) exists. There are no automated tests for `AuthContext.jsx`, `apiClient.js` token-refresh/401 retry logic, `ProtectedRoute.jsx`, `PermissionRoute.jsx`, `formErrors.js`, or any of the ~37 page/form components under `frontend/src/modules/`.
- Files: `frontend/tests/navigation.test.js`, `frontend/src/context/AuthContext.jsx`, `frontend/src/services/apiClient.js`, `frontend/src/modules/**`
- Risk: Regressions in token refresh, demo-mode read-only UI guards, form validation mapping, or route permissions go undetected until manual browser QA.
- Priority: High

**Backend Integration Tests Against Live PostgreSQL:**
- What's not tested: Backend test suites (`backend/tests/*.test.js`) run with `node --test` and mock/stub Prisma delegates in several suites rather than executing full migration + query + transaction flows against a live PostgreSQL instance in CI.
- Files: `backend/tests/auth.test.js`, `backend/tests/carePlans.test.js`, `backend/tests/phase4To8.test.js`, `backend/tests/phase4To8Hardening.test.js`
- Risk: Prisma schema/migration mismatches, PostgreSQL-specific constraint errors (`P2002`, `P2025`), or transaction deadlocks may only surface in staging/production.
- Priority: Medium

---

*Concerns audit: 2026-12-12*
