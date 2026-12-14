# Database Audit Report (Post-Phase 9 & Phase 10)

**Scope:** Static inspection of `backend/prisma/schema.prisma`, `backend/prisma/migrations/*` (including `20261212105000_phase9_unique_constraints`), `backend/prisma/seed.js`, and database-accessing services in `backend/src/services/*.js`.  
**Runtime Verification Status:** `npx prisma migrate status` was executed (read-only) and exited with `P1001: Can't reach database server at 127.0.0.1:5432`. Therefore, **live database state and applied migration status are NOT runtime-verified**; all findings below are from static code inspection unless noted.

---

## 1. Phase 9 & Phase 10 Improvements Verified in Code

- **Partial Unique Indexes Migration Created:** `backend/prisma/migrations/20261212105000_phase9_unique_constraints/migration.sql:1-11` defines three PostgreSQL partial unique indexes:
  - `policy_acknowledgements_version_staff_active_key` on `("policyVersionId", "staffId") WHERE "supersededAt" IS NULL AND "staffId" IS NOT NULL`
  - `policy_acknowledgements_version_user_active_key` on `("policyVersionId", "userId") WHERE "supersededAt" IS NULL AND "userId" IS NOT NULL`
  - `medication_administrations_record_scheduled_key` on `("medicationRecordId", "scheduledFor") WHERE "scheduledFor" IS NOT NULL`
- **Conflict Error Mapping:** `backend/src/utils/staffLinking.js:105-111` (`rethrowIfConflict`) maps both Prisma `P2002` and PostgreSQL `23505` to HTTP `409`, used in `policyService.js:366`, `medicationService.js:402`, `userService.js:68`, `staffService.js:141,227`, `recruitmentService.js:99,164,263`, `complianceService.js:152`, `auditService.js:117`, and `actionPlanService.js:214`.
- **Row-Level Locking & Optimistic Concurrency:**
  - `FOR UPDATE` / `FOR SHARE` row locks are used in `medicationService.js:417`, `carePlanService.js:473`, `dailyCareNoteService.js:211`, `auditService.js:213`, and `actionPlanService.js:112,136,167`.
  - Version-based CAS (`currentVersion: data.expectedVersion`) is used in `carePlanService.js:433`, `policyService.js:185`, and `riskAssessmentService.js:389`.
  - `updatedAt`-based CAS is used in `staffService.js:191`, `complianceService.js:204`, `auditService.js:179`, and `actionPlanService.js:247`.
- **Referential Integrity:** `onDelete: Restrict` is consistently applied across clinical, HR, compliance, and audit models in `backend/prisma/schema.prisma`, preventing accidental cascading deletion of regulated records.

---

## 2. Remaining & New Database Findings

### [DB-01] Unapplied / Unverified Phase 9 Migration on Live Database (HIGH)
- **Location:** `backend/prisma/migrations/20261212105000_phase9_unique_constraints/migration.sql:1-11`
- **Observation:** The Phase 9 partial unique index migration exists on disk, but `npx prisma migrate status` failed with `P1001` (PostgreSQL unreachable at `127.0.0.1:5432`).
- **Impact:** If `20261212105000_phase9_unique_constraints` has not been applied to the target PostgreSQL instance, concurrent requests to `acknowledgePolicy` (`policyService.js:334-363`) or `recordAdministration` (`medicationService.js:359-397`) will not be blocked at the database layer and can insert duplicate active policy acknowledgements or duplicate scheduled MAR entries.
- **Recommendation:** Run `npx prisma migrate status` and `npx prisma migrate deploy` against the live database before production/staging traffic.

