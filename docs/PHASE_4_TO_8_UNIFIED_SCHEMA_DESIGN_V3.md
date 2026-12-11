# Beaumont Ridge — Phase 4–8 Unified Database Schema Design (V3 — Final Technical Validation)

**Document Type:** Design-Only Architecture Specification (Zero `schema.prisma`, migration, seed, API, UI, or database modifications)  
**Supersedes:** [PHASE_4_TO_8_UNIFIED_SCHEMA_DESIGN_V2.md](file:///Users/Software/Kiaan/HealthCare%20New/docs/PHASE_4_TO_8_UNIFIED_SCHEMA_DESIGN_V2.md)  
**Baseline Verified:** 19 existing Prisma models across 5 applied migrations (`HealthCare` PostgreSQL DB, zero schema drift)  
**Roles Preserved:** `ADMIN`, `CARE_MANAGER`, `NURSE`, `CARE_WORKER` (4 roles only; no new roles)

---

## 1. Summary of Technical Validations & Corrections

### 1.1 All 9 V2 Review Corrections Preserved
1. **`StaffProfile` & `User` Email Ownership:** `User.email` is authoritative when `StaffProfile.userId` is linked, while `StaffProfile.userId` remains optional (`String? @unique`).
2. **Full Policy Content Storage:** `PolicyVersion` stores full `contentText` (`String`) in PostgreSQL (no object storage in current `backend/package.json`) plus optional `externalDocumentUrl` and `contentChecksum` (SHA-256).
3. **Policy Acknowledgements for Non-Login Staff:** `PolicyAcknowledgement` supports both `StaffProfile` and `User`, tracks `recordedById` and `acknowledgementMethod` (`SELF_SERVICE | ADMIN_RECORDED`), and prevents duplicates.
4. **`ComplianceRecord` Scope Integrity:** `ComplianceScope` (`ORGANIZATION | STAFF | SERVICE_USER`) + PostgreSQL `CHECK` constraint enforcing valid `staffId`/`serviceUserId` combinations.
5. **`ActionPlan` Source Integrity:** PostgreSQL `CHECK` constraint enforcing 1:1 consistency between `sourceModule` (`AUDIT | COMPLIANCE | RISK | GENERAL`) and `auditFindingId`, `complianceRecordId`, `riskControlActionId`.
6. **Historical Record Retention:** `onDelete: Restrict` on `PolicyDocument → PolicyVersion`, `PolicyVersion → PolicyAcknowledgement`, `AuditRecord → AuditFinding`, and `AuditFinding → ActionPlan`.
7. **`TrainingRecord` Integrity:** PostgreSQL `CHECK` constraint enforcing valid `status` + `scheduledDate` / `completedDate` / `expiryDate` combinations.
8. **Verified RBAC Matrix:** All 32 existing permission keys verified against [seed.js](file:///Users/Software/Kiaan/HealthCare%20New/backend/prisma/seed.js) and separated from proposed Phase 4–6 permissions.
9. **Verified Dashboard Mappings:** All dashboard metrics verified against actual [schema.prisma](file:///Users/Software/Kiaan/HealthCare%20New/backend/prisma/schema.prisma) and [dashboardService.js](file:///Users/Software/Kiaan/HealthCare%20New/backend/src/services/dashboardService.js) fields.

### 1.2 Five Additional V3 Technical Integrity Resolutions
1. **`PolicyAcknowledgement` Exactly-One-Subject & Duplicate Prevention:**
   - Replaced V2's permissive `("staffId" IS NOT NULL OR "userId" IS NOT NULL)` with a strict **exactly-one-subject** constraint:
     `CHECK ((("staffId" IS NOT NULL)::int + ("userId" IS NOT NULL)::int) = 1)`.
   - **Subject Resolution Rule:** Whenever a `StaffProfile` exists for an employee (whether they have a `User` login or not), `PolicyAcknowledgement` MUST reference `staffId` (with `userId = NULL`). `userId` is used *only* for system `User` accounts that do not have a `StaffProfile`.
   - **Linking Migration Rule:** When an existing `User` (who previously acknowledged policies with `userId` set) is later linked to a `StaffProfile`, `staffService` MUST run inside `prisma.$transaction` to migrate/deduplicate their existing `PolicyAcknowledgement` rows from `userId` to `staffId` (`userId = NULL`), deleting any duplicate if the `StaffProfile` already had an acknowledgement for the same `policyVersionId`.
   - Combined with the two partial unique indexes (`(policyVersionId, staffId) WHERE staffId IS NOT NULL` and `(policyVersionId, userId) WHERE userId IS NOT NULL`), a linked employee can never hold two acknowledgements for the same `PolicyVersion`.
2. **`RecruitmentApplicant` `HIRED` ↔ `hiredStaffId` Consistency:**
   - Added PostgreSQL `CHECK` constraint:
     `CHECK (("stage" = 'HIRED' AND "hiredStaffId" IS NOT NULL) OR ("stage" <> 'HIRED' AND "hiredStaffId" IS NULL))`.
   - Updated `RecruitmentApplicant.hiredStaff` `onDelete` from `SetNull` to **`Restrict`** (because `SetNull` would set `hiredStaffId = NULL` while `stage = 'HIRED'`, violating the `CHECK` constraint).
   - Hiring transition (`PATCH /api/recruitment/applicants/:id/hire`) MUST create `StaffProfile` and update `RecruitmentApplicant` (`stage = 'HIRED'`, `hiredStaffId = staff.id`) atomically inside `prisma.$transaction`.
3. **`StaffProfile.email` Case-Insensitive Uniqueness & Transactional Sync:**
   - Application layer normalizes `email` via `trim().toLowerCase()` in Zod validators.
   - Database layer enforces case-insensitive uniqueness via functional unique indexes in Migration 6:
     `CREATE UNIQUE INDEX "staff_profiles_email_lower_unique" ON "staff_profiles" (LOWER("email"));`
     and `CREATE UNIQUE INDEX "users_email_lower_unique" ON "users" (LOWER("email"));` (after verifying no case-only duplicates exist in `users`).
   - When `StaffProfile.userId` is linked, `User.email` is authoritative. Any email update on `User` or linked `StaffProfile` runs inside `prisma.$transaction`, locks/updates both records together, and returns `409` if the normalized email belongs to another `User` or `StaffProfile`.
4. **`ActionPlan.serviceUserId` Cross-Table Consistency:**
   - PostgreSQL `CHECK` constraints cannot query parent tables. Therefore, cross-table consistency between `ActionPlan.serviceUserId` and its source record is enforced atomically in `actionPlanService` inside `prisma.$transaction` (with an optional PostgreSQL `BEFORE INSERT OR UPDATE` trigger as DB-level defense-in-depth):
     - `sourceModule = 'AUDIT'`: Load `AuditFinding` → `AuditRecord.serviceUserId`. If `AuditRecord.serviceUserId` is non-null, `ActionPlan.serviceUserId` MUST equal it (auto-populated if omitted; `400` if mismatched). If `AuditRecord.serviceUserId` is null (org-wide audit), `ActionPlan.serviceUserId` may be null or an explicit `ServiceUser.id`.
     - `sourceModule = 'COMPLIANCE'`: Load `ComplianceRecord`. If `scope = 'SERVICE_USER'`, `ActionPlan.serviceUserId` MUST equal `ComplianceRecord.serviceUserId` (auto-populated if omitted; `400` if mismatched). If `scope IN ('ORGANIZATION', 'STAFF')`, `ActionPlan.serviceUserId` MUST be `NULL`.
     - `sourceModule = 'RISK'`: Load `RiskControlAction` → `RiskAssessment.serviceUserId`. `ActionPlan.serviceUserId` MUST equal `RiskAssessment.serviceUserId` (auto-populated if omitted; `400` if mismatched).
     - `sourceModule = 'GENERAL'`: `ActionPlan.serviceUserId` is optional (`NULL` or valid `ServiceUser.id`).
5. **`PolicyDocument.currentVersion` Synchronization & Concurrency:**
   - **Create (`POST /api/policies`):** Inside `prisma.$transaction`, create `PolicyDocument` (`currentVersion = 1`) and `PolicyVersion` (`versionNumber = 1`).
   - **Update (`PATCH /api/policies/:id`):** Require `expectedVersion` and `changeReason`. Inside `prisma.$transaction`, execute an atomic conditional update:
     ```js
     const updated = await tx.policyDocument.updateMany({
       where: { id, currentVersion: expectedVersion },
       data: { ...metadataUpdates, currentVersion: expectedVersion + 1, updatedById: actorId },
     });
     if (updated.count === 0) throw ConflictError('VERSION_CONFLICT');
     await tx.policyVersion.create({
       data: { policyId: id, versionNumber: expectedVersion + 1, contentText, contentChecksum, changeReason, createdById: actorId },
     });
     ```
   - `PolicyVersion` is strictly append-only (no `PATCH` or `DELETE` endpoints), and `@@unique([policyId, versionNumber])` guarantees no duplicate version numbers even under concurrent requests.

---

## 2. Final Prisma Model Specifications (13 Proposed Models — Not Applied)

### 2.1 Phase 4 — HR Management, Staff Records, Recruitment & Training

```prisma
enum EmploymentStatus {
  ACTIVE
  ON_LEAVE
  SUSPENDED
  TERMINATED
}

enum StaffDocumentStatus {
  VALID
  EXPIRING_SOON
  EXPIRED
  ARCHIVED
}

enum VacancyStatus {
  DRAFT
  OPEN
  ON_HOLD
  CLOSED
}

enum ApplicantStage {
  APPLIED
  SCREENING
  INTERVIEW
  OFFER
  HIRED
  REJECTED
  WITHDRAWN
}

enum TrainingStatus {
  SCHEDULED
  COMPLETED
  EXPIRED
  CANCELLED
}

model StaffProfile {
  id               String           @id @default(uuid())
  employeeCode     String           @unique
  userId           String?          @unique
  user             User?            @relation("StaffProfileUser", fields: [userId], references: [id], onDelete: SetNull)
  firstName        String
  lastName         String
  email            String           @unique // Normalized lowercase; DB also enforces LOWER(email) unique index
  phone            String?
  jobTitle         String
  department       String?
  employmentType   String?
  employmentStatus EmploymentStatus @default(ACTIVE)
  startDate        DateTime         @db.Date
  endDate          DateTime?        @db.Date
  createdById      String
  createdBy        User             @relation("StaffProfileCreatedBy", fields: [createdById], references: [id], onDelete: Restrict)
  updatedById      String?
  updatedBy        User?            @relation("StaffProfileUpdatedBy", fields: [updatedById], references: [id], onDelete: SetNull)
  createdAt        DateTime         @default(now())
  updatedAt        DateTime         @updatedAt

  documents        StaffDocument[]
  trainingRecords  TrainingRecord[]
  complianceItems  ComplianceRecord[]
  policyAcks       PolicyAcknowledgement[]
  hiredFrom        RecruitmentApplicant? @relation("HiredApplicantStaff")

  @@index([employmentStatus])
  @@index([lastName, firstName])
  @@map("staff_profiles")
}

model StaffDocument {
  id              String              @id @default(uuid())
  staffId         String
  staff           StaffProfile        @relation(fields: [staffId], references: [id], onDelete: Restrict)
  documentType    String
  title           String
  referenceNumber String?
  issuedDate      DateTime?           @db.Date
  expiryDate      DateTime?           @db.Date
  status          StaffDocumentStatus @default(VALID)
  notes           String?
  createdById     String
  createdBy       User                @relation("StaffDocumentCreatedBy", fields: [createdById], references: [id], onDelete: Restrict)
  updatedById     String?
  updatedBy       User?               @relation("StaffDocumentUpdatedBy", fields: [updatedById], references: [id], onDelete: SetNull)
  createdAt       DateTime            @default(now())
  updatedAt       DateTime            @updatedAt

  @@index([staffId, status])
  @@index([expiryDate])
  @@map("staff_documents")
}

model RecruitmentVacancy {
  id              String                 @id @default(uuid())
  vacancyCode     String                 @unique
  title           String
  department      String?
  description     String
  status          VacancyStatus          @default(DRAFT)
  closingDate     DateTime?              @db.Date
  hiringManagerId String
  hiringManager   User                   @relation("VacancyHiringManager", fields: [hiringManagerId], references: [id], onDelete: Restrict)
  createdById     String
  createdBy       User                   @relation("VacancyCreatedBy", fields: [createdById], references: [id], onDelete: Restrict)
  updatedById     String?
  updatedBy       User?                  @relation("VacancyUpdatedBy", fields: [updatedById], references: [id], onDelete: SetNull)
  createdAt       DateTime               @default(now())
  updatedAt       DateTime               @updatedAt

  applicants      RecruitmentApplicant[]

  @@index([status])
  @@index([hiringManagerId])
  @@map("recruitment_vacancies")
}

model RecruitmentApplicant {
  id           String             @id @default(uuid())
  vacancyId    String
  vacancy      RecruitmentVacancy @relation(fields: [vacancyId], references: [id], onDelete: Restrict)
  firstName    String
  lastName     String
  email        String
  phone        String?
  stage        ApplicantStage     @default(APPLIED)
  notes        String?
  appliedAt    DateTime           @default(now())
  hiredStaffId String?            @unique
  // V3 Correction: Restrict prevents deleting a StaffProfile and leaving stage='HIRED' with hiredStaffId=NULL
  hiredStaff   StaffProfile?      @relation("HiredApplicantStaff", fields: [hiredStaffId], references: [id], onDelete: Restrict)
  createdById  String
  createdBy    User               @relation("ApplicantCreatedBy", fields: [createdById], references: [id], onDelete: Restrict)
  updatedById  String?
  updatedBy    User?              @relation("ApplicantUpdatedBy", fields: [updatedById], references: [id], onDelete: SetNull)
  createdAt    DateTime           @default(now())
  updatedAt    DateTime           @updatedAt

  @@unique([vacancyId, email])
  @@index([vacancyId, stage])
  @@map("recruitment_applicants")
}

model TrainingCourse {
  id             String           @id @default(uuid())
  code           String           @unique
  title          String
  category       String?
  isMandatory    Boolean          @default(false)
  validityMonths Int?
  isActive       Boolean          @default(true)
  createdById    String
  createdBy      User             @relation("TrainingCourseCreatedBy", fields: [createdById], references: [id], onDelete: Restrict)
  createdAt      DateTime         @default(now())
  updatedAt      DateTime         @updatedAt

  records        TrainingRecord[]

  @@index([isActive, isMandatory])
  @@map("training_courses")
}

model TrainingRecord {
  id             String         @id @default(uuid())
  staffId        String
  staff          StaffProfile   @relation(fields: [staffId], references: [id], onDelete: Restrict)
  courseId       String
  course         TrainingCourse @relation(fields: [courseId], references: [id], onDelete: Restrict)
  status         TrainingStatus @default(SCHEDULED)
  scheduledDate  DateTime?      @db.Date
  completedDate  DateTime?      @db.Date
  expiryDate     DateTime?      @db.Date
  provider       String?
  certificateRef String?
  notes          String?
  recordedById   String
  recordedBy     User           @relation("TrainingRecordedBy", fields: [recordedById], references: [id], onDelete: Restrict)
  updatedById    String?
  updatedBy      User?          @relation("TrainingUpdatedBy", fields: [updatedById], references: [id], onDelete: SetNull)
  createdAt      DateTime       @default(now())
  updatedAt      DateTime       @updatedAt

  @@index([staffId, status])
  @@index([courseId, status])
  @@index([expiryDate])
  @@index([scheduledDate])
  @@map("training_records")
}
```

### 2.2 Phase 5 — Policies & Compliance

```prisma
enum PolicyStatus {
  DRAFT
  ACTIVE
  UNDER_REVIEW
  ARCHIVED
}

enum AcknowledgementMethod {
  SELF_SERVICE
  ADMIN_RECORDED
}

enum ComplianceScope {
  ORGANIZATION
  STAFF
  SERVICE_USER
}

enum ComplianceStatus {
  COMPLIANT
  DUE_SOON
  OVERDUE
  NON_COMPLIANT
  ARCHIVED
}

model PolicyDocument {
  id             String          @id @default(uuid())
  policyCode     String          @unique
  title          String
  category       String
  status         PolicyStatus    @default(DRAFT)
  currentVersion Int             @default(1)
  effectiveDate  DateTime?       @db.Date
  reviewDate     DateTime        @db.Date
  ownerId        String
  owner          User            @relation("PolicyOwner", fields: [ownerId], references: [id], onDelete: Restrict)
  createdById    String
  createdBy      User            @relation("PolicyCreatedBy", fields: [createdById], references: [id], onDelete: Restrict)
  updatedById    String?
  updatedBy      User?           @relation("PolicyUpdatedBy", fields: [updatedById], references: [id], onDelete: SetNull)
  archivedAt     DateTime?
  createdAt      DateTime        @default(now())
  updatedAt      DateTime        @updatedAt

  versions       PolicyVersion[]

  @@index([status, reviewDate])
  @@index([ownerId])
  @@map("policy_documents")
}

model PolicyVersion {
  id                  String                  @id @default(uuid())
  policyId            String
  policy              PolicyDocument          @relation(fields: [policyId], references: [id], onDelete: Restrict)
  versionNumber       Int
  contentText         String
  externalDocumentUrl String?
  contentChecksum     String?
  changeReason        String
  createdById         String
  createdBy           User                    @relation("PolicyVersionCreatedBy", fields: [createdById], references: [id], onDelete: Restrict)
  createdAt           DateTime                @default(now())

  acknowledgements    PolicyAcknowledgement[]

  @@unique([policyId, versionNumber])
  @@index([policyId])
  @@map("policy_versions")
}

model PolicyAcknowledgement {
  id                    String                @id @default(uuid())
  policyVersionId       String
  policyVersion         PolicyVersion         @relation(fields: [policyVersionId], references: [id], onDelete: Restrict)
  // V3 Correction: Exactly one of staffId or userId must be non-null (staffId preferred whenever StaffProfile exists)
  staffId               String?
  staff                 StaffProfile?         @relation(fields: [staffId], references: [id], onDelete: Restrict)
  userId                String?
  user                  User?                 @relation("PolicyAcknowledgedBy", fields: [userId], references: [id], onDelete: Restrict)
  recordedById          String
  recordedBy            User                  @relation("PolicyAckRecordedBy", fields: [recordedById], references: [id], onDelete: Restrict)
  acknowledgementMethod AcknowledgementMethod @default(SELF_SERVICE)
  acknowledgedAt        DateTime              @default(now())

  @@index([policyVersionId])
  @@index([staffId])
  @@index([userId])
  @@map("policy_acknowledgements")
}

model ComplianceRecord {
  id            String           @id @default(uuid())
  complianceRef String           @unique
  scope         ComplianceScope
  category      String
  title         String
  description   String?
  status        ComplianceStatus @default(COMPLIANT)
  dueDate       DateTime         @db.Date
  lastCheckedAt DateTime?
  ownerUserId   String
  ownerUser     User             @relation("ComplianceOwner", fields: [ownerUserId], references: [id], onDelete: Restrict)
  staffId       String?
  staff         StaffProfile?    @relation(fields: [staffId], references: [id], onDelete: Restrict)
  serviceUserId String?
  serviceUser   ServiceUser?     @relation(fields: [serviceUserId], references: [id], onDelete: Restrict)
  createdById   String
  createdBy     User             @relation("ComplianceCreatedBy", fields: [createdById], references: [id], onDelete: Restrict)
  updatedById   String?
  updatedBy     User?            @relation("ComplianceUpdatedBy", fields: [updatedById], references: [id], onDelete: SetNull)
  createdAt     DateTime         @default(now())
  updatedAt     DateTime         @updatedAt

  actionPlans   ActionPlan[]

  @@index([scope, status, dueDate])
  @@index([ownerUserId])
  @@index([staffId])
  @@index([serviceUserId])
  @@map("compliance_records")
}
```

### 2.3 Phase 6 — Audits & Action Plans

```prisma
enum AuditStatus {
  PLANNED
  IN_PROGRESS
  COMPLETED
  ARCHIVED
}

enum FindingSeverity {
  LOW
  MEDIUM
  HIGH
  CRITICAL
}

enum FindingStatus {
  OPEN
  IN_PROGRESS
  RESOLVED
}

enum ActionPlanSource {
  AUDIT
  COMPLIANCE
  RISK
  GENERAL
}

enum ActionPlanPriority {
  LOW
  MEDIUM
  HIGH
}

enum ActionPlanStatus {
  OPEN
  IN_PROGRESS
  COMPLETED
  CANCELLED
}

model AuditRecord {
  id            String         @id @default(uuid())
  auditRef      String         @unique
  title         String
  auditType     String
  scopeSummary  String?
  auditDate     DateTime       @db.Date
  status        AuditStatus    @default(PLANNED)
  auditorId     String
  auditor       User           @relation("AuditAuditor", fields: [auditorId], references: [id], onDelete: Restrict)
  serviceUserId String?
  serviceUser   ServiceUser?   @relation(fields: [serviceUserId], references: [id], onDelete: Restrict)
  completedAt   DateTime?
  createdById   String
  createdBy     User           @relation("AuditCreatedBy", fields: [createdById], references: [id], onDelete: Restrict)
  updatedById   String?
  updatedBy     User?          @relation("AuditUpdatedBy", fields: [updatedById], references: [id], onDelete: SetNull)
  createdAt     DateTime       @default(now())
  updatedAt     DateTime       @updatedAt

  findings      AuditFinding[]

  @@index([status, auditDate])
  @@index([auditorId])
  @@map("audit_records")
}

model AuditFinding {
  id             String          @id @default(uuid())
  auditId        String
  audit          AuditRecord     @relation(fields: [auditId], references: [id], onDelete: Restrict)
  findingNumber  Int
  severity       FindingSeverity @default(MEDIUM)
  description    String
  recommendation String?
  status         FindingStatus   @default(OPEN)
  resolvedAt     DateTime?
  createdById    String
  createdBy      User            @relation("AuditFindingCreatedBy", fields: [createdById], references: [id], onDelete: Restrict)
  createdAt      DateTime        @default(now())
  updatedAt      DateTime        @updatedAt

  actionPlans    ActionPlan[]

  @@unique([auditId, findingNumber])
  @@index([auditId, status])
  @@map("audit_findings")
}

model ActionPlan {
  id                  String             @id @default(uuid())
  actionRef           String             @unique
  title               String
  description         String
  sourceModule        ActionPlanSource   @default(GENERAL)
  priority            ActionPlanPriority @default(MEDIUM)
  status              ActionPlanStatus   @default(OPEN)
  dueDate             DateTime           @db.Date
  completedAt         DateTime?
  ownerId             String
  owner               User               @relation("ActionPlanOwner", fields: [ownerId], references: [id], onDelete: Restrict)
  auditFindingId      String?
  auditFinding        AuditFinding?      @relation(fields: [auditFindingId], references: [id], onDelete: Restrict)
  complianceRecordId  String?
  complianceRecord    ComplianceRecord?  @relation(fields: [complianceRecordId], references: [id], onDelete: Restrict)
  riskControlActionId String?
  riskControlAction   RiskControlAction? @relation(fields: [riskControlActionId], references: [id], onDelete: Restrict)
  serviceUserId       String?
  serviceUser         ServiceUser?       @relation(fields: [serviceUserId], references: [id], onDelete: Restrict)
  createdById         String
  createdBy           User               @relation("ActionPlanCreatedBy", fields: [createdById], references: [id], onDelete: Restrict)
  updatedById         String?
  updatedBy           User?              @relation("ActionPlanUpdatedBy", fields: [updatedById], references: [id], onDelete: SetNull)
  createdAt           DateTime           @default(now())
  updatedAt           DateTime           @updatedAt

  @@index([status, dueDate])
  @@index([ownerId, status])
  @@index([auditFindingId])
  @@index([complianceRecordId])
  @@index([riskControlActionId])
  @@map("action_plans")
}
```

---

## 3. Required PostgreSQL `CHECK` Constraints, Indexes & Triggers

Each SQL block below must be appended to its corresponding `--create-only` `migration.sql` before running `prisma migrate deploy`:

### 3.1 Migration 6 (`phase4_hr_staff_recruitment_training`)
```sql
-- 1. Case-insensitive email uniqueness for StaffProfile (and User pre-check/index)
CREATE UNIQUE INDEX "staff_profiles_email_lower_unique"
ON "staff_profiles" (LOWER("email"));

CREATE UNIQUE INDEX "users_email_lower_unique"
ON "users" (LOWER("email"));

-- 2. RecruitmentApplicant HIRED <-> hiredStaffId consistency
ALTER TABLE "recruitment_applicants"
ADD CONSTRAINT "applicant_hired_staff_check" CHECK (
  ("stage" = 'HIRED' AND "hiredStaffId" IS NOT NULL) OR
  ("stage" <> 'HIRED' AND "hiredStaffId" IS NULL)
);

-- 3. TrainingRecord status/date integrity
ALTER TABLE "training_records"
ADD CONSTRAINT "training_status_dates_check" CHECK (
  ("status" = 'SCHEDULED' AND "scheduledDate" IS NOT NULL AND "completedDate" IS NULL) OR
  ("status" = 'COMPLETED' AND "completedDate" IS NOT NULL AND ("expiryDate" IS NULL OR "expiryDate" >= "completedDate")) OR
  ("status" = 'EXPIRED' AND "completedDate" IS NOT NULL AND "expiryDate" IS NOT NULL) OR
  ("status" = 'CANCELLED' AND "completedDate" IS NULL)
);
```

### 3.2 Migration 7 (`phase5_policies_compliance`)
```sql
-- 1. PolicyAcknowledgement: strictly one subject (staffId XOR userId)
ALTER TABLE "policy_acknowledgements"
ADD CONSTRAINT "policy_ack_exactly_one_subject_check" CHECK (
  (("staffId" IS NOT NULL)::int + ("userId" IS NOT NULL)::int) = 1
);

-- 2. PolicyAcknowledgement: duplicate prevention per subject type
CREATE UNIQUE INDEX "policy_ack_version_staff_unique"
ON "policy_acknowledgements" ("policyVersionId", "staffId")
WHERE "staffId" IS NOT NULL;

CREATE UNIQUE INDEX "policy_ack_version_user_unique"
ON "policy_acknowledgements" ("policyVersionId", "userId")
WHERE "userId" IS NOT NULL;

-- 3. ComplianceRecord: scope <-> target foreign key consistency
ALTER TABLE "compliance_records"
ADD CONSTRAINT "compliance_scope_target_check" CHECK (
  ("scope" = 'ORGANIZATION' AND "staffId" IS NULL AND "serviceUserId" IS NULL) OR
  ("scope" = 'STAFF' AND "staffId" IS NOT NULL AND "serviceUserId" IS NULL) OR
  ("scope" = 'SERVICE_USER' AND "serviceUserId" IS NOT NULL AND "staffId" IS NULL)
);
```

### 3.3 Migration 8 (`phase6_audits_action_plans`)
```sql
-- 1. ActionPlan: 1:1 sourceModule <-> source foreign key consistency
ALTER TABLE "action_plans"
ADD CONSTRAINT "action_plan_source_check" CHECK (
  ("sourceModule" = 'GENERAL' AND "auditFindingId" IS NULL AND "complianceRecordId" IS NULL AND "riskControlActionId" IS NULL) OR
  ("sourceModule" = 'AUDIT' AND "auditFindingId" IS NOT NULL AND "complianceRecordId" IS NULL AND "riskControlActionId" IS NULL) OR
  ("sourceModule" = 'COMPLIANCE' AND "complianceRecordId" IS NOT NULL AND "auditFindingId" IS NULL AND "riskControlActionId" IS NULL) OR
  ("sourceModule" = 'RISK' AND "riskControlActionId" IS NOT NULL AND "auditFindingId" IS NULL AND "complianceRecordId" IS NULL)
);

-- 2. Optional DB-level defense-in-depth trigger for ActionPlan.serviceUserId consistency
-- (Primary enforcement also runs inside prisma.$transaction in actionPlanService)
CREATE OR REPLACE FUNCTION validate_action_plan_service_user()
RETURNS TRIGGER AS $$
DECLARE
  expected_su_id TEXT;
  comp_scope TEXT;
BEGIN
  IF NEW."sourceModule" = 'AUDIT' THEN
    SELECT ar."serviceUserId" INTO expected_su_id
    FROM "audit_findings" af
    JOIN "audit_records" ar ON ar."id" = af."auditId"
    WHERE af."id" = NEW."auditFindingId";
    IF expected_su_id IS NOT NULL AND NEW."serviceUserId" IS DISTINCT FROM expected_su_id THEN
      RAISE EXCEPTION 'ActionPlan.serviceUserId must match AuditRecord.serviceUserId (%)', expected_su_id;
    END IF;
  ELSIF NEW."sourceModule" = 'COMPLIANCE' THEN
    SELECT cr."scope"::text, cr."serviceUserId" INTO comp_scope, expected_su_id
    FROM "compliance_records" cr
    WHERE cr."id" = NEW."complianceRecordId";
    IF comp_scope = 'SERVICE_USER' AND NEW."serviceUserId" IS DISTINCT FROM expected_su_id THEN
      RAISE EXCEPTION 'ActionPlan.serviceUserId must match ComplianceRecord.serviceUserId (%)', expected_su_id;
    ELSIF comp_scope IN ('ORGANIZATION', 'STAFF') AND NEW."serviceUserId" IS NOT NULL THEN
      RAISE EXCEPTION 'ActionPlan.serviceUserId must be NULL for % compliance records', comp_scope;
    END IF;
  ELSIF NEW."sourceModule" = 'RISK' THEN
    SELECT ra."serviceUserId" INTO expected_su_id
    FROM "risk_control_actions" rca
    JOIN "risk_assessments" ra ON ra."id" = rca."riskAssessmentId"
    WHERE rca."id" = NEW."riskControlActionId";
    IF NEW."serviceUserId" IS DISTINCT FROM expected_su_id THEN
      RAISE EXCEPTION 'ActionPlan.serviceUserId must match RiskAssessment.serviceUserId (%)', expected_su_id;
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_validate_action_plan_service_user
BEFORE INSERT OR UPDATE ON "action_plans"
FOR EACH ROW EXECUTE FUNCTION validate_action_plan_service_user();
```

---

## 4. Referential Integrity Summary (`onDelete` Policies)

- **`onDelete: Restrict`** (all historical, compliance, clinical, and ownership links):
  - `StaffProfile` → `StaffDocument`, `TrainingRecord`, `ComplianceRecord`, `PolicyAcknowledgement`, `RecruitmentApplicant` (`hiredStaff`)
  - `TrainingCourse` → `TrainingRecord`
  - `RecruitmentVacancy` → `RecruitmentApplicant`
  - `PolicyDocument` → `PolicyVersion` → `PolicyAcknowledgement`
  - `AuditRecord` → `AuditFinding` → `ActionPlan`
  - `ComplianceRecord` → `ActionPlan`
  - `RiskControlAction` → `ActionPlan`
  - `ServiceUser` → `ComplianceRecord`, `AuditRecord`, `ActionPlan`
  - `User` → all `createdBy`, `owner`, `hiringManager`, `auditor`, `recordedBy`, `policyAcks` (`userId`)
- **`onDelete: SetNull`** (optional/nullable references):
  - `User` → `StaffProfile.userId` (if a `User` login is ever removed, `StaffProfile` HR history remains intact)
  - `User` → `updatedById` across all models

---

## 5. Verified RBAC Permission Matrix (Against `backend/prisma/seed.js`)

| Module | Permission Key | Status in `seed.js` | `ADMIN` | `CARE_MANAGER` | `NURSE` | `CARE_WORKER` |
| --- | --- | --- | :---: | :---: | :---: | :---: |
| **HR & Staff** | `hr:view`, `staff_records:view` | **Existing** | Yes | Yes | No | No |
| | `staff_records:manage` | **New — To Add** | Yes | Yes | No | No |
| **Recruitment** | `recruitment:view` | **Existing** | Yes | Yes | No | No |
| | `recruitment:manage` | **New — To Add** | Yes | Yes | No | No |
| **Training** | `training:view` | **Existing** | Yes | Yes | Own | Own |
| | `training:manage` | **New — To Add** | Yes | Yes | No | No |
| **Policies** | `policies:view` | **Existing** | Yes | Yes | Yes | Yes |
| | `policies:manage` | **New — To Add** | Yes | Yes | No | No |
| | `policies:acknowledge` | **New — To Add** | Yes | Yes | Yes | Yes |
| **Compliance** | `compliance:view` | **Existing** | Yes | Yes | No | No |
| | `compliance:manage` | **New — To Add** | Yes | Yes | No | No |
| **Audits** | `audits:view` | **Existing** | Yes | Yes | No | No |
| | `audits:manage` | **New — To Add** | Yes | Yes | No | No |
| **Action Plans** | `action_plans:view` | **Existing** | Yes | Yes | Assigned | No |
| | `action_plans:manage` | **New — To Add** | Yes | Yes | No | No |

---

## 6. Verified Dashboard Field Mappings (`dashboardService.js`)

| Dashboard Widget | Verified Source Table & Exact Field(s) |
| --- | --- |
| **Total Staff** | `staff_profiles.employmentStatus = 'ACTIVE'` *(Proposed Phase 4)* |
| **Active Clients** | `service_users.status = 'ACTIVE'` *(Existing — already live)* |
| **Pending Tasks** | `action_plans.status IN ('OPEN', 'IN_PROGRESS')` *(Proposed Phase 6)* + `risk_control_actions.status IN ('OPEN', 'IN_PROGRESS')` *(Existing)* |
| **Compliance Overview** | `compliance_records.status` grouped count *(Proposed Phase 5)* |
| **Upcoming Training** | `training_records` (`status = 'SCHEDULED'` or `expiryDate <= today + 30d`) *(Proposed Phase 4)* |
| **Expiring Documents** | `staff_documents` (`status IN ('EXPIRING_SOON', 'EXPIRED')` or `expiryDate <= today + 30d`) *(Proposed Phase 4)* |
| **Recent Activities** | `users.lastLoginAt`, `daily_care_notes.activityAt`, `care_plan_reviews.reviewedAt` *(All Existing)* |
| **Audit Status** | `audit_records.status` + `audit_findings.status = 'OPEN'` *(Proposed Phase 6)* |
| **Medication Alerts** | `medication_administrations` (`escalationRequired = true` or `outcome IN ('REFUSED', 'OMITTED')`, ordered by `administeredAt`) *(Existing)* |

---

## 7. Final Implementation Sequence (Migrations 6, 7, and 8)

1. **Migration 6 — `phase4_hr_staff_recruitment_training`**
   - Models: `StaffProfile`, `StaffDocument`, `RecruitmentVacancy`, `RecruitmentApplicant`, `TrainingCourse`, `TrainingRecord` + reverse relations on `User`.
   - SQL additions: `staff_profiles_email_lower_unique`, `users_email_lower_unique`, `applicant_hired_staff_check`, `training_status_dates_check`.
   - Seed additions: `staff_records:manage`, `recruitment:manage`, `training:manage`.
2. **Migration 7 — `phase5_policies_compliance`**
   - Models: `PolicyDocument`, `PolicyVersion`, `PolicyAcknowledgement`, `ComplianceRecord` + reverse relations on `User`, `StaffProfile`, `ServiceUser`.
   - SQL additions: `policy_ack_exactly_one_subject_check`, `policy_ack_version_staff_unique`, `policy_ack_version_user_unique`, `compliance_scope_target_check`.
   - Seed additions: `policies:manage`, `policies:acknowledge`, `compliance:manage`.
3. **Migration 8 — `phase6_audits_action_plans`**
   - Models: `AuditRecord`, `AuditFinding`, `ActionPlan` + reverse relations on `User`, `ServiceUser`, `RiskControlAction`, `ComplianceRecord`.
   - SQL additions: `action_plan_source_check`, `validate_action_plan_service_user()` trigger.
   - Seed additions: `audits:manage`, `action_plans:manage`.
4. **Phase 7–8 — Management Dashboards**
   - No new schema tables or migrations; extend [dashboardService.js](file:///Users/Software/Kiaan/HealthCare%20New/backend/src/services/dashboardService.js) using the verified queries above.

---

## 8. Remaining Unresolved Business Decisions

1. Confirm `StaffDocument` document types and the "Expiring Soon" / "Due Soon" warning threshold (30 days assumed).
2. Confirm whether `PolicyAcknowledgement` is mandatory for all active `StaffProfile` records or only specific roles/categories.
3. Confirm `MedicationAlerts` dashboard lookback window (e.g., last 24 hours vs. 7 days).
4. Confirm whether any existing `users` rows contain case-only email collisions before applying `users_email_lower_unique` in Migration 6.

---

## Final Status

**`READY FOR PROJECT LEAD APPROVAL`**

All technical integrity issues identified across V1, V2, and V3 are resolved. No `schema.prisma`, migration, seed, API, UI, or PostgreSQL database files were modified.

