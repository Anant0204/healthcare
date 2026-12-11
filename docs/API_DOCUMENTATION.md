# API Documentation (Phase 2)

Base URL: `http://localhost:5000/api`

## Health
- `GET /api/health` — Public health check returning server status and PostgreSQL connectivity (`connected`, `unconfigured`, or `disconnected`).

## Authentication (`/api/auth`)
- `POST /api/auth/login`
  - Body: `{ email, password }` (Zod-validated)
  - Response `200`: `{ success: true, data: { accessToken, user } }` + sets `HttpOnly` cookie `br_refresh_token`.
  - Errors: `401 INVALID_CREDENTIALS`, `403 ACCOUNT_DISABLED`.
- `POST /api/auth/demo-login`
  - Authenticates the environment-configured read-only `DEMO` user stored in PostgreSQL (only when `DEMO_LOGIN_ENABLED=true` and `DEMO_USER_EMAIL` is provisioned).
  - Response `200`: `{ success: true, data: { accessToken, user } }` + sets `HttpOnly` cookie `br_refresh_token`.
  - Errors: `503 DEMO_NOT_CONFIGURED`, `403 ACCOUNT_DISABLED`.
- `POST /api/auth/refresh`
  - Reads `br_refresh_token` HttpOnly cookie, verifies & rotates token in DB, detects reuse/replay.
  - Response `200`: `{ success: true, data: { accessToken, user } }` + rotates `br_refresh_token` cookie.
  - Errors: `401 REFRESH_TOKEN_MISSING | REFRESH_TOKEN_EXPIRED | REFRESH_TOKEN_REUSED | INVALID_REFRESH_TOKEN`.
- `POST /api/auth/logout`
  - Revokes token family in DB and clears `br_refresh_token` cookie.
  - Response `200`: `{ success: true, data: { message: "Signed out successfully." } }`.
- `GET /api/auth/me` (Protected: Bearer JWT)
  - Response `200`: `{ success: true, data: { user } }`.

## Dashboard (`/api/dashboard`)
- `GET /api/dashboard/summary` (Protected: Bearer JWT + `dashboard:view`)
  - Returns live DB counts (`foundation`: `totalUsers`, `activeUsers`, `totalRoles`), real `activeClients` count from `ServiceUser` (`status = 'ACTIVE'`), recent authentication activity, and `module_pending` states for unimplemented business modules.

## Service User Management (`/api/service-users`)
All endpoints require `authenticate`. All write endpoints (`POST`, `PATCH`) enforce `rejectDemoWrites` (`403 DEMO_READ_ONLY` for demo accounts).
- `GET /api/service-users` (`service_users:view`) — Paginated list (`page`, `limit`, `search`, `status`).
- `GET /api/service-users/:id` (`service_users:view`) — Full service user profile with `createdBy`/`updatedBy` summary.
- `POST /api/service-users` (`service_users:create`) — Create service user (`201`, `409 DUPLICATE_REFERENCE_CODE` on duplicate `referenceCode`).
- `PATCH /api/service-users/:id` (`service_users:edit`) — Update profile/contact/address/emergency contact fields.
- `PATCH /api/service-users/:id/status` (`service_users:archive`) — Update status (`ACTIVE`, `INACTIVE`, `ARCHIVED`) and manage `archivedAt`.

## User Management (`/api/users`) — Protected: `users:manage`
- `GET /api/users` — List all users (omits `passwordHash`).
- `POST /api/users` — Create user with bcrypt-hashed password (12+ chars, upper/lower/number) and assigned `roleId`.
- `PATCH /api/users/:id` — Update `firstName`, `lastName`, `roleId`, or `isActive` (blocks self-deactivation and self-role-change).

## Role & Permission Management (`/api/roles`) — Protected: `roles:manage`
- `GET /api/roles` — List roles with assigned permissions and user counts.
- `GET /api/roles/permissions` — List all permission keys.
- `POST /api/roles` — Create a custom role with permission keys.
- `PUT /api/roles/:id/permissions` — Replace a role's assigned permissions.
