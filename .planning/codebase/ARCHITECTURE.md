<!-- refreshed: 2026-12-12 -->
# Architecture

**Analysis Date:** 2026-12-12

## System Overview

```text
┌─────────────────────────────────────────────────────────────┐
│                   Frontend SPA (React + Vite)               │
├──────────────────┬──────────────────┬───────────────────────┤
│   Route Guards   │   Page Modules   │   Context & Hooks     │
│  `frontend/src/  │  `frontend/src/  │  `frontend/src/       │
│  routes/`        │  modules/`       │  context/`            │
└────────┬─────────┴────────┬─────────┴──────────┬────────────┘
         │                  │                     │
         ▼                  ▼                     ▼
┌─────────────────────────────────────────────────────────────┐
│             Frontend API Client & Services                  │
│         `frontend/src/services/apiClient.js`                │
└───────────────────────────┬─────────────────────────────────┘
                            │ HTTP/JSON (/api/* + cookies)
                            ▼
┌─────────────────────────────────────────────────────────────┐
│              Backend REST API (Express.js)                  │
├──────────────────┬──────────────────┬───────────────────────┤
│  Middleware      │  Routes &        │  Controllers &        │
│  (Auth/RBAC/Zod) │  Validators      │  Services             │
│  `backend/src/   │  `backend/src/   │  `backend/src/        │
│  middleware/`    │  routes/`        │  services/`           │
└────────┬─────────┴────────┬─────────┴──────────┬────────────┘
         │                  │                     │
         ▼                  ▼                     ▼
┌─────────────────────────────────────────────────────────────┐
│              Database Layer (Prisma ORM)                    │
│  `backend/src/config/prisma.js` & `backend/prisma/schema.prisma` │
└─────────────────────────────────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────┐
│                   PostgreSQL Database                       │
└─────────────────────────────────────────────────────────────┘
```

## Component Responsibilities

| Component | Responsibility | File |
|-----------|----------------|------|
| Backend Server Entry | Boots HTTP server on `env.PORT` and handles `SIGINT`/`SIGTERM` graceful Prisma disconnect | `backend/src/server.js` |
| Express App Pipeline | Configures `helmet`, `cors`, `cookie-parser`, JSON/urlencoded parsers, `morgan`, `/api` router, and error handlers | `backend/src/app.js` |
| API Route Aggregator | Mounts 18 domain routers under `/api/*` | `backend/src/routes/index.js` |
| Auth & RBAC Middleware | Verifies Bearer JWT access tokens, loads user + role permissions, enforces `requirePermissions`, blocks demo writes | `backend/src/middleware/auth.js` |
| Request Validation Middleware | Parses `req.body`, `req.query`, and `req.params` with Zod schemas | `backend/src/middleware/validate.js` |
| Error Handling Middleware | Maps `AppError`, `ZodError`, Prisma `P2002`/`P2025`, and JSON syntax errors into uniform JSON error envelopes | `backend/src/middleware/errorHandler.js` |
| Prisma Client Singleton | Lazily initializes and disconnects a shared `PrismaClient` instance when `DATABASE_URL` is configured | `backend/src/config/prisma.js` |
| Frontend App Root | Wraps `AppRoutes` in `BrowserRouter`, `AuthProvider`, and `LayoutProvider` | `frontend/src/App.jsx` |
| Frontend Route Table | Defines public `/login`, protected `AppLayout` shell, permission-gated domain routes, and placeholder routes | `frontend/src/routes/AppRoutes.jsx` |
| Auth Context | Restores session on mount via refresh cookie, manages user state, `login`/`loginDemo`/`logout`, and `hasPermission` | `frontend/src/context/AuthContext.jsx` |
| Frontend API Client | Injects in-memory Bearer token, sends `credentials: 'include'`, deduplicates concurrent 401 token refreshes | `frontend/src/services/apiClient.js` |

## Pattern Overview

**Overall:** Decoupled Client-Server Monorepo with Layered Backend MVC+Service Architecture and Modular Feature-Based React SPA

