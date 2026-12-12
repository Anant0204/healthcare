# Coding Conventions

**Analysis Date:** 2026-12-12

## Naming Patterns

**Files:**
- Backend modules use `camelCase` with role suffixes: `*Controller.js` (`backend/src/controllers/carePlanController.js`), `*Service.js` (`backend/src/services/carePlanService.js`), `*Routes.js` (`backend/src/routes/carePlanRoutes.js`), and `*Validators.js` (`backend/src/validators/carePlanValidators.js`).
- Backend utility classes use `PascalCase` (`backend/src/utils/AppError.js`), while helper modules use `camelCase` (`backend/src/utils/asyncHandler.js`, `backend/src/utils/assignmentAccess.js`).
- Frontend pages, layouts, contexts, and composite components use `PascalCase.jsx` (`frontend/src/modules/carePlans/CarePlansListPage.jsx`, `frontend/src/components/forms/FormField.jsx`, `frontend/src/context/AuthContext.jsx`).
- Frontend shadcn-style base primitives in `frontend/src/components/ui/` use `lowercase` or `kebab-case` (`frontend/src/components/ui/button.jsx`, `frontend/src/components/ui/password-input.jsx`).
- Frontend hooks use `use*.js` (`frontend/src/hooks/useAuth.js`), and API service/utility modules use `camelCase.js` (`frontend/src/services/apiClient.js`, `frontend/src/utils/formErrors.js`).

**Functions:**
- Functions and methods use `camelCase` throughout (`validateRequest`, `asyncHandler`, `authenticate`, `requirePermissions`, `extractFieldErrors`, `apiRequest`).
- Backend controller exports are prefixed by HTTP verb (`getCarePlans`, `postCarePlan`, `patchCarePlan`, `patchCarePlanStatus`), while service exports use domain action verbs (`listCarePlans`, `getCarePlanById`, `createCarePlan`, `updateCarePlan`, `addCarePlanReview`).
- Frontend service functions use `fetch*`, `create*`, `update*`, and `add*` (`fetchCarePlans`, `createCarePlan`, `updateCarePlan`).
- React components use `PascalCase` named function exports (`export function CarePlansListPage()`, `export function FormField()`).

**Variables:**
- Local variables, React state, and parameters use `camelCase` (`inMemoryAccessToken`, `activeServiceUserIds`, `statusFilter`).
- Module-level constants, Prisma `select` projections, regexes, transition maps, and navigation definitions use `SCREAMING_SNAKE_CASE` (`USER_PUBLIC_NAME_SELECT`, `CARE_PLAN_LIST_SELECT`, `ALLOWED_STATUS_TRANSITIONS`, `PLAN_REF_REGEX`, `MAIN_SIDEBAR_MENUS`, `API_BASE_URL`).
- Intentionally unused Express/callback parameters are prefixed with an underscore (`_req`, `_res`, `_next`).

**Types:**
- Both `backend` and `frontend` use pure JavaScript ES modules (`"type": "module"` in `backend/package.json` and `frontend/package.json`) without TypeScript.
- JSDoc `@param` annotations are used selectively on shared middleware and utilities (`backend/src/middleware/validate.js`, `backend/src/middleware/auth.js`, `backend/src/utils/AppError.js`).
- Zod validation schemas are named `*Schema` in `camelCase` (`listCarePlansQuerySchema`, `createCarePlanSchema`, `carePlanIdParamSchema`).

## Code Style

**Formatting:**
- No Prettier or `.editorconfig` configuration exists in the repository; formatting is maintained manually.
- Observed style: 2-space indentation, single quotes for JS/JSX strings, semicolons at statement ends, and trailing commas in multiline objects/arrays.

**Linting:**
- No ESLint configuration or lint script is configured in `backend/package.json` or `frontend/package.json`.

## Import Organization

**Order:**
1. Third-party packages (`express`, `zod`, `react`, `react-router-dom`, `lucide-react`, `clsx`).
2. Internal config, middleware, services, hooks, or utilities (`../config/prisma.js`, `../utils/AppError.js`, `@/services/carePlanService`, `@/hooks/useAuth`).
3. UI components or local sibling modules (`@/components/ui/button`, `./apiClient`).

