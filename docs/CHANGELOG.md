# Changelog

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
