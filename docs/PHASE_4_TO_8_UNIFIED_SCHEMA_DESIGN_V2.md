# Beaumont Ridge — Phase 4–8 Unified Database Schema Design (V2 — Review Corrections)

**Document Type:** Design-Only Architecture Specification (Zero `schema.prisma`, migration, seed, API, UI, or database modifications)  
**Supersedes:** [PHASE_4_TO_8_UNIFIED_SCHEMA_DESIGN.md](file:///Users/Software/Kiaan/HealthCare%20New/docs/PHASE_4_TO_8_UNIFIED_SCHEMA_DESIGN.md)  
**Baseline Verified:** 19 existing Prisma models across 5 applied migrations (`HealthCare` PostgreSQL DB, zero schema drift)  
**Roles Preserved:** `ADMIN`, `CARE_MANAGER`, `NURSE`, `CARE_WORKER` (4 roles only; no new roles)

---

## 1. Summary of Review Corrections Applied in V2

1. **`StaffProfile` & `User` Email Ownership:** Defined `User.email` as authoritative when `StaffProfile.userId` is linked, with transactional sync and duplicate-identity checks, while keeping `StaffProfile.userId` optional (`String? @unique`).
2. **Full Policy Content Storage:** Verified no file/object storage (S3/Multer) exists in `backend/package.json`; `PolicyVersion` stores full `contentText` (`String`) in PostgreSQL plus optional `externalDocumentUrl` and `contentChecksum` (SHA-256).
3. **Policy Acknowledgements for Non-Login Staff:** `PolicyAcknowledgement` supports both `staffId` (`StaffProfile`) and `userId` (`User`), with `recordedById` (`SELF_SERVICE` or `ADMIN_RECORDED`), a `CHECK` constraint requiring at least one subject, and partial unique indexes preventing duplicates.
4. **`ComplianceRecord` Scope Integrity:** Added `ComplianceScope` (`ORGANIZATION | STAFF | SERVICE_USER`) + PostgreSQL `CHECK` constraint enforcing valid `staffId`/`serviceUserId` combinations.
5. **`ActionPlan` Source Integrity:** Added PostgreSQL `CHECK` constraint enforcing 1:1 consistency between `sourceModule` (`AUDIT | COMPLIANCE | RISK | GENERAL`) and `auditFindingId`, `complianceRecordId`, `riskControlActionId`.
6. **Historical Record Retention:** Replaced `onDelete: Cascade` with `onDelete: Restrict` on `PolicyDocument → PolicyVersion`, `PolicyVersion → PolicyAcknowledgement`, `AuditRecord → AuditFinding`, and `AuditFinding → ActionPlan`.
7. **`TrainingRecord` Integrity:** Added PostgreSQL `CHECK` constraint enforcing valid `status` + `scheduledDate` / `completedDate` / `expiryDate` combinations.
8. **Verified RBAC Matrix:** Verified all 32 existing permission keys in [seed.js](file:///Users/Software/Kiaan/HealthCare%20New/backend/prisma/seed.js) and separated existing keys from proposed new keys.
9. **Verified Dashboard Mappings:** Verified every dashboard field against actual [schema.prisma](file:///Users/Software/Kiaan/HealthCare%20New/backend/prisma/schema.prisma) and [dashboardService.js](file:///Users/Software/Kiaan/HealthCare%20New/backend/src/services/dashboardService.js) fields.

---

## 2. Corrected Prisma Model Specifications (13 Proposed Models — Not Applied)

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
  email            String           @unique // Synced with User.email when userId is linked; unique across all staff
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
```
**Email Consistency Rule:** When `StaffProfile.userId` is linked, `User.email` is authoritative for login. Any update to `User.email` or `StaffProfile.email` for a linked pair updates both inside `prisma.$transaction` (or rejects if the target email belongs to a different `User` / `StaffProfile`).

```prisma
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
  hiredStaff   StaffProfile?      @relation("HiredApplicantStaff", fields: [hiredStaffId], references: [id], onDelete: SetNull)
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
  contentText         String                  // Full policy text stored in PostgreSQL (no object storage in current stack)
  externalDocumentUrl String?                 // Optional external reference if document storage is added later
  contentChecksum     String?                 // SHA-256 of contentText for immutability verification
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

## 3. Required PostgreSQL `CHECK` Constraints & Partial Unique Indexes (Migration SQL)

Prisma cannot natively express `CHECK` constraints or partial `WHERE` unique indexes in `schema.prisma`; each must be appended to the corresponding `--create-only` `migration.sql` (matching our Batch 0 workflow):

1. **Migration 6 (`phase4_hr_staff_recruitment_training`):**
   ```sql
   ALTER TABLE "training_records" ADD CONSTRAINT "training_status_dates_check" CHECK (
     ("status" = 'SCHEDULED' AND "scheduledDate" IS NOT NULL AND "completedDate" IS NULL) OR
     ("status" = 'COMPLETED' AND "completedDate" IS NOT NULL AND ("expiryDate" IS NULL OR "expiryDate" >= "completedDate")) OR
     ("status" = 'EXPIRED' AND "completedDate" IS NOT NULL AND "expiryDate" IS NOT NULL) OR
     ("status" = 'CANCELLED' AND "completedDate" IS NULL)
   );
   ```
2. **Migration 7 (`phase5_policies_compliance`):**
   ```sql
   ALTER TABLE "policy_acknowledgements" ADD CONSTRAINT "policy_ack_subject_check"
   CHECK ("staffId" IS NOT NULL OR "userId" IS NOT NULL);

   CREATE UNIQUE INDEX "policy_ack_version_staff_unique"
   ON "policy_acknowledgements" ("policyVersionId", "staffId")
   WHERE "staffId" IS NOT NULL;

   CREATE UNIQUE INDEX "policy_ack_version_user_unique"
   ON "policy_acknowledgements" ("policyVersionId", "userId")
   WHERE "userId" IS NOT NULL;

   ALTER TABLE "compliance_records" ADD CONSTRAINT "compliance_scope_target_check" CHECK (
     ("scope" = 'ORGANIZATION' AND "staffId" IS NULL AND "serviceUserId" IS NULL) OR
     ("scope" = 'STAFF' AND "staffId" IS NOT NULL AND "serviceUserId" IS NULL) OR
     ("scope" = 'SERVICE_USER' AND "serviceUserId" IS NOT NULL AND "staffId" IS NULL)
   );
   ```
3. **Migration 8 (`phase6_audits_action_plans`):**
   ```sql
   ALTER TABLE "action_plans" ADD CONSTRAINT "action_plan_source_check" CHECK (
     ("sourceModule" = 'GENERAL' AND "auditFindingId" IS NULL AND "complianceRecordId" IS NULL AND "riskControlActionId" IS NULL) OR
     ("sourceModule" = 'AUDIT' AND "auditFindingId" IS NOT NULL AND "complianceRecordId" IS NULL AND "riskControlActionId" IS NULL) OR
     ("sourceModule" = 'COMPLIANCE' AND "complianceRecordId" IS NOT NULL AND "auditFindingId" IS NULL AND "riskControlActionId" IS NULL) OR
     ("sourceModule" = 'RISK' AND "riskControlActionId" IS NOT NULL AND "auditFindingId" IS NULL AND "complianceRecordId" IS NULL)
   );
   ```

---

## 4. Corrected Entity Relationship Diagram (Mermaid)

```mermaid
erDiagram
  User ||--o| StaffProfile : "optional 1:1 login link"
  StaffProfile ||--o{ StaffDocument : "holds"
  StaffProfile ||--o{ TrainingRecord : "completes"
  TrainingCourse ||--o{ TrainingRecord : "defines"
  RecruitmentVacancy ||--o{ RecruitmentApplicant : "receives"
  RecruitmentApplicant o|--o| StaffProfile : "hired into"

  User ||--o{ PolicyDocument : "owns"
  PolicyDocument ||--o{ PolicyVersion : "versions (Restrict)"
  PolicyVersion ||--o{ PolicyAcknowledgement : "acknowledged (Restrict)"
  StaffProfile o|--o{ PolicyAcknowledgement : "non-login or linked staff"
  User o|--o{ PolicyAcknowledgement : "login user"

  User ||--o{ ComplianceRecord : "owns"
  StaffProfile o|--o{ ComplianceRecord : "STAFF scope"
  ServiceUser o|--o{ ComplianceRecord : "SERVICE_USER scope"

  User ||--o{ AuditRecord : "audits"
  ServiceUser o|--o{ AuditRecord : "optional subject"
  AuditRecord ||--o{ AuditFinding : "identifies (Restrict)"

  AuditFinding o|--o{ ActionPlan : "AUDIT source"
  ComplianceRecord o|--o{ ActionPlan : "COMPLIANCE source"
  RiskControlAction o|--o{ ActionPlan : "RISK source"
  ServiceUser o|--o{ ActionPlan : "optional subject"
  User ||--o{ ActionPlan : "owns"
```

---

## 5. Verified RBAC Permission Matrix (Against `backend/prisma/seed.js`)

| Module | Permission Key | Status in `seed.js` | `ADMIN` | `CARE_MANAGER` | `NURSE` | `CARE_WORKER` |
| --- | --- | --- | :---: | :---: | :---: | :---: |
| **HR & Staff** | `hr:view`, `staff_records:view` | **Existing** | Yes | Yes | No | No |
| | `staff_records:manage` | **New — To Add** | Yes | Yes | No | No |
| **Recruitment** | `recruitment:view` | **Existing** | Yes | Yes | No | No |
| | `recruitment:manage` | **New — To Add** | Yes | Yes | No | No |
| **Training** | `training:view` | **Existing** | Yes | Yes | Own* | Own* |
| | `training:manage` | **New — To Add** | Yes | Yes | No | No |
| **Policies** | `policies:view` | **Existing** | Yes | Yes | Yes | Yes |
| | `policies:manage` | **New — To Add** | Yes | Yes | No | No |
| | `policies:acknowledge` | **New — To Add** | Yes | Yes | Yes | Yes |
| **Compliance** | `compliance:view` | **Existing** | Yes | Yes | No | No |
| | `compliance:manage` | **New — To Add** | Yes | Yes | No | No |
| **Audits** | `audits:view` | **Existing** | Yes | Yes | No | No |
| | `audits:manage` | **New — To Add** | Yes | Yes | No | No |
| **Action Plans** | `action_plans:view` | **Existing** | Yes | Yes | Assigned* | No |
| | `action_plans:manage` | **New — To Add** | Yes | Yes | No | No |

---

## 6. Verified Dashboard Field Mappings (`dashboardService.js`)

| Dashboard Widget | Verified Source Table & Exact Field(s) |
| --- | --- |
| **Total Staff** | `staff_profiles.employmentStatus = 'ACTIVE'` *(Proposed Phase 4)* |
| **Active Clients** | `service_users.status = 'ACTIVE'` *(Existing — already live in `dashboardService.js`)* |
| **Pending Tasks** | `action_plans.status IN ('OPEN', 'IN_PROGRESS')` *(Proposed Phase 6)* + `risk_control_actions.status IN ('OPEN', 'IN_PROGRESS')` *(Existing)* |
| **Compliance Overview** | `compliance_records.status` grouped count *(Proposed Phase 5)* |
| **Upcoming Training** | `training_records` (`status = 'SCHEDULED'` or `expiryDate <= today + 30d`) *(Proposed Phase 4)* |
| **Expiring Documents** | `staff_documents` (`status IN ('EXPIRING_SOON', 'EXPIRED')` or `expiryDate <= today + 30d`) *(Proposed Phase 4)* |
| **Recent Activities** | `users.lastLoginAt` *(Existing — live)*, `daily_care_notes.activityAt` *(Existing)*, `care_plan_reviews.reviewedAt` *(Existing)* |
| **Audit Status** | `audit_records.status` + `audit_findings.status = 'OPEN'` *(Proposed Phase 6)* |
| **Medication Alerts** | `medication_administrations` (`escalationRequired = true` or `outcome IN ('REFUSED', 'OMITTED')`, ordered by `administeredAt`) *(Existing)* |

---

## 7. Remaining Business Decisions (Before Phase 4 Migration)

1. Confirm `StaffProfile.email` vs. `User.email` sync rule when an employee's email changes.
2. Confirm `StaffDocument` types and "Expiring Soon" / "Due Soon" day threshold (30 days assumed).
3. Confirm whether `PolicyAcknowledgement` is mandatory for all active `StaffProfile` records or specific roles.
4. Confirm `MedicationAlerts` dashboard lookback window (e.g., last 24 hours vs. 7 days).

---

## Final Recommendation

**`READY FOR PROJECT LEAD APPROVAL`**

No `schema.prisma`, migration, seed, API, or UI files were modified. Awaiting Project Lead approval to begin Phase 4.

