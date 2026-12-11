# Testing Strategy (Phase 2)

## Automated Tests

- **Backend (`backend/tests/health.test.js` & `backend/tests/auth.test.js`):** Uses Node.js built-in `node --test` runner (8 tests across 2 suites):
  - Health endpoint (`GET /api/health`), `404 ROUTE_NOT_FOUND`, `400 INVALID_JSON`.
  - Invalid password & unknown email rejection (`401 INVALID_CREDENTIALS`).
  - Valid login with `HttpOnly` refresh cookie and `passwordHash` omission.
  - Unauthenticated access (`401 UNAUTHORIZED`) and expired access token (`401 TOKEN_EXPIRED`).
  - RBAC enforcement (`403 FORBIDDEN` vs `200 OK`) and user privacy.
  - Refresh token rotation, replay/reuse detection (`401 REFRESH_TOKEN_REUSED` revoking token family), and logout revocation.
  - *Note:* Until a live PostgreSQL instance is configured, `auth.test.js` runs against an in-memory Prisma test double injected via `app.locals.prisma`.
- **Frontend Build:** `npm run build` (`vite build`) verifies JSX compilation, routing, and Tailwind CSS bundling.
- **Prisma Validation:** `npx prisma validate` verifies schema syntax, indexes, and relations.