**Key Characteristics:**
- **Strict Backend Layering:** Requests flow through `routes` (auth + RBAC + Zod validation) -> `controllers` (async HTTP extraction/response) -> `services` (business logic + Prisma queries).
- **Cookie-Backed Refresh + In-Memory Access Token:** Access tokens live only in JavaScript memory (`frontend/src/services/apiClient.js`), while refresh tokens use HTTP-only cookies (`/api/auth/refresh`), preventing XSS token theft from `localStorage`.
- **Permission-Driven UI & API:** Both backend routes (`requirePermissions`) and frontend routes/menus (`PermissionRoute` + `MAIN_SIDEBAR_MENUS` in `frontend/src/utils/navigation.js`) gate access via fine-grained `resource:action` permission keys.
- **Read-Only Demo Mode:** Demo accounts are flagged at authentication time (`isDemo`) and enforced server-side via `rejectDemoWrites` (`backend/src/middleware/auth.js`) and visually indicated in `AppLayout` (`frontend/src/layouts/AppLayout.jsx`).

## Layers

**Presentation / SPA Layer:**
- Purpose: Renders responsive care management UI, enforces client-side route/permission guards, and manages UI/auth state.
- Location: `frontend/src/modules/`, `frontend/src/layouts/`, `frontend/src/components/`
- Contains: Feature pages (List, Detail, Form), shadcn-style UI primitives (`frontend/src/components/ui/`), `AppLayout`, `ProtectedRoute`, `PermissionRoute`.
- Depends on: `frontend/src/context/`, `frontend/src/hooks/`, `frontend/src/services/`.
- Used by: End users via browser.

**Frontend Service & Transport Layer:**
- Purpose: Encapsulates all HTTP communication with `/api/*`, token storage, and automatic 401 refresh retry.
- Location: `frontend/src/services/`
- Contains: `apiClient.js` and 18 domain service modules (e.g., `serviceUserService.js`, `carePlanService.js`, `authService.js`).
- Depends on: Browser `fetch` API and Vite `/api` proxy (dev) or `VITE_API_BASE_URL`.
- Used by: `frontend/src/context/AuthContext.jsx` and `frontend/src/modules/*`.

**Backend Routing & Middleware Layer:**
- Purpose: Defines REST endpoints, authenticates JWTs, enforces RBAC permissions and demo read-only mode, and validates inputs with Zod.
- Location: `backend/src/routes/`, `backend/src/middleware/`, `backend/src/validators/`
- Contains: Domain route files, `auth.js`, `validate.js`, `errorHandler.js`, and Zod schemas.
- Depends on: `backend/src/controllers/`, `backend/src/utils/AppError.js`, `backend/src/utils/jwt.js`.
- Used by: `backend/src/app.js`.

**Backend Controller Layer:**
- Purpose: Bridges Express `req`/`res` with domain services using `asyncHandler` and standardizes `{ success: true, data }` responses.
- Location: `backend/src/controllers/`
- Contains: 18 controller files mapping 1:1 with route files.
- Depends on: `backend/src/services/`, `backend/src/config/prisma.js`, `backend/src/utils/asyncHandler.js`.
- Used by: `backend/src/routes/`.

**Backend Service & Data Access Layer:**
- Purpose: Implements business rules, pagination, assignment-based access scoping, and Prisma ORM queries.
- Location: `backend/src/services/`, `backend/src/utils/`
- Contains: 18 service files, `assignmentAccess.js`, `staffLinking.js`, `demoAccounts.js`.
- Depends on: `@prisma/client` (`prisma`), `backend/src/utils/AppError.js`.
- Used by: `backend/src/controllers/`.

## Data Flow

### Primary Request Path (Authenticated API Call)

