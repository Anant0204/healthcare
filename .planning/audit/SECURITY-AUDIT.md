# Security Audit Report

**Workspace:** `c:\Users\ASUS\Desktop\healthcare`  
**Audit Type:** Static Code & Architecture Inspection (Read-Only; `.env` secrets not read or exposed)  
**Scope:** `backend/src/app.js`, `backend/src/config/env.js`, `backend/src/middleware/*`, `backend/src/routes/*`, `backend/src/services/*`, `backend/src/validators/*`, `backend/src/utils/*`, `backend/package.json`

---

## 1. Security Posture Summary

### Strengths Observed
- **Password Hashing:** `bcryptjs` with cost factor `12` (`backend/src/services/userService.js:51`, `backend/prisma/seed.js:205,265`) and 12-character complexity regex (`backend/src/validators/userValidators.js:3`).
- **Live DB Permission Loading:** `authenticate` (`backend/src/middleware/auth.js:36-90`) re-fetches `user.isActive` and `role.permissions` from PostgreSQL on every request, preventing stale-JWT privilege retention after deactivation or role changes.
- **Refresh Token Handling:** Refresh tokens are stored as SHA-256 hashes (`backend/src/utils/jwt.js:54-56`), delivered in `HttpOnly`, `SameSite=Strict` (prod), `Secure` (prod) cookies scoped to `/api/auth` (`backend/src/utils/cookies.js:5-14`), with token-family reuse detection (`backend/src/services/authService.js:227-233`).
- **Demo Read-Only Guard:** `rejectDemoWrites` (`backend/src/middleware/auth.js:124-135`) is applied to all domain routers (`backend/src/routes/*.js`), blocking non-GET/HEAD/OPTIONS requests from demo accounts.
- **Clinical Worker Isolation:** `assignmentAccess.js` (`getAssignedServiceUserFilter`, `assertAssignedServiceUserAccess`) isolates `CARE_WORKER` access on `DailyCareNote`, `MedicationRecord`, `MedicationAdministration`, `RiskAssessment`, and `CarePlan`.
- **SQL Injection Resistance:** Prisma parameterized queries and tagged template `$queryRaw` / `$executeRaw` are used throughout; no string-interpolated raw SQL was found.

---

## 2. Security Findings

### SEC-01 [CRITICAL] No Rate Limiting on Authentication or API Endpoints
- **Location:** `backend/src/app.js:10-39`, `backend/src/routes/authRoutes.js:9-13`, `backend/package.json:16-27`
- **Root Cause:** Neither `express-rate-limit` nor any other rate-limiting middleware is installed or configured anywhere in the backend.
- **Impact:** `/api/auth/login`, `/api/auth/demo-login`, and `/api/auth/refresh` are completely exposed to unlimited brute-force password guessing, credential stuffing, and token-flooding DoS attacks.
- **Recommended Fix:** Add strict rate limiting (e.g., `express-rate-limit` with IP + email key) on `/api/auth/login` (e.g., 10 attempts / 15 min), `/api/auth/refresh`, and a general `/api/*` rate limiter. Configure `app.set('trust proxy', 1)` in `app.js` when deployed behind a reverse proxy so `req.ip` reflects the real client IP.

### SEC-02 [HIGH] Management Dashboard Exposes Cross-Patient PHI and Staff PII to `CARE_WORKER` Role
- **Location:** `backend/src/routes/dashboardRoutes.js:7-9`, `backend/src/services/dashboardService.js:7-216`, `backend/prisma/seed.js:134`
- **Root Cause:** `dashboardRoutes.js:7` only requires `dashboard:view`, which is granted to `CARE_WORKER` in `seed.js:134`. `dashboardService.js:7-216` executes unscoped global queries and returns:
  - `medicationAlerts` (`dashboardService.js:89-98`): names and `referenceCode` of **all** service users with refused/omitted/escalated medications—even those not assigned to the `CARE_WORKER` and despite `CARE_WORKER` lacking `service_users:view` and `medication_records:view`.
  - `upcomingTraining` & `expiringDocuments` (`dashboardService.js:46-74`): names, employee codes, and document expiry details of **all** staff members (despite `CARE_WORKER` lacking `hr:view` / `staff_records:view`).
  - `recentActivities` (`dashboardService.js:75-86`): names, roles, and `lastLoginAt` of all users.
- **Impact:** Horizontal & vertical privilege escalation / PHI & PII exposure (HIPAA / UK GDPR / CQC breach). Any `CARE_WORKER` can read medication alert PHI for unassigned service users and HR compliance PII for all staff.
- **Recommended Fix:** Scope `getDashboardSummary` by `actor` permissions and `getAssignedServiceUserFilter(actor, prisma)`: omit HR/staff/audit/user-activity widgets unless the user holds the corresponding module `*:view` permission, and filter `medicationAlerts` to assigned service users (or omit if lacking `medication_records:view`).

