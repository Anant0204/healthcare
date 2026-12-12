# Data-Loss Risk Report

**Workspace:** `c:\Users\ASUS\Desktop\healthcare`  
**Audit Type:** Static Code & Schema Inspection (Read-Only)  
**Scope:** Soft vs. hard deletes, seed/backfill scripts, cascading deletes, immutability guarantees, and state-overwrite risks across `backend/prisma/*` and `backend/src/services/*`.

---

## 1. Soft Delete vs. Hard Delete Posture

- **Clinical & Governance Records:** `ServiceUser`, `CarePlan`, `RiskAssessment`, `MedicationRecord`, `PolicyDocument`, `ComplianceRecord`, and `AuditRecord` use status-based archival (`ARCHIVED` / `DISCONTINUED`) with `archivedAt` timestamps rather than `DELETE` endpoints. No `DELETE` HTTP routes exist in `backend/src/routes/*.js`.
- **Append-Only Clinical Logs:** `DailyCareNote` + `DailyCareNoteAmendment` (`backend/src/services/dailyCareNoteService.js:180-236`) and `MedicationAdministration` + `MedicationAdministrationCorrection` (`backend/src/services/medicationService.js:373-439`) enforce append-only immutability at the API layer.
- **Hard Deletes Found:** Only `prisma.rolePermission.deleteMany` in `backend/src/services/roleService.js:126` and `backend/prisma/seed.js:173`.

---

## 2. Identified Data-Loss & Data-Corruption Risks

### DL-01 [HIGH] Re-Running `prisma/seed.js` Clobbers Custom Role Permissions and Overwrites Demo User Credentials
- **Location:** `backend/prisma/seed.js:172-178,267-284`
- **Root Cause:** `seed.js:173-178` executes `prisma.rolePermission.deleteMany({ where: { roleId: role.id, permissionId: { notIn: targetPermissionIds } } })` for all four provisional roles (`ADMIN`, `CARE_MANAGER`, `NURSE`, `CARE_WORKER`). Additionally, `seed.js:267-284` upserts demo users with `update: { passwordHash, firstName, lastName, isActive: true, roleId }`.
- **Impact:** If `prisma db seed` is accidentally executed in staging or production after an administrator has customized role permissions via `/api/roles`, all custom permission grants on those roles are silently deleted. Any deactivated demo accounts are also forcibly re-enabled.
- **Recommended Fix:** Guard role-permission syncing behind an explicit `--force-sync-roles` flag or only apply default permissions when creating a role for the first time (`create` only, no `deleteMany` on existing roles in non-empty environments). Never run demo user upserts when `NODE_ENV === 'production'`.

### DL-02 [HIGH] Silent Overwrite of `User.email` During Staff Profile Creation/Update & Applicant Hiring
- **Location:** `backend/src/services/staffService.js:113-118,185-190`, `backend/src/services/recruitmentService.js:223-225`
- **Root Cause:** When linking a `User` to a `StaffProfile` (`createStaffProfile`, `updateStaffProfile`, `hireApplicant`), if `user.email.toLowerCase() !== staffEmail`, the service silently executes `tx.user.update({ where: { id: user.id }, data: { email: staffEmail } })`.
- **Impact:** An HR manager editing a staff profile email or hiring an applicant with a mismatched `userId` silently changes the user's login email without notification, audit trail, or session revocation—potentially locking the user out of their account or redirecting account ownership.
- **Recommended Fix:** Require explicit confirmation or reject mismatched emails (`409 EMAIL_MISMATCH`) unless an explicit `syncUserEmail: true` flag is passed by an administrator, and revoke active refresh tokens if a login email is changed.

### DL-03 [MEDIUM] `archivedAt` Timestamp Overwritten on Repeated Status Updates
- **Location:** `backend/src/services/policyService.js:241-248`
- **Root Cause:** `updatePolicyStatus` sets `archivedAt: status === 'ARCHIVED' ? new Date() : null` unconditionally without checking `existing.archivedAt` (unlike `serviceUserService.js:178` which preserves `existing.archivedAt || new Date()`).
- **Impact:** Re-submitting `PATCH /api/policies/:id/status` with `ARCHIVED` overwrites the original archival timestamp, losing the historical audit date of when the policy was first archived.
- **Recommended Fix:** Preserve `existing.archivedAt || new Date()` when transitioning to `ARCHIVED`, and enforce valid state transitions as done in `carePlanService.js:74-79`.

### DL-04 [MEDIUM] Unvalidated State Transitions Allow Reverting `COMPLETED` / `ARCHIVED` Records
- **Location:** `backend/src/services/policyService.js:234-249`, `backend/src/services/serviceUserService.js:164-189`, `backend/src/services/auditService.js:169-191`, `backend/src/services/actionPlanService.js:238-258`
- **Root Cause:** `updatePolicyStatus`, `updateServiceUserStatus`, `updateAudit`, and `updateActionPlan` accept any target enum status without a state-machine transition map. For example, a `COMPLETED` audit or action plan can be moved back to `OPEN`/`PLANNED`, wiping `completedAt` to `null` (`auditService.js:172`, `actionPlanService.js:240`).
- **Impact:** Loss of `completedAt` / `archivedAt` compliance timestamps and ability to silently reopen closed audits or action plans.
- **Recommended Fix:** Enforce explicit `ALLOWED_STATUS_TRANSITIONS` state machines (matching `carePlanService.js:74-79`) and require a `changeReason` for reopening/unarchiving.

### DL-05 [MEDIUM] `backfillAssignments.js` Swallows Per-Record Errors Unless `isComplete` Checked Externally
- **Location:** `backend/prisma/backfillAssignments.js:60-66,84-98`
- **Root Cause:** `runAssignmentBackfill` catches errors per `(serviceUserId, leadOwnerId)` pair and records them in `failedRecords`, returning `isComplete: false` and setting `process.exitCode = 1` only when run directly. It also skips creating an active assignment if *any* `ServiceUserAssignment` (even `isActive: false`) already exists (`backfillAssignments.js:37-48`), which is intentional to preserve revocations, but relies on `CarePlan.leadOwner` still having role `CARE_WORKER` at backfill time.
- **Impact:** If a `CARE_WORKER` was promoted or their role changed before backfill ran, their historical `CarePlan` assignments are not backfilled.
- **Recommended Fix:** Document this precondition in operational runbooks and verify `duplicateActivePairCount === 0 && isComplete === true` in deployment checks.

### DL-06 [LOW] No File/Binary Storage for `StaffDocument` or `PolicyVersion`
- **Location:** `backend/prisma/schema.prisma:645-666,819-837`
- **Root Cause:** `StaffDocument` stores only metadata (`title`, `referenceNumber`, `issuedDate`, `expiryDate`, `notes`) with no document file reference or checksum; `PolicyVersion` stores `contentText` + optional `externalDocumentUrl` (unverified external link).
- **Impact:** External URLs (`externalDocumentUrl`) can suffer link rot or external deletion without local archival, causing loss of historical policy evidence.
- **Recommended Fix:** If document uploads are added in future phases, store immutable object keys + SHA-256 checksums in managed object storage with versioning enabled.
