# Codebase Structure

**Analysis Date:** 2026-12-12

## Directory Layout

```text
healthcare/
├── .agent/                 # GSD agent workflows, skills, and templates
├── .planning/              # GSD planning and codebase analysis documents
│   └── codebase/           # Generated architecture and structure docs
├── backend/                # Express.js REST API and Prisma ORM layer
│   ├── prisma/             # Prisma schema, migrations, seed, and backfill scripts
│   ├── src/                # Backend application source code (ES modules)
│   │   ├── config/         # Environment validation and Prisma client singleton
│   │   ├── controllers/    # Express request/response handlers (18 domains)
│   │   ├── middleware/     # Auth/RBAC, Zod validation, and error handling
│   │   ├── modules/        # Legacy placeholder README (unused)
│   │   ├── routes/         # Express routers and route aggregator
│   │   ├── services/       # Business logic and Prisma data access (18 domains)
│   │   ├── utils/          # Shared helpers (AppError, JWT, cookies, access scoping)
│   │   └── validators/     # Zod request validation schemas
│   └── tests/              # Node built-in test runner API integration tests
├── docs/                   # Project specifications, schema designs, and test reports
├── frontend/               # React 19 + Vite + Tailwind CSS SPA
│   ├── src/                # Frontend application source code
│   │   ├── assets/         # Static assets
│   │   ├── components/     # Reusable auth, form, table, common, and UI components
│   │   ├── context/        # React Context providers (AuthContext, LayoutContext)
│   │   ├── hooks/          # Custom hooks (useAuth, useLayout)
│   │   ├── layouts/        # Shell layout (AppLayout, Header, Sidebar)
│   │   ├── modules/        # Feature pages grouped by domain (18 folders)
│   │   ├── routes/         # Central React Router v7 configuration
│   │   ├── services/       # Fetch API client and domain service modules
│   │   └── utils/          # Navigation config, className merge, form error helpers
│   └── tests/              # Frontend unit tests (navigation)
├── health.sql              # SQL database dump/reference script
└── README.md               # Repository overview and setup instructions
```

## Directory Purposes

**`backend/src/config/`:**
- Purpose: Startup environment parsing and database client lifecycle.
- Contains: Zod env schema validation and singleton `PrismaClient` factory.
- Key files: `backend/src/config/env.js`, `backend/src/config/prisma.js`

**`backend/src/routes/`:**
- Purpose: Maps HTTP paths to middleware chains (auth, RBAC, validation) and controllers.
- Contains: 18 domain router files plus central `/api` mount point.
- Key files: `backend/src/routes/index.js`, `backend/src/routes/authRoutes.js`, `backend/src/routes/serviceUserRoutes.js`

**`backend/src/controllers/`:**
- Purpose: Extracts validated `req.params`, `req.query`, and `req.body`, calls services, and formats `{ success: true, data }` JSON responses.
- Contains: 18 domain controller files wrapped in `asyncHandler`.
- Key files: `backend/src/controllers/authController.js`, `backend/src/controllers/serviceUserController.js`, `backend/src/controllers/dashboardController.js`

**`backend/src/services/`:**
- Purpose: Encapsulates business logic, RBAC/assignment filtering, and Prisma database queries.
- Contains: 18 domain service files.
- Key files: `backend/src/services/authService.js`, `backend/src/services/serviceUserService.js`, `backend/src/services/carePlanService.js`

**`backend/src/validators/`:**
- Purpose: Defines Zod schemas for request `body`, `query`, and `params`.
- Contains: 17 domain validator files and `README.md`.
- Key files: `backend/src/validators/authValidators.js`, `backend/src/validators/serviceUserValidators.js`

**`backend/src/middleware/`:**
- Purpose: Cross-cutting Express request processing.
- Contains: Authentication/RBAC/demo-mode guards, Zod validation wrapper, and centralized error formatter.
- Key files: `backend/src/middleware/auth.js`, `backend/src/middleware/validate.js`, `backend/src/middleware/errorHandler.js`

**`backend/src/utils/`:**
- Purpose: Shared backend utilities and domain access helpers.
- Contains: Error class, async wrapper, JWT/cookie helpers, demo account detection, staff linking, assignment scoping.
- Key files: `backend/src/utils/AppError.js`, `backend/src/utils/asyncHandler.js`, `backend/src/utils/jwt.js`, `backend/src/utils/assignmentAccess.js`

**`backend/prisma/`:**
- Purpose: Database schema, migration history, and seed/backfill scripts.
- Contains: Prisma schema, 8 SQL migration folders, seed script, assignment backfill script.
- Key files: `backend/prisma/schema.prisma`, `backend/prisma/seed.js`, `backend/prisma/backfillAssignments.js`

**`frontend/src/modules/`:**
- Purpose: Domain-grouped React page components (list, detail, and form views).
- Contains: 18 domain folders (`actionPlans`, `admin`, `audits`, `auth`, `carePlans`, `compliance`, `dailyCareNotes`, `dashboard`, `hr`, `medications`, `placeholder`, `policies`, `recruitment`, `riskAssessments`, `serviceUsers`, `staff`, `training`).
- Key files: `frontend/src/modules/dashboard/DashboardPage.jsx`, `frontend/src/modules/auth/LoginPage.jsx`, `frontend/src/modules/serviceUsers/ServiceUsersListPage.jsx`

**`frontend/src/components/`:**
- Purpose: Shared UI and structural components.
- Contains: `auth/` (`ProtectedRoute.jsx`, `PermissionRoute.jsx`), `common/` (`PageHeader.jsx`, `PlaceholderBanner.jsx`), `forms/` (`FormField.jsx`), `tables/` (`ResponsiveTable.jsx`), `ui/` (Radix/Tailwind primitives).
- Key files: `frontend/src/components/auth/ProtectedRoute.jsx`, `frontend/src/components/auth/PermissionRoute.jsx`, `frontend/src/components/tables/ResponsiveTable.jsx`