### [DB-02] `schema.prisma` vs. Raw SQL Partial Unique Index Drift Risk (MEDIUM)
- **Location:** `backend/prisma/schema.prisma:520-551` (`MedicationAdministration`), `backend/prisma/schema.prisma:839-858` (`PolicyAcknowledgement`), `backend/prisma/migrations/20261212105000_phase9_unique_constraints/migration.sql:1-11`
- **Observation:** The three partial unique indexes from Phase 9 exist only in raw SQL migration `20261212105000_phase9_unique_constraints` and are not represented in `schema.prisma` (Prisma's schema DSL does not natively model `WHERE`-filtered partial unique indexes).
- **Impact:** Running `prisma db push` or `prisma migrate dev` in the future can detect schema drift and attempt to drop those custom partial unique indexes.
- **Recommendation:** Document that all schema changes must go through `prisma migrate dev --create-only` + manual review, and never run `prisma db push` against staging/production.

### [DB-03] Unbounded Growth of `RefreshToken` Table (MEDIUM)
- **Location:** `backend/prisma/schema.prisma:123-140` (`RefreshToken`), `backend/src/services/authService.js:48-93, 257-289, 306-323`
- **Observation:** `authService.js` creates a new `RefreshToken` row on every login and every token refresh rotation (`revokedAt` is set on the old row, `replacedByTokenHash` is recorded), and revokes tokens on logout or user deactivation/role change (`userService.js:139-142`), but **never deletes** expired or revoked `RefreshToken` rows.
- **Impact:** Over time, `refresh_tokens` will grow without bound, increasing table/index size (`tokenHash`, `userId`, `familyId`, `expiresAt`) and slowing queries.
- **Recommendation:** Add a periodic cleanup job or opportunistic `deleteMany` for rows where `expiresAt < now()` (or `revokedAt < now() - retentionWindow`).

### [DB-04] Missing Standalone Index on `ComplianceRecord.dueDate` (LOW)
- **Location:** `backend/prisma/schema.prisma:885-889`, `backend/src/services/complianceService.js:73`
- **Observation:** `ComplianceRecord` has `@@index([scope, status, dueDate])`, `@@index([ownerUserId])`, `@@index([staffId])`, and `@@index([serviceUserId])`, but no standalone `@@index([dueDate])` or `@@index([status, dueDate])`. `listComplianceRecords` (`complianceService.js:73`) orders by `[{ dueDate: 'asc' }, { updatedAt: 'desc' }]` even when `scope` and `status` are omitted.
- **Impact:** Unfiltered list queries must sort all rows rather than using a leading `dueDate` index.
- **Recommendation:** Add `@@index([dueDate])` (and/or `@@index([status, dueDate])`) to `ComplianceRecord`.

### [DB-05] Missing Foreign-Key Indexes on `AuditRecord.serviceUserId` and `ActionPlan.serviceUserId` (LOW)
- **Location:** `backend/prisma/schema.prisma:946-960` (`AuditRecord`), `backend/prisma/schema.prisma:1003-1017` (`ActionPlan`), `backend/src/services/auditService.js:17`, `backend/src/services/actionPlanService.js:19`
- **Observation:** Both `AuditRecord` and `ActionPlan` define optional `serviceUserId` foreign keys and support filtering by `serviceUserId` in `listAudits` and `listActionPlans`, but neither model has `@@index([serviceUserId])`.
- **Impact:** Filtering audits or action plans by `serviceUserId` (or checking FK references on `service_users`) results in sequential scans as tables grow.
- **Recommendation:** Add `@@index([serviceUserId])` to both `AuditRecord` and `ActionPlan`.

### [DB-06] Missing `rethrowIfConflict` Wrapper in `carePlanService.createCarePlan` (LOW)
- **Location:** `backend/src/services/carePlanService.js:298-360`
- **Observation:** `createCarePlan` checks `planReference` uniqueness with `findUnique` (line 298) before `prisma.$transaction` (line 325), without wrapping the transaction in `rethrowIfConflict`.
- **Impact:** Under a concurrent duplicate `planReference` race, Prisma throws `P2002`, which `errorHandler.js:28-31` converts to a generic `UNIQUE_CONSTRAINT_VIOLATION` instead of `DUPLICATE_PLAN_REFERENCE`.
- **Recommendation:** Wrap the transaction in `try/catch` with `rethrowIfConflict`.
