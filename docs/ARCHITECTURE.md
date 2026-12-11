# System Architecture

## Overview

Beaumont Ridge uses a single-frontend, single-backend, single-database monolithic modular architecture.

```text
[React + Vite Frontend]  <-- HTTP/JSON + HttpOnly Cookie (/api) -->  [Express.js REST API]  <-- Prisma ORM -->  [PostgreSQL]
```

## Phase 2 Security & Auth Flow

- **Access Token (JWT):** Short-lived (`JWT_ACCESS_EXPIRES_IN`, default `15m`), held in memory on the frontend (`apiClient.js`), sent via `Authorization: Bearer <token>`. Never stored in `localStorage`.
- **Refresh Token (JWT + DB Rotation):** Long-lived (`JWT_REFRESH_EXPIRES_IN`, default `7d`), stored in an `HttpOnly`, `SameSite` cookie scoped to `/api/auth`. Its SHA-256 hash is persisted in PostgreSQL (`refresh_tokens`) with a `familyId`.
- **Replay / Reuse Detection:** Every `/api/auth/refresh` call revokes the presented token and issues a replacement in the same `familyId`. Presenting an already-revoked token revokes the entire token family.
- **RBAC Enforcement:** Backend `authenticate` + `requirePermissions(...keys)` middleware enforce permissions on every protected endpoint. Frontend `AuthContext`, `PermissionRoute`, and `Sidebar` filter UI navigation accordingly.

## Frontend Architecture (`frontend/src/`)

- `context/AuthContext.jsx` & `hooks/useAuth.js`: Centralized authentication state, session restoration via `/api/auth/refresh`, login, logout, and `hasPermission`.
- `components/auth/`: `ProtectedRoute` and `PermissionRoute`.
- `modules/auth/`: `LoginPage` and `AccessDeniedPage`.
- `modules/dashboard/`: `DashboardPage` fetching real foundation metrics and module states from `GET /api/dashboard/summary`.
- `modules/admin/`: `UsersPage` and `RolesPage` for administrator user/role provisioning.
- `modules/placeholder/`: `ModulePlaceholderPage` for the 12 unimplemented business modules.

## Backend Architecture (`backend/src/`)

- `middleware/auth.js`: `authenticate` and `requirePermissions`.
- `services/authService.js`, `userService.js`, `roleService.js`, `dashboardService.js`.
- `controllers/authController.js`, `userController.js`, `roleController.js`, `dashboardController.js`.
- `validators/authValidators.js`, `userValidators.js`, `roleValidators.js`.
- `routes/authRoutes.js`, `userRoutes.js`, `roleRoutes.js`, `dashboardRoutes.js`.
