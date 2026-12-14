# Security Audit Report (Post-Phase 9 & Phase 10)

**Scope:** Static inspection of `backend/src/app.js`, `backend/src/config/env.js`, `backend/src/middleware/auth.js`, `backend/src/middleware/errorHandler.js`, `backend/src/utils/jwt.js`, `backend/src/utils/cookies.js`, `backend/src/utils/demoAccounts.js`, `backend/src/routes/*.js`, `backend/src/services/*.js`, and `backend/prisma/seed.js`.  
**Note:** `.env` files were NOT read and no secrets were exposed.

---

## 1. Security Controls Verified in Code

- **HTTP Hardening & Rate Limiting:** `backend/src/app.js:13-39` configures `trust proxy`, `helmet()`, `cors` with `credentials: true`, `1mb` JSON/urlencoded body limits, and global `/api` rate limiting (`300` req / 15 min). `backend/src/routes/authRoutes.js:10-42` applies stricter rate limits on `/login` & `/demo-login` (`10` / 15 min) and `/refresh` (`30` / 15 min).
- **Cookie Security:** `backend/src/utils/cookies.js:5-14` sets `httpOnly: true`, `secure: isProd`, `sameSite: isProd ? 'strict' : 'lax'`, `path: '/api/auth'` on `br_refresh_token`.
- **JWT Verification & Rotation:** `backend/src/utils/jwt.js:20-52` enforces `issuer` and `audience` on both access and refresh tokens, and `backend/src/services/authService.js:228-293` implements refresh token rotation with atomic `revokedAt: null` CAS and family-wide reuse revocation.
- **Live DB Auth & Permission Checks:** `backend/src/middleware/auth.js:37-93` loads `user.isActive` and `role.permissions` from PostgreSQL on every authenticated request, so deactivated users and revoked permissions take effect immediately.
- **Demo Read-Only Enforcement:** `rejectDemoWrites` (`backend/src/middleware/auth.js:127-138`) is mounted on all 15 authenticated module routers (`backend/src/routes/*.js`).
- **Last-Admin & System-Role Protections:** `backend/src/services/userService.js:77-125` blocks self-deactivation, self-role-change, and deactivating/demoting the last active `ADMIN`. `backend/src/services/roleService.js:107-116` prevents removing `roles:manage` or `users:manage` from system roles.
- **Error Handling:** `backend/src/middleware/errorHandler.js:54-64` omits stack traces outside `development`.
- **Resolved in Wave 1 — `[SEC-01]` (`AUDIT-004`) Dashboard MAR Permission Gating:** `backend/src/services/dashboardService.js:25-28` now checks `medication_records:view`, `medication_records:administer`, and `service_users:view`, and removes the hardcoded `actor?.role?.name === 'CARE_WORKER'` bypass.
- **Resolved in Wave 1 — `[SEC-02]` (`AUDIT-008`) Production JWT Secret Length:** `backend/src/config/env.js:43-46` now enforces `JWT_ACCESS_SECRET.length >= 32` and `JWT_REFRESH_SECRET.length >= 32` when `NODE_ENV === 'production'` (non-production schema at `env.js:11-12` retains `.min(16).optional()`).

---

## 2. Active Security Findings

### [SEC-03] Redundant `permissions` Claim Embedded in Access JWT Payload (LOW)
- **Location:** `backend/src/services/authService.js:40-46`, `backend/src/middleware/auth.js:37-93`
- **Root Cause:** `buildAccessTokenForUser` (`authService.js:40-46`) embeds the full `permissions` array inside the signed JWT access token, even though `authenticate` (`auth.js:37-74`) ignores `decoded.permissions` and fetches fresh permissions from PostgreSQL on every request.
- **Impact:** Unnecessarily bloats `Authorization: Bearer` header size on every API call and exposes the user's complete RBAC permission list in the base64-encoded JWT payload to any client-side script or intermediary inspecting the token.
- **Remediation:** Remove `permissions` from `buildAccessTokenForUser` (keep only `sub` and optionally `role`).

### [SEC-04] `RefreshToken` Table Unbounded Growth / Lack of Token Pruning (LOW)
- **Location:** `backend/src/services/authService.js:48-93, 257-289, 306-323`
- **Root Cause:** Revoked and expired refresh tokens are never deleted from `refresh_tokens`.
- **Impact:** Long-term storage growth and potential degradation of auth query latency.
- **Remediation:** Periodically purge expired/revoked `RefreshToken` rows.

### [SEC-05] `NODE_ENV=production` Guard Not Enforced for `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` in Non-Production Tests (INFO)
- **Location:** `backend/src/config/env.js:38-47`, `backend/src/utils/jwt.js:6-18`
- **Observation:** `env.js` enforces secret presence and distinctness when `NODE_ENV === 'production'`, while `jwt.js` throws `500 SERVER_CONFIG_ERROR` if secrets are missing at runtime in non-production environments. This is safe, though startup validation in `development` would fail faster.
