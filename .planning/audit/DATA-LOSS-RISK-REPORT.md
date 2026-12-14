# Data-Loss & Data-Integrity Risk Report (Post-Phase 9 & Phase 10)

**Scope:** Static inspection of `backend/prisma/schema.prisma`, `backend/prisma/migrations/*`, and `backend/src/services/*.js`.  
**Runtime Verification Status:** PostgreSQL at `127.0.0.1:5432` was unreachable during audit (`P1001` on `npx prisma migrate status`). Runtime DB state is unverified.

---

## 1. Data-Loss & Integrity Controls Observed

- **No Destructive Delete Endpoints for Clinical/Governance Entities:** Across all `backend/src/services/*.js`, the only `delete` / `deleteMany` call is `backend/src/services/roleService.js:137` (`prisma.rolePermission.deleteMany({ where: { roleId } })`) inside a `$transaction` when replacing role permissions.
- **Soft-Archiving Pattern:** `ServiceUser`, `CarePlan`, `RiskAssessment`, `MedicationRecord`, `StaffDocument`, `PolicyDocument`, `ComplianceRecord`, and `AuditRecord` use status transitions (`ARCHIVED` / `DISCONTINUED` / `CANCELLED`) rather than physical row deletion.
- **Restrictive Foreign Keys:** `onDelete: Restrict` is used on clinical and audit relationships in `backend/prisma/schema.prisma`, preventing accidental cascade-deletes.
- **Email Sync & Acknowledgement Migration Safety:** `backend/src/utils/staffLinking.js:23-99` preserves historical `PolicyAcknowledgement` evidence by migrating `userId` rows to `staffId` with deterministic winner selection (`pickAcknowledgementWinner`) and requires explicit `confirmUserEmailSync` before updating `User.email` (while revoking active refresh tokens).

---

## 2. Remaining Data-Loss & Integrity Risks

### [DLR-01] Unapplied Phase 9 Unique Constraints Risk Duplicate Clinical/Policy Records (HIGH)
- **Location:** `backend/prisma/migrations/20261212105000_phase9_unique_constraints/migration.sql:1-11`, `backend/src/services/policyService.js:334-367`, `backend/src/services/medicationService.js:356-407`
- **Root Cause:** If migration `20261212105000_phase9_unique_constraints` is not yet applied to the live database (unverified because DB was unreachable at `127.0.0.1:5432`), the application-level `findFirst` checks in `acknowledgePolicy` and `recordAdministration` are vulnerable to TOCTOU race conditions.
- **Impact:** Concurrent requests can create duplicate active `PolicyAcknowledgement` rows or duplicate scheduled `MedicationAdministration` (MAR) records, compromising clinical and regulatory audit integrity.
- **Mitigation:** Verify `npx prisma migrate status` and run `npx prisma migrate deploy` on the live database.

### [DLR-02] Schema Drift Risk Could Drop Partial Unique Indexes (MEDIUM)
- **Location:** `backend/prisma/schema.prisma:520-551, 839-858` vs. `backend/prisma/migrations/20261212105000_phase9_unique_constraints/migration.sql:1-11`
- **Root Cause:** The Phase 9 partial unique indexes are defined in raw SQL only, not in `schema.prisma`.
- **Impact:** Using `prisma db push` or careless `prisma migrate dev` regeneration could drop the partial unique indexes from PostgreSQL without failing at build time.
- **Mitigation:** Enforce `prisma migrate deploy` in deployment pipelines and prohibit `prisma db push` in non-ephemeral environments.

### [DLR-03] Optional `expectedUpdatedAt` Allows Client-Side Lost Updates When Omitted (MEDIUM)
- **Location:** `backend/src/services/staffService.js:189`, `backend/src/services/complianceService.js:202`, `backend/src/services/auditService.js:177`, `backend/src/services/actionPlanService.js:245`
- **Root Cause:** These four update services use `const expectedUpdatedAt = data.expectedUpdatedAt ?? existing.updatedAt;`. While this guards against a concurrent commit between the transaction's `findUnique` and `updateMany`, if a client omits `expectedUpdatedAt`, it will silently overwrite edits made by another user between the client's initial `GET` and `PATCH`.
- **Impact:** Silent lost updates on `StaffProfile`, `ComplianceRecord`, `AuditRecord`, and `ActionPlan` if callers do not supply `expectedUpdatedAt`.
- **Mitigation:** Make `expectedUpdatedAt` required in the corresponding Zod update validators (matching `expectedVersion` in `carePlanValidators`, `policyValidators.js:56`, and `riskAssessmentValidators`).

### [DLR-04] Unbounded `RefreshToken` Retention (LOW)
- **Location:** `backend/prisma/schema.prisma:123-140`, `backend/src/services/authService.js:56-66, 257-289`
- **Root Cause:** Expired and revoked refresh tokens are never purged.
- **Impact:** Storage bloat and degraded index performance over long-term operation.
- **Mitigation:** Implement scheduled or opportunistic cleanup of expired/revoked `RefreshToken` records.

### [DLR-05] No Automated Backup / Point-in-Time Recovery Configuration in Repository (INFO)
- **Location:** Repository-wide (no backup/WAL archiving scripts or infrastructure-as-code present)
- **Impact:** Database durability against hardware failure or operator error relies entirely on external hosting configuration.
- **Mitigation:** Ensure automated PostgreSQL backups and point-in-time recovery (PITR) are configured in the deployment environment.