1. A React page module calls a domain service function (e.g., `frontend/src/services/serviceUserService.js`), which delegates to `apiGet`/`apiPost`/`apiPatch` in `frontend/src/services/apiClient.js`.
2. `apiRequest` attaches `Authorization: Bearer <inMemoryAccessToken>` and `credentials: 'include'`, sending the request to `/api/...`.
3. Express (`backend/src/app.js`) runs `helmet`, `cors`, `cookieParser`, `express.json`, and routes `/api` to `backend/src/routes/index.js`.
4. The domain router (e.g., `backend/src/routes/serviceUserRoutes.js`) runs `authenticate`, `rejectDemoWrites`, `requirePermissions(...)`, and `validateRequest(...)`.
5. The controller (`backend/src/controllers/serviceUserController.js`) resolves `prisma` (`req.app.locals.prisma || getPrismaClient()`), invokes the service (`backend/src/services/serviceUserService.js`), and returns `{ success: true, data }`.
6. If the access token is expired (`401` with `error.code === 'TOKEN_EXPIRED'`), `apiClient.js` calls `POST /api/auth/refresh` once (deduplicated via `refreshPromise`), updates the in-memory token, and retries the original request.

### Session Restoration Flow (Frontend Boot)

1. `frontend/src/main.jsx` mounts `App` (`frontend/src/App.jsx`), initializing `AuthProvider` (`frontend/src/context/AuthContext.jsx`).
2. On mount, `AuthContext` calls `authService.refreshSession()` (`POST /api/auth/refresh` with HTTP-only cookie).
3. If valid, `setAccessToken` stores the new access token in memory and `setUser` populates the user and `permissions` array; otherwise `clearSession()` resets state and `ProtectedRoute` redirects to `/login`.

**State Management:**
- **Frontend:** React Context (`AuthContext` for session/user/permissions, `LayoutContext` for sidebar collapse and mobile drawer state) plus component-local `useState`/`useEffect` for fetched data and forms. No external state library (Redux/Zustand) is used.
- **Backend:** Stateless per-request JWT authentication; database state persisted in PostgreSQL via Prisma (`backend/prisma/schema.prisma`).

## Key Abstractions

**Standardized API Envelope & `AppError`:**
- Purpose: Ensures every API success and failure response follows a predictable `{ success, data }` or `{ success: false, error: { code, message, details? } }` contract.
- Examples: `backend/src/utils/AppError.js`, `backend/src/middleware/errorHandler.js`
- Pattern: Services throw `AppError(message, statusCode, code, details)`; controllers wrap handlers in `backend/src/utils/asyncHandler.js` so errors bubble to `errorHandler`.

**Testable Prisma Injection (`req.app.locals.prisma`):**
- Purpose: Allows integration tests to inject a mock or isolated Prisma client without mutating module-level singletons.
- Examples: `backend/src/middleware/auth.js`, `backend/src/controllers/serviceUserController.js`
- Pattern: `const prisma = req.app.locals.prisma || getPrismaClient();`

**Permission-Gated Routing & Navigation:**
- Purpose: Keeps sidebar visibility and route access synchronized to RBAC permission keys.
- Examples: `frontend/src/components/auth/PermissionRoute.jsx`, `frontend/src/utils/navigation.js`, `backend/src/middleware/auth.js`
- Pattern: Declarative `permission` or `anyOf` props on `PermissionRoute` mirror `requirePermissions(...)` on Express routes.

## Entry Points

**Backend HTTP Server:**
- Location: `backend/src/server.js`
- Triggers: `npm run dev` (`node --watch src/server.js`) or `npm start` (`node src/server.js`)
- Responsibilities: Imports `app` from `backend/src/app.js`, binds to `env.PORT`, and registers `SIGINT`/`SIGTERM` handlers to close the server and disconnect Prisma.

**Backend Express Application:**
- Location: `backend/src/app.js`
- Triggers: Imported by `backend/src/server.js` and backend test suites (`backend/tests/*.test.js`).
- Responsibilities: Configures security/parsing middleware, root `GET /` metadata endpoint, `/api` router mount, and 404/error middleware.

