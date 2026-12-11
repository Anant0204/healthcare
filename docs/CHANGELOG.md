# Changelog

## [0.3.2] - Phase 3.2: Care Plans & Reviews

### Added
- `CarePlan`, `CarePlanVersion`, and `CarePlanReview` Prisma models with `CarePlanStatus` and `ReviewOutcome` enums (`20261211112136_phase3_2_care_plans`).
- Granular `care_plans:create`, `care_plans:edit`, `care_plans:review`, and `care_plans:archive` permissions, plus record-level `CARE_WORKER` scoping.
- `/api/care-plans` REST APIs with optimistic concurrency (`expectedVersion` -> `409 VERSION_CONFLICT`), immutable version snapshots, append-only reviews, status state machine, and `/owners` lookup without exposing `email`.
- Frontend `CarePlansListPage`, `CarePlanFormPage`, `CarePlanDetailPage`, and `CarePlanReviewForm`.
- Live PostgreSQL integration tests (`backend/tests/carePlans.test.js`).

## [0.3.1] - Phase 3.1: Service User Management

### Added
- `ServiceUser` model and `ServiceUserStatus` enum (`ACTIVE`, `INACTIVE`, `ARCHIVED`) via migration `20261211104848_phase3_1_service_users`.
- Granular `service_users:view`, `service_users:create`, `service_users:edit`, and `service_users:archive` permissions (`CARE_WORKER` restricted from unrestricted directory access pending assignment-based scoping).
- Backend `/api/service-users` REST APIs with Zod validation (DOB, UK postcode, phone/email, uppercase `referenceCode`), pagination, search, status filtering, duplicate prevention (`409`), archive/restore (`archivedAt`), and `rejectDemoWrites` enforcement.
- Live `activeClients` count in `/api/dashboard/summary` preserving existing response structure.
- Frontend Service Users directory, add/edit form, and profile detail screens.

## [0.2.1] - Demo Login Addition

### Added
- Dedicated `DEMO` role (strictly read-only `*:view` permissions) and environment-configured demo user seeding in `backend/prisma/seed.js`.
- `POST /api/auth/demo-login` endpoint gated by `DEMO_LOGIN_ENABLED=true` and `DEMO_USER_EMAIL` using full JWT + `HttpOnly` refresh token persistence.
- "Explore Demo Account" button on `LoginPage.jsx` and persistent **DEMO MODE (Read-Only)** indicators in `Header.jsx` and `AppLayout.jsx`.
- Automated tests for `demo-login` configuration gating and strictly read-only RBAC enforcement.

## [0.2.0] - Phase 2: Authentication, User Roles & Management Dashboard

### Added
- Prisma schema extended with `Permission`, `RolePermission`, `RefreshToken`, and `User.passwordHash` / `User.lastLoginAt`.
- Backend JWT access + rotating HttpOnly refresh token authentication (`/api/auth/login`, `/api/auth/refresh`, `/api/auth/logout`, `/api/auth/me`) with replay/reuse detection.
- Backend RBAC middleware (`authenticate`, `requirePermissions`) and admin foundation endpoints (`/api/users`, `/api/roles`).
- Backend Management Dashboard summary endpoint (`/api/dashboard/summary`) returning real DB counts and honest `module_pending` states.
- Frontend `AuthContext`, `ProtectedRoute`, `PermissionRoute`, `LoginPage`, `AccessDeniedPage`, `UsersPage`, `RolesPage`, permission-filtered `Sidebar`, user/logout `Header`, and working `DashboardPage`.
- Automated backend test suite `backend/tests/auth.test.js` (8/8 tests passing).

## [0.1.0] - Phase 1: Project Setup & Architecture
- Initial React + Vite + Tailwind CSS shell, Express API foundation, and Prisma `Role`/`User` models.
