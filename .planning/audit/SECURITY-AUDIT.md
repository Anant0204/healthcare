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

---

## 2. Remaining & New Security Findings

### [SEC-01] Dashboard `canViewMeds` Permission-Key Mismatch & `CARE_WORKER` Bypass (MEDIUM)
- **Location:** `backend/src/services/dashboardService.js:25-29` vs. `backend/prisma/seed.js:42-45, 130-141`
- **Root Cause:** `dashboardService.js:25-29` computes `canViewMeds` using:
  ```js
  perms.has('medications:view') ||
  perms.has('medications:administer') ||
  perms.has('service_users:view') ||
  actor?.role?.name === 'CARE_WORKER'
  ```
  However, `PERMISSIONS_CATALOG` in `seed.js:42-45` defines `medication_records:view` and `medication_records:administer` (NOT `medications:*`). Furthermore, `CARE_WORKER` (`seed.js:133-140`) intentionally does **not** have `medication_records:view` or `service_users:view`.
- **Impact:**
  1. **Privilege Leak:** `CARE_WORKER` receives `medicationAlertRows` (including `escalationRequired`, `REFUSED`, `OMITTED` MAR events for assigned service users) on `/api/dashboard` despite lacking `medication_records:view`.
  2. **Broken RBAC for Custom Roles:** A custom role granted `medication_records:view` (without `service_users:view`) is denied `canViewMeds` on the dashboard because the code checks the non-existent `medications:view` key.
- **Remediation:** Replace `medications:view` / `medications:administer` with `medication_records:view` / `medication_records:administer` and remove the hardcoded `actor?.role?.name === 'CARE_WORKER'` fallback.

### [SEC-02] Minimum 16-Character JWT Secret Length in `env.js` (MEDIUM)
- **Location:** `backend/src/config/env.js:11-12`
- **Root Cause:** `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` only require `.min(16)` characters.
- **Impact:** For HS256 JWT signing (default in `jsonwebtoken`), 16 characters (128 bits max, often less if ASCII) is below the recommended 256-bit (32+ byte) secret strength, weakening resistance to offline brute-force if a token is captured.
- **Remediation:** Increase `.min(16)` to `.min(32)` (and document high-entropy secret generation for production).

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