**Frontend SPA Entry:**
- Location: `frontend/src/main.jsx` -> `frontend/src/App.jsx`
- Triggers: `index.html` script module load via Vite (`npm run dev` / `npm run build`).
- Responsibilities: Mounts React 19 `StrictMode` root, wraps `AppRoutes` in `BrowserRouter`, `AuthProvider`, and `LayoutProvider`.

## Architectural Constraints

- **Threading:** Single-threaded Node.js event loop on the backend (ES modules `"type": "module"`).
- **Global state:** Module-level singletons exist for `prismaInstance` (`backend/src/config/prisma.js`), `env` (`backend/src/config/env.js`), and `inMemoryAccessToken` / `refreshPromise` / `onUnauthorizedCallback` (`frontend/src/services/apiClient.js`).
- **Circular imports:** None observed; dependencies flow strictly downward (`routes` -> `controllers` -> `services` -> `config`/`utils`) on the backend and (`modules` -> `services`/`hooks`/`components` -> `context`) on the frontend.
- **Database optionality at boot:** `getPrismaClient()` (`backend/src/config/prisma.js`) returns `null` if `DATABASE_URL` is unset so `/api/health` can still boot, while domain services throw `503 DATABASE_UNAVAILABLE`.

## Anti-Patterns

### Unused `backend/src/modules/` Placeholder Directory

**What happens:** `backend/src/modules/README.md` describes housing domain-specific modules in `backend/src/modules/`, but all 18 implemented domains are organized horizontally across `routes/`, `controllers/`, `services/`, and `validators/`.
**Why it's wrong:** New contributors may be confused about whether to add vertical slices in `modules/` or horizontal files in `routes/`/`controllers/`/`services/`.
**Do this instead:** Follow the established horizontal pattern (`backend/src/routes/`, `backend/src/controllers/`, `backend/src/services/`, `backend/src/validators/`) or remove the outdated `backend/src/modules/README.md`.

### Monolithic Route File (`AppRoutes.jsx`)

**What happens:** `frontend/src/routes/AppRoutes.jsx` (495 lines) eagerly imports all 40+ page components and defines every route in a single file without `React.lazy` code-splitting.
**Why it's wrong:** Increases initial bundle size and creates a single large file that must be edited for every route change.
**Do this instead:** Consider lazy-loading module pages with `React.lazy` / `Suspense` or splitting route definitions by domain as the application grows.

## Error Handling

**Strategy:** Centralized Express error middleware on the backend (`backend/src/middleware/errorHandler.js`) paired with structured `Error` objects thrown by `frontend/src/services/apiClient.js`.

**Patterns:**
- Backend services throw `AppError(message, statusCode, code, details)` (`backend/src/utils/AppError.js`).
- Backend controllers wrap async handlers with `asyncHandler` (`backend/src/utils/asyncHandler.js`) to forward rejections to `next(err)`.
- `errorHandler` translates `ZodError` to `400 VALIDATION_ERROR`, Prisma `P2002` to `409 UNIQUE_CONSTRAINT_VIOLATION`, and `P2025` to `404 RECORD_NOT_FOUND`.
- Frontend `apiRequest` attaches `error.status`, `error.code`, and `error.details` to thrown `Error` instances, which form pages map to field errors via `frontend/src/utils/formErrors.js`.

## Cross-Cutting Concerns

**Logging:** HTTP request logging via `morgan` (`dev` or `combined` when `NODE_ENV !== 'test'`) in `backend/src/app.js`; errors logged to `console.error` in `backend/src/middleware/errorHandler.js` outside `test` mode.
**Validation:** Zod schemas in `backend/src/validators/*` executed by `validateRequest` (`backend/src/middleware/validate.js`), plus Zod validation of environment variables at startup in `backend/src/config/env.js`.
**Authentication:** JWT access tokens (Bearer header) and HTTP-only refresh cookies (`backend/src/utils/jwt.js`, `backend/src/utils/cookies.js`), verified by `authenticate` and `requirePermissions` (`backend/src/middleware/auth.js`).

---

*Architecture analysis: 2026-12-12*
