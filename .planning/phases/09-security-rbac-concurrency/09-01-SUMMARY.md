---
phase: 9
plan: 09-01
title: Rate Limiting, DB Partial Unique Indexes, Dashboard RBAC & Admin Safety
status: completed
bugs_addressed: [BUG-001, BUG-002, BUG-003, BUG-004, BUG-008, BUG-009]
---

# Summary 09-01: Rate Limiting, DB Partial Unique Indexes, Dashboard RBAC & Admin Safety

## Changes Made

### 1. Auth & API Rate Limiting (`BUG-001`)
- **`backend/src/app.js`**: Configured `app.set('trust proxy', 1)` and added `apiRateLimiter` (`rateLimit` from `express-rate-limit`, 15 min window, 300 requests, `skip: () => process.env.NODE_ENV === 'test'`) on `/api`.
- **`backend/src/routes/authRoutes.js`**: Added strict `authRateLimiter` (15 min window, 10 requests) on `POST /login` and `POST /demo-login`, and `refreshRateLimiter` (15 min window, 30 requests) on `POST /refresh`, skipping when `process.env.NODE_ENV === 'test'`.

### 2. DB Partial Unique Indexes & Transaction Concurrency Guards (`BUG-003`, `BUG-004`)
- **`backend/prisma/migrations/20261212105000_phase9_unique_constraints/migration.sql`**: Added PostgreSQL partial unique indexes:
  - `policy_acknowledgements_version_staff_active_key` on `policy_acknowledgements ("policyVersionId", "staffId") WHERE "supersededAt" IS NULL AND "staffId" IS NOT NULL`
  - `policy_acknowledgements_version_user_active_key` on `policy_acknowledgements ("policyVersionId", "userId") WHERE "supersededAt" IS NULL AND "userId" IS NOT NULL`
  - `medication_administrations_record_scheduled_key` on `medication_administrations ("medicationRecordId", "scheduledFor") WHERE "scheduledFor" IS NOT NULL`
- **`backend/src/services/policyService.js`**: Added explicit active-acknowledgement pre-check inside `prisma.$transaction` in `acknowledgePolicy`, alongside `rethrowIfConflict` (`P2002`/`23505` -> `409 ALREADY_ACKNOWLEDGED`).
- **`backend/src/services/medicationService.js`**: Wrapped `recordAdministration` in `prisma.$transaction` with an explicit `scheduledFor` duplicate pre-check and `rethrowIfConflict` (`P2002`/`23505` -> `409 DUPLICATE_MAR_SLOT`).

### 3. Dashboard RBAC & Service-User Assignment Scoping (`BUG-002`)
- **`backend/src/controllers/dashboardController.js`**: Passed `req.user` to `getDashboardSummary(req.user, prisma)`.
- **`backend/src/services/dashboardService.js`**: Updated `getDashboardSummary(actor, prisma)` to:
  - Scope `serviceUser`, `riskControlAction`, and `medicationAdministration` queries using `getAssignedServiceUserFilter(actor, prisma)`.
  - Gate `foundation`, `overview.openVacancies`, `overview.activePolicies`, `totalStaff`, `pendingTasks`, `complianceOverview`, `upcomingTraining`, `expiringDocuments`, `recentActivities`, `auditStatus`, and `medicationAlerts` by the actor's permissions (`users:manage`, `roles:manage`, `hr:view`, `staff_records:view`, `recruitment:view`, `training:view`, `compliance:view`, `audits:view`, `action_plans:view`, etc.).
- **`frontend/src/modules/dashboard/DashboardPage.jsx`**: Conditionally rendered KPI cards, overview cards, compliance/audit breakdowns, training/document tables, and activity/MAR widgets so omitted/null sections hide cleanly without crashing.

### 4. Admin Lockout & Seed Idempotency Guards (`BUG-008`, `BUG-009`)
- **`backend/src/services/roleService.js`**: Prevented `updateRolePermissions` from removing `roles:manage` or `users:manage` from `isSystem: true` roles (`400 SYSTEM_ROLE_PERMISSION_LOCKED`).
- **`backend/src/services/userService.js`**: Added a check inside `prisma.$transaction` in `updateUser` preventing deactivation or role change of the last active `ADMIN` user (`400 LAST_ADMIN_PROTECTED`).
- **`backend/prisma/seed.js`**: Preserved custom role permissions unless `process.env.SEED_RESET_ROLES === 'true'` or the role currently has `0` permissions; skipped demo user seeding when `process.env.NODE_ENV === 'production'`.

## Verification
- `node --check` passed on all 9 modified backend files (`app.js`, `authRoutes.js`, `policyService.js`, `medicationService.js`, `dashboardController.js`, `dashboardService.js`, `roleService.js`, `userService.js`, `seed.js`).
- `backend/tests/rbacMenu.test.js` passed (4/4). Live-server / live-PostgreSQL tests (`auth.test.js`, `phase4To8.test.js`, `medications.test.js`, etc.) could not connect to a running DB/loopback server in this sandboxed environment.
- `frontend` production build (`npm run build` / `vite build`) succeeded (`✓ built in 26.12s`).
- Note: `npx prisma migrate deploy` should be run against the target PostgreSQL database to apply `20261212105000_phase9_unique_constraints`.
