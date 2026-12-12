# Database Audit Report

**Workspace:** `c:\Users\ASUS\Desktop\healthcare`  
**Audit Type:** Static Code & Schema Inspection (Read-Only; runtime DB not queried)  
**Scope:** `backend/prisma/schema.prisma`, `backend/prisma/migrations/*`, `backend/prisma/seed.js`, `backend/prisma/backfillAssignments.js`, and Prisma service layer (`backend/src/services/*.js`)

---

## 1. Schema Architecture & Referential Integrity Summary

The PostgreSQL schema (managed via Prisma) defines 22 domain models across 6 phases:
- **Auth & RBAC:** `Role`, `Permission`, `RolePermission`, `User`, `RefreshToken`
- **Clinical:** `ServiceUser`, `CarePlan`, `CarePlanVersion`, `CarePlanReview`, `ServiceUserAssignment`, `RiskAssessmentTemplate`, `RiskAssessment`, `RiskAssessmentVersion`, `RiskControlAction`, `DailyCareNote`, `DailyCareNoteAmendment`, `MedicationRecord`, `MedicationAdministration`, `MedicationAdministrationCorrection`
- **HR & Training:** `StaffProfile`, `StaffDocument`, `RecruitmentVacancy`, `RecruitmentApplicant`, `TrainingCourse`, `TrainingRecord`
- **Governance:** `PolicyDocument`, `PolicyVersion`, `PolicyAcknowledgement`, `ComplianceRecord`, `AuditRecord`, `AuditFinding`, `ActionPlan`

### Strengths Observed
- **UUID Primary Keys:** All models use `@id @default(uuid())` (except `RolePermission` which uses composite `@@id([roleId, permissionId])`).
- **Protective `onDelete: Restrict`:** Clinical, HR, audit, and governance records consistently use `onDelete: Restrict` on `ServiceUser`, `User` (creator/owner/clinician), `MedicationRecord`, `MedicationAdministration`, `PolicyDocument`, `PolicyVersion`, `AuditRecord`, and `AuditFinding` (`backend/prisma/schema.prisma:55,170,207,523,556,822,966`).
- **Optimistic Locking on Versioned Entities:** `CarePlan` (`backend/src/services/carePlanService.js:423-441`), `RiskAssessment` (`backend/src/services/riskAssessmentService.js:349-365`), and `PolicyDocument` (`backend/src/services/policyService.js:184-203`) use `updateMany({ where: { id, currentVersion: data.expectedVersion } })` inside `$transaction` to prevent lost updates.
- **Row-Level Locking (`FOR UPDATE` / `FOR SHARE`):** Used in `dailyCareNoteService.js:206` (`amendmentNumber`), `medicationService.js:380` (`correctionNumber`), `auditService.js:199` (`findingNumber`), and `actionPlanService.js:107-168` (cross-module `serviceUserId` consistency).

---

## 2. Database Findings

### DB-01 [HIGH] Missing Unique Constraint / Trigger on `policy_acknowledgements` Allows Duplicate Active Acknowledgements
- **Location:** `backend/prisma/schema.prisma:839-858`, `backend/prisma/migrations/20261211125733_phase5_policies_compliance/migration.sql:101-108`, `backend/src/services/policyService.js:334-351`
- **Root Cause:** `policyService.js:334-351` does not perform an application-level uniqueness check before `tx.policyAcknowledgement.create(...)`; instead, it relies on `rethrowIfConflict(err, ..., 'ALREADY_ACKNOWLEDGED')` (`backend/src/utils/staffLinking.js:76-82`) to catch a `P2002` or PostgreSQL `23505` error. However, neither `schema.prisma` nor `20261211125733_phase5_policies_compliance/migration.sql` defines a unique index or trigger on `(policyVersionId, staffId)` or `(policyVersionId, userId)` where `supersededAt IS NULL`—only non-unique `CREATE INDEX` statements exist (`migration.sql:101-107`).
- **Impact:** The same user or staff member can acknowledge the same `PolicyVersion` multiple times, producing duplicate `PolicyAcknowledgement` rows and distorting compliance reporting.
- **Recommended Fix:** Add a migration with partial unique indexes on `"policy_acknowledgements" ("policyVersionId", "staffId") WHERE "supersededAt" IS NULL AND "staffId" IS NOT NULL` and `("policyVersionId", "userId") WHERE "supersededAt" IS NULL AND "userId" IS NOT NULL`, plus an explicit pre-insert check inside the transaction.

### DB-02 [HIGH] Missing Unique Constraint and Transaction on Scheduled MAR Slots (`MedicationAdministration`)
- **Location:** `backend/prisma/schema.prisma:520-551`, `backend/src/services/medicationService.js:330-370`
- **Root Cause:** `schema.prisma:548` defines a non-unique index `@@index([medicationRecordId, scheduledFor])`. In `medicationService.js:330-370`, `recordAdministration` performs a non-transactional `findFirst` check for `(medicationRecordId, scheduledFor)` followed by `prisma.medicationAdministration.create(...)`.
- **Impact:** Under concurrent requests (e.g., double-submit or two clinicians administering the same scheduled dose simultaneously), both `findFirst` queries return `null` and both `create` calls succeed, creating duplicate MAR administration entries for a single scheduled slot.
- **Recommended Fix:** Add a PostgreSQL partial unique index `CREATE UNIQUE INDEX ... ON "medication_administrations" ("medicationRecordId", "scheduledFor") WHERE "scheduledFor" IS NOT NULL`, and wrap `recordAdministration` in `prisma.$transaction` catching `P2002` -> `409 DUPLICATE_MAR_SLOT`.