**Path Aliases:**
- Backend uses relative ES module imports with explicit `.js` file extensions (`../utils/AppError.js`, `../services/carePlanService.js`).
- Frontend configures `@/*` -> `./src/*` in `frontend/jsconfig.json` and `frontend/vite.config.js` (e.g., `@/components/forms/FormField`, `@/utils/cn`), while relative imports are used for sibling service files (`./apiClient`) and tests (`../src/utils/navigation.js`).

## Error Handling

**Patterns:**
- Backend errors use `AppError` (`backend/src/utils/AppError.js`) with `statusCode`, `code`, optional `details`, and `isOperational = true`.
- Async controller handlers are wrapped in `asyncHandler` (`backend/src/utils/asyncHandler.js`) so rejected promises forward to Express `errorHandler` (`backend/src/middleware/errorHandler.js`).
- `errorHandler` normalizes `AppError`, `ZodError` (`400 VALIDATION_ERROR` with `[{ path, message }]` details), Prisma `P2002` (`409 UNIQUE_CONSTRAINT_VIOLATION`), Prisma `P2025` (`404 RECORD_NOT_FOUND`), and malformed JSON `SyntaxError` (`400 INVALID_JSON`) into:
  ```js
  {
    success: false,
    error: {
      code,
      message,
      // details included when present; stack included in development for 500s
    },
  }
  ```
- Request validation runs through `validateRequest({ body, query, params })` (`backend/src/middleware/validate.js`), which parses and reassigns sanitized values onto `req` before controllers execute.
- Frontend `apiRequest` (`frontend/src/services/apiClient.js`) throws `Error` instances augmented with `.status`, `.code`, and `.details`, and automatically attempts a single `/auth/refresh` on `401 TOKEN_EXPIRED`.
- Form components map backend `VALIDATION_ERROR` details into field-level messages using `extractFieldErrors` (`frontend/src/utils/formErrors.js`).

## Logging

**Framework:** `morgan` for HTTP access logging in `backend/src/app.js` plus `console.log` / `console.error`.

**Patterns:**
- `morgan` uses `'dev'` format in development and `'combined'` otherwise, and is skipped when `env.NODE_ENV === 'test'` (`backend/src/app.js`).
- `errorHandler` logs `[ISO-timestamp] statusCode code: err.message` via `console.error` only when `env.NODE_ENV !== 'test'` (`backend/src/middleware/errorHandler.js`).
- `backend/src/server.js` logs startup port/environment and graceful shutdown signals (`SIGINT`, `SIGTERM`) via `console.log`.

## Comments

**When to Comment:**
- Inline comments are used sparingly to explain non-obvious business, security, or RBAC rules (e.g., demo read-only enforcement, sidebar menu constraints, test double intent).

**JSDoc/TSDoc:**
- Block `/** ... */` comments document shared middleware, error/async wrappers, and utility helpers (`backend/src/middleware/auth.js`, `backend/src/middleware/validate.js`, `backend/src/utils/asyncHandler.js`, `backend/src/utils/AppError.js`, `frontend/src/utils/formErrors.js`, `frontend/src/utils/navigation.js`).

## Function Design

**Size:** Controllers are thin (typically 4–10 lines per handler) and delegate business logic and Prisma queries to service modules.

**Parameters:** Backend services accept `(payloadOrQuery, actorOrUserId, prisma)` so callers and tests can pass `req.app.locals.prisma || getPrismaClient()`. Frontend service functions accept an options object with defaults (`{ page = 1, limit = 10, ... } = {}`).

**Return Values:** Backend endpoints return `{ success: true, data: ... }`. Frontend service functions unwrap `res.data` (or `res.data.<entity>`) and return the domain payload directly.

## Module Design

**Exports:** Named exports are standard across controllers, services, validators, utilities, and React components (`export const ...`, `export function ...`). Default exports are reserved for Express router files (`backend/src/routes/*.js`), `backend/src/app.js`, and `frontend/src/App.jsx`.

**Barrel Files:** Not used; modules are imported directly by file path.

---

*Convention analysis: 2026-12-12*