**`frontend/src/services/`:**
- Purpose: HTTP transport client and domain API wrappers.
- Contains: `apiClient.js` and 18 domain service modules.
- Key files: `frontend/src/services/apiClient.js`, `frontend/src/services/authService.js`

**`frontend/src/context/` & `frontend/src/hooks/`:**
- Purpose: Global React state providers and consumer hooks.
- Contains: Auth state (`AuthContext.jsx`, `useAuth.js`) and layout state (`LayoutContext.jsx`, `useLayout.js`).
- Key files: `frontend/src/context/AuthContext.jsx`, `frontend/src/context/LayoutContext.jsx`

**`frontend/src/layouts/`:**
- Purpose: Authenticated application chrome.
- Contains: `AppLayout.jsx`, `Header.jsx`, `Sidebar.jsx`.
- Key files: `frontend/src/layouts/AppLayout.jsx`, `frontend/src/layouts/Sidebar.jsx`

## Key File Locations

**Entry Points:**
- `backend/src/server.js`: Backend HTTP server bootstrap and graceful shutdown
- `backend/src/app.js`: Express app middleware and `/api` route mounting
- `frontend/src/main.jsx`: React DOM mount point
- `frontend/src/App.jsx`: Root provider tree (`BrowserRouter`, `AuthProvider`, `LayoutProvider`)
- `frontend/src/routes/AppRoutes.jsx`: Frontend route table and permission guards

**Configuration:**
- `backend/package.json`: Backend dependencies and npm scripts (`dev`, `start`, `test`, `prisma:*`)
- `backend/src/config/env.js`: Environment variable schema validation (reads `backend/.env`)
- `backend/prisma/schema.prisma`: PostgreSQL data model and Prisma client generator
- `frontend/package.json`: Frontend dependencies and Vite scripts (`dev`, `build`, `preview`, `test`)
- `frontend/vite.config.js`: Vite React plugin, `@` alias, and `/api` dev proxy to `http://localhost:5000`
- `frontend/jsconfig.json`: `@/*` path alias mapping to `./src/*`
- `frontend/tailwind.config.js`: Tailwind CSS theme and utility configuration
- `frontend/components.json`: shadcn/ui component generator configuration

**Core Logic:**
- `backend/src/routes/index.js`: Central `/api` router registry
- `backend/src/middleware/auth.js`: JWT authentication, RBAC permission checks, and demo write blocking
- `frontend/src/services/apiClient.js`: In-memory access token management and automatic refresh retry
- `frontend/src/utils/navigation.js`: Sidebar menu definitions and permission mappings

**Testing:**
- `backend/tests/*.test.js`: 11 Node test runner integration/unit suites (e.g., `auth.test.js`, `serviceUsers.test.js`, `carePlans.test.js`, `phase4To8.test.js`)
- `frontend/tests/navigation.test.js`: Navigation configuration unit tests

## Naming Conventions

**Files:**
- Backend layers: camelCase with layer suffix — `<domain>Routes.js`, `<domain>Controller.js`, `<domain>Service.js`, `<domain>Validators.js` (e.g., `backend/src/services/carePlanService.js`)
- Frontend pages: PascalCase with view suffix — `<Domain>ListPage.jsx`, `<Domain>DetailPage.jsx`, `<Domain>FormPage.jsx` (e.g., `frontend/src/modules/carePlans/CarePlanDetailPage.jsx`)
- Frontend UI primitives: kebab-case `.jsx` in `frontend/src/components/ui/` (e.g., `password-input.jsx`)
- Frontend services/hooks/utils: camelCase `.js` (e.g., `frontend/src/hooks/useAuth.js`, `frontend/src/services/carePlanService.js`)

**Directories:**
- Backend directories: lowercase plural (`controllers/`, `routes/`, `services/`, `validators/`, `middleware/`, `utils/`, `tests/`)
- Frontend module directories: camelCase domain names (`carePlans/`, `dailyCareNotes/`, `riskAssessments/`, `serviceUsers/`, `actionPlans/`)

## Where to Add New Code

**New Feature (Full-Stack Domain):**
- Backend schema: `backend/prisma/schema.prisma` (followed by `prisma migrate dev`)
- Backend API: `backend/src/validators/<domain>Validators.js`, `backend/src/services/<domain>Service.js`, `backend/src/controllers/<domain>Controller.js`, `backend/src/routes/<domain>Routes.js`, registered in `backend/src/routes/index.js`
- Backend tests: `backend/tests/<domain>.test.js`
- Frontend API service: `frontend/src/services/<domain>Service.js`
- Frontend pages: `frontend/src/modules/<domain>/<Domain>ListPage.jsx` (and Detail/Form pages), wired into `frontend/src/routes/AppRoutes.jsx` and `frontend/src/utils/navigation.js`

**New UI Component:**
- Domain-specific component: `frontend/src/modules/<domain>/`
- Shared primitive or layout component: `frontend/src/components/ui/` or `frontend/src/components/common/`

**Utilities:**
- Backend shared helpers: `backend/src/utils/`
- Frontend shared helpers: `frontend/src/utils/`

## Special Directories

**`frontend/dist/`:**
- Purpose: Production Vite build output
- Generated: Yes (`npm run build`)
- Committed: No

**`backend/node_modules/` & `frontend/node_modules/`:**
- Purpose: Installed npm dependencies
- Generated: Yes (`npm install`)
- Committed: No

**`backend/.env` & `frontend/.env`:**
- Purpose: Local environment configuration files (secrets and URLs not read or documented)
- Generated: No
- Committed: No

---

*Structure analysis: 2026-12-12*