### DB-03 [MEDIUM] Partial Unique Index on `service_user_assignments` Is Invisible in `schema.prisma`
- **Location:** `backend/prisma/schema.prisma:277-295`, `backend/prisma/migrations/20261211113751_phase3_3_assignments/migration.sql:35-38`
- **Root Cause:** The partial unique index `service_user_assignments_active_pair_unique` (`WHERE "isActive" = true`) was hand-authored in `migration.sql:36-38`, which Prisma `schema.prisma` does not represent.
- **Impact:** Any environment initialized with `prisma db push` instead of `prisma migrate deploy` will silently lack the uniqueness constraint on active worker assignments, allowing duplicate active assignments.
- **Recommended Fix:** Document the custom migration dependency prominently and enforce `prisma migrate deploy` in CI/CD; consider a PostgreSQL `EXCLUDE` or trigger or periodic verification check.

### DB-04 [MEDIUM] Concurrent Refresh Token Rotation Race Condition
- **Location:** `backend/src/services/authService.js:255-273`, `backend/prisma/schema.prisma:123-140`
- **Root Cause:** `refreshUserSession` reads `existingRecord` (`revokedAt === null`) and then runs `prisma.$transaction([prisma.refreshToken.update({ where: { id: existingRecord.id } ... }), prisma.refreshToken.create(...)])` without filtering `revokedAt: null` in the `update` `where` clause or acquiring a `FOR UPDATE` row lock.
- **Impact:** Two concurrent `/api/auth/refresh` requests with the same valid token can both pass the `revokedAt !== null` check, both update `existingRecord`, and both mint new active refresh tokens in the same `familyId` instead of triggering reuse detection.
- **Recommended Fix:** Use `SELECT id FROM "refresh_tokens" WHERE id = ${existingRecord.id} FOR UPDATE` inside an interactive `$transaction`, or use `updateMany({ where: { id: existingRecord.id, revokedAt: null }, ... })` and abort with `401 REFRESH_TOKEN_REUSED` if `count === 0`.

### DB-05 [MEDIUM] Missing Optimistic Locking on `ActionPlan`, `AuditRecord`, `AuditFinding`, `ComplianceRecord`, `StaffProfile`, and `RecruitmentApplicant`
- **Location:** `backend/src/services/actionPlanService.js:218-259`, `backend/src/services/auditService.js:121-193,227-250`, `backend/src/services/complianceService.js:156-224`, `backend/src/services/staffService.js:151-220`, `backend/src/services/recruitmentService.js:168-189,191-267`
- **Root Cause:** Unlike `CarePlan`, `RiskAssessment`, and `PolicyDocument`, these models have no `version` / `expectedVersion` concurrency guard on `PATCH` updates. Additionally, `carePlanService.js:460-510` (`addCarePlanReview`) reads `existing.currentVersion` outside `$transaction` before creating `CarePlanReview` and updating `CarePlan`.
- **Impact:** Concurrent edits to the same record silently overwrite each other (lost updates). In `addCarePlanReview`, a concurrent `updateCarePlan` can increment `currentVersion` while `CarePlanReview.resultingVersion` records the stale pre-transaction version.
- **Recommended Fix:** Add `version` integer columns (or `updatedAt` CAS checks) to mutable governance/HR records, and move the `existing` read inside `$transaction` with `FOR UPDATE` in `addCarePlanReview`.

### DB-06 [MEDIUM] Unbounded Growth of `refresh_tokens` Table
- **Location:** `backend/prisma/schema.prisma:123-140`, `backend/src/services/authService.js:55-65,255-273,298-303`
- **Root Cause:** Expired and revoked `RefreshToken` rows are never deleted; `logoutUser` and `refreshUserSession` only set `revokedAt`. Although `@@index([expiresAt])` exists (`schema.prisma:138`), no scheduled cleanup or opportunistic pruning exists.
- **Impact:** Over time, `refresh_tokens` grows indefinitely, degrading index performance and increasing backup size.
- **Recommended Fix:** Implement a periodic cleanup job (or prune expired/revoked tokens older than retention window) using the existing `expiresAt` index.

### DB-07 [LOW] Missing Foreign-Key / Query Indexes on High-Traffic Columns
- **Location:** `backend/prisma/schema.prisma:184-187,321-335,640-642,958-960`
- **Root Cause:** Several foreign keys and filter columns lack indexes: `AuditRecord.serviceUserId` (`schema.prisma:946-960`), `CarePlan.createdById` (`schema.prisma:221-237`), `StaffDocument` status/expiry queries are indexed, but `RecruitmentApplicant.hiredStaffId` has `@unique` while `ComplianceRecord` lacks an index on `dueDate` alone (only composite `[scope, status, dueDate]` at `schema.prisma:885`).
- **Impact:** Slower lookups as table sizes grow, particularly for service-user-scoped audit queries and dashboard due-date aggregations.
- **Recommended Fix:** Add `@@index([serviceUserId])` on `AuditRecord` and `@@index([dueDate])` on `ComplianceRecord`.
