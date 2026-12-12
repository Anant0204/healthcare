# External Integrations

**Analysis Date:** 2026-12-12

## APIs & External Services

**Third-Party SaaS / External APIs:**
- None - The application is self-contained with no external HTTP API integrations, payment gateways, email providers, or cloud SDKs in `backend/src/` or `frontend/src/`.

**Internal API Communication:**
- Beaumont Ridge REST API - Frontend communicates with `/api` using native `fetch` (`frontend/src/services/apiClient.js`) proxied via Vite in development (`frontend/vite.config.js`) or configured via `VITE_API_BASE_URL`.

## Data Storage

**Databases:**
- PostgreSQL
  - Connection: `DATABASE_URL` environment variable (`backend/prisma/schema.prisma`, `backend/src/config/env.js`)
  - Client: `@prisma/client` `^6.5.0` singleton managed in `backend/src/config/prisma.js` (returns `null` if `DATABASE_URL` is unset so health checks can still respond)

**File Storage:**
- None / Local filesystem only - No object storage (e.g., S3, GCS, Azure Blob) or multipart upload library is configured. Document/policy metadata and references are stored in PostgreSQL (`StaffDocument`, `PolicyDocument`, `PolicyVersion` in `backend/prisma/schema.prisma`).

**Caching:**
- None - No Redis or in-memory external cache service; frontend stores the short-lived JWT access token in module memory (`frontend/src/services/apiClient.js`).

## Authentication & Identity

**Auth Provider:**
- Custom JWT + Refresh Token Rotation (`backend/src/services/authService.js`, `backend/src/utils/jwt.js`)
  - Implementation: Passwords hashed with `bcryptjs`; short-lived JWT access tokens (`JWT_ACCESS_EXPIRES_IN`, default `15m`) sent as `Bearer` tokens; opaque/signed refresh tokens (`JWT_REFRESH_EXPIRES_IN`, default `7d`) stored as SHA-256 hashes in PostgreSQL (`RefreshToken` model with `familyId` rotation/revocation) and transmitted via HTTP-only cookies (`cookie-parser`).
  - Optional Demo Login: Controlled by `DEMO_LOGIN_ENABLED` and `DEMO_*_EMAIL` env vars (`backend/src/config/env.js`, `backend/src/utils/demoAccounts.js`).

## Monitoring & Observability

**Error Tracking:**
- None - Errors are handled centrally by `backend/src/middleware/errorHandler.js` and returned as structured JSON responses.

**Logs:**
- HTTP request logging via `morgan` (`dev` format in development, `combined` in production; disabled in `test`) in `backend/src/app.js`
- Standard `console.log` / `console.error` output (`backend/src/server.js`, `backend/src/config/env.js`)
- Prisma `warn`/`error` logging in development and `error` logging in production (`backend/src/config/prisma.js`)

## CI/CD & Deployment

**Hosting:**
- Not configured in repository - No `Dockerfile`, `docker-compose.yml`, `render.yaml`, or `vercel.json` present.

**CI Pipeline:**
- None - No `.github/workflows/` or CI configuration files present.

## Environment Configuration

**Required env vars:**
- `DATABASE_URL` - PostgreSQL connection string (required for database operations and Prisma CLI)
- `JWT_ACCESS_SECRET` - Signing secret for access tokens (required in `production`, min 16 chars)
- `JWT_REFRESH_SECRET` - Signing secret for refresh tokens (required in `production`, min 16 chars, must differ from `JWT_ACCESS_SECRET`)
- `CORS_ORIGIN` - Comma-separated allowed frontend origins (defaults to `http://localhost:5173`)
- `PORT` - Backend HTTP port (defaults to `5000`)
- `NODE_ENV` - `development` | `test` | `production`
- `VITE_API_BASE_URL` - Optional frontend API base URL override (defaults to `/api`)

**Secrets location:**
- Local `.env` files (`backend/.env`, `frontend/.env`), excluded from version control via `.gitignore`.

## Webhooks & Callbacks

**Incoming:**
- None

**Outgoing:**
- None

---

*Integration audit: 2026-12-12*