### SEC-03 [HIGH] Missing Self-Lockout & System-Admin Protection in `userService` and `roleService`
- **Location:** `backend/src/services/userService.js:72-120`, `backend/src/services/roleService.js:91-158`
- **Root Cause:**
  1. `userService.js:77-83` blocks deactivating or changing the role of *oneself*, but does not check whether the target user is the **last active `ADMIN`** in the system.
  2. `roleService.js:91-158` allows `updateRolePermissions` on `isSystem: true` roles (`ADMIN`) without protecting core administrative permissions (`users:manage`, `roles:manage`).
- **Impact:** An administrator (or compromised admin session) can strip `roles:manage` / `users:manage` from the `ADMIN` role or deactivate the last remaining `ADMIN` (via another admin), permanently locking out platform administration.
- **Recommended Fix:** Prevent removing `users:manage` or `roles:manage` from `isSystem: true` (`ADMIN`) roles, and block deactivating or demoting the last active `ADMIN` user.

### SEC-04 [MEDIUM] Missing `trust proxy` Configuration in Express App
- **Location:** `backend/src/app.js:10-25`, `backend/src/controllers/authController.js:13,39,68`
- **Root Cause:** `app.set('trust proxy', ...)` is not configured in `app.js`.
- **Impact:** Behind a reverse proxy (Nginx, ALB, Render, Cloudflare), `req.ip` logs the proxy's internal IP in `RefreshToken.ipAddress` instead of the client IP, degrading forensic auditability and rendering IP-based rate limiting ineffective once added.
- **Recommended Fix:** Add configurable `TRUST_PROXY` env var and `app.set('trust proxy', env.TRUST_PROXY)` in `app.js`.

### SEC-05 [MEDIUM] Weak Minimum JWT Secret Length & Unnecessary Permission Claims in Access Token
- **Location:** `backend/src/config/env.js:11-12`, `backend/src/services/authService.js:39-45`
- **Root Cause:**
  1. `env.js:11-12` enforces `.min(16)` (128-bit) on `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` instead of `.min(32)` (256-bit) recommended for HS256.
  2. `authService.js:39-45` embeds the full `permissions` array in the signed JWT payload, even though `authenticate` (`backend/src/middleware/auth.js:73`) ignores `decoded.permissions` and loads permissions from the database.
- **Impact:** Shorter-than-recommended HMAC secrets reduce brute-force margin; embedding 40+ permission keys bloats every `Authorization` header and exposes internal RBAC key structure in base64-decodable client tokens.
- **Recommended Fix:** Increase `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` minimum length to 32 characters in `env.js`, and remove `permissions` from `buildAccessTokenForUser` in `authService.js`.

### SEC-06 [MEDIUM] Linking Inactive Users or Changing Linked User Email Without Session Revocation
- **Location:** `backend/src/services/staffService.js:101-119,172-190`, `backend/src/services/recruitmentService.js:212-226`
- **Root Cause:** Neither `createStaffProfile` nor `hireApplicant` checks `user.isActive` when linking a `userId` to a `StaffProfile`, and when `staffService` or `recruitmentService` updates `user.email`, active `RefreshToken` rows for that user are not revoked.
- **Impact:** An inactive user can be linked to an active staff profile, and a user whose login email was changed retains valid refresh tokens under the old session.
- **Recommended Fix:** Enforce `user.isActive === true` when linking, and revoke active `RefreshToken`s whenever `user.email` is updated.

### SEC-07 [MEDIUM] `carePlanOwners` and `riskOwners` Endpoints Expose All Active Staff Names/Roles Without `users:manage`
- **Location:** `backend/src/routes/carePlanRoutes.js:26-36`, `backend/src/services/carePlanService.js:146-161`, `backend/src/routes/riskAssessmentRoutes.js:29-39`
- **Root Cause:** `GET /api/care-plans/owners` and `GET /api/risk-assessments/owners` return all active users (`id`, `firstName`, `lastName`, `role.name`) to any user with `care_plans:create`/`edit` or `risk_assessments:create`/`edit`.
- **Impact:** Minor user directory enumeration for clinical roles (no emails or secrets are exposed, only names and role names).
- **Recommended Fix:** Acceptable for owner-picker UX if intentional, or restrict to eligible clinical roles (`NURSE`, `CARE_MANAGER`, `ADMIN`).

### SEC-08 [LOW] File Upload & External Document URL Risks
- **Location:** `backend/src/validators/policyValidators.js:31-43,70,83`, `backend/package.json:16-27`
- **Root Cause:** No binary file upload capability exists in the backend (`multer` is not present). `PolicyVersion.externalDocumentUrl` is validated as `http://` or `https://` (`policyValidators.js:31-43`), which prevents `javascript:` / `data:` XSS schemes, though the server does not fetch or proxy the URL (no SSRF).
- **Impact:** No current file-upload vulnerability; however, if file uploads are introduced later, MIME-type allowlisting, size limits, virus scanning, and non-public storage will be required.
- **Recommended Fix:** Ensure `rel="noopener noreferrer"` on frontend links to `externalDocumentUrl`, and implement strict upload controls when binary upload is added.
