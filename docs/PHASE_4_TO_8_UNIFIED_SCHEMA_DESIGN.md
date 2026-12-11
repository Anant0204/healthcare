# Beaumont Ridge — Phase 4–8 Unified Database Schema Design

**Document Type:** Design-Only Architecture Specification (Zero code, `schema.prisma`, migrations, seed, or database records modified)  
**Baseline Verified:** 19 existing Prisma models across 5 applied migrations (`HealthCare` PostgreSQL DB, zero schema drift)  
**Scope:** Strictly limited to client-confirmed modules: HR Management, Staff Records, Recruitment, Training, Compliance, Policies, Audits, Action Plans, and Management Dashboards.

---

## A. Existing 19-Model Compatibility Inventory

All 19 existing models in [schema.prisma](file:///Users/Software/Kiaan/HealthCare%20New/backend/prisma/schema.prisma) are preserved untouched except for adding reverse relation fields on `User`, `ServiceUser`, and `RiskControlAction`:

| Category | Existing Models (19) | Compatibility & Reverse Relations Added for Phase 4–8 |
| --- | --- | --- |
| **Auth & RBAC (5)** | `Role`, `Permission`, `RolePermission`, `User`, `RefreshToken` | `User` receives reverse relations for `StaffProfile`, `StaffDocument`, `RecruitmentVacancy`, `RecruitmentApplicant`, `TrainingRecord`, `PolicyDocument`, `PolicyVersion`, `PolicyAcknowledgement`, `ComplianceRecord`, `AuditRecord`, `ActionPlan`. Zero column changes on `User`. |
| **Care Recipients (2)** | `ServiceUser`, `ServiceUserAssignment` | `ServiceUser` receives optional reverse relations from `ComplianceRecord`, `AuditRecord`, `ActionPlan`. |
| **Care Plans (3)** | `CarePlan`, `CarePlanVersion`, `CarePlanReview` | Preserved untouched; queried by Management Dashboards. |
| **Risk Assessments (4)** | `RiskAssessmentTemplate`, `RiskAssessment`, `RiskAssessmentVersion`, `RiskControlAction` | `RiskControlAction` receives optional 1:many reverse relation `escalatedActionPlans ActionPlan[]` (`onDelete: SetNull` on `ActionPlan.riskControlActionId`). |
| **Daily Care Notes (2)** | `DailyCareNote`, `DailyCareNoteAmendment` | Preserved untouched; queried by Management Dashboards. |
| **Medication & MAR (3)** | `MedicationRecord`, `MedicationAdministration`, `MedicationAdministrationCorrection` | Preserved untouched; queried by Management Dashboards. |

---

## B. Complete Proposed Model Inventory for Phase 4–8 (13 New Models)

| Phase | Proposed Model | Table Name | Purpose |
| --- | --- | --- | --- |
| **4 (HR & Staff)** | `StaffProfile` | `staff_profiles` | Employee HR record optionally linked 1:1 to `User.id` |
| **4 (HR & Staff)** | `StaffDocument` | `staff_documents` | Staff compliance/HR documents (DBS, Right to Work, certifications) & expiry tracking |
| **4 (Recruitment)** | `RecruitmentVacancy` | `recruitment_vacancies` | Open/closed job vacancies |
| **4 (Recruitment)** | `RecruitmentApplicant` | `recruitment_applicants` | Applicant tracking & optional 1:1 link to hired `StaffProfile` |
| **4 (Training)** | `TrainingCourse` | `training_courses` | Configurable training course catalog & validity periods |
| **4 (Training)** | `TrainingRecord` | `training_records` | Staff training completions, expiries, and scheduled sessions |
| **5 (Policies)** | `PolicyDocument` | `policy_documents` | Controlled policy & procedure master record |
| **5 (Policies)** | `PolicyVersion` | `policy_versions` | Immutable policy revision snapshots |
| **5 (Policies)** | `PolicyAcknowledgement` | `policy_acknowledgements` | Staff read/acknowledgement sign-off per `PolicyVersion` |
| **5 (Compliance)** | `ComplianceRecord` | `compliance_records` | Regulatory/statutory compliance items & renewal tracking |
| **6 (Audits)** | `AuditRecord` | `audit_records` | Internal quality audits & inspection records |
| **6 (Audits)** | `AuditFinding` | `audit_findings` | Individual findings recorded under an `AuditRecord` |
| **6 (Action Plans)** | `ActionPlan` | `action_plans` | Corrective/preventive actions linked optionally to Audit, Compliance, Risk, or ServiceUser |
| **7–8 (Dashboards)** | *(No new tables)* | — | Live SQL aggregations in `dashboardService.js` |

---

## C. Detailed Prisma Schema Specifications (Proposed — Not Applied)

### C.1 Phase 4 — HR Management, Staff Records, Recruitment & Training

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
  email            String           @unique
  phone            String?
  jobTitle         String
  department       String?
  employmentType   String?          // e.g. Full-Time, Part-Time, Bank (client to confirm enum vs text)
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
  hiredFrom        RecruitmentApplicant? @relation("HiredApplicantStaff")

  @@index([employmentStatus])
  @@index([lastName, firstName])
  @@map("staff_profiles")
}

model StaffDocument {
  id              String              @id @default(uuid())
  staffId         String
  staff           StaffProfile        @relation(fields: [staffId], references: [id], onDelete: Restrict)
  documentType    String              // e.g. DBS, Right to Work, Driving Licence, NMC PIN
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
  id            String         @id @default(uuid())
  staffId       String
  staff         StaffProfile   @relation(fields: [staffId], references: [id], onDelete: Restrict)
  courseId      String
  course        TrainingCourse @relation(fields: [courseId], references: [id], onDelete: Restrict)
  status        TrainingStatus @default(SCHEDULED)
  scheduledDate DateTime?      @db.Date
  completedDate DateTime?      @db.Date
  expiryDate    DateTime?      @db.Date
  provider      String?
  certificateRef String?
  notes         String?
  recordedById  String
  recordedBy    User           @relation("TrainingRecordedBy", fields: [recordedById], references: [id], onDelete: Restrict)
  updatedById   String?
  updatedBy     User?          @relation("TrainingUpdatedBy", fields: [updatedById], references: [id], onDelete: SetNull)
  createdAt     DateTime       @default(now())
  updatedAt     DateTime       @updatedAt

  @@index([staffId, status])
  @@index([courseId, status])
  @@index([expiryDate])
  @@index([scheduledDate])
  @@map("training_records")
}
```

### C.2 Phase 5 — Policies & Compliance

```prisma
enum PolicyStatus {
  DRAFT
  ACTIVE
  UNDER_REVIEW
  ARCHIVED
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
  summary        String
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
  id               String                  @id @default(uuid())
  policyId         String
  policy           PolicyDocument          @relation(fields: [policyId], references: [id], onDelete: Cascade)
  versionNumber    Int
  contentSummary   String
  changeReason     String
  createdById      String
  createdBy        User                    @relation("PolicyVersionCreatedBy", fields: [createdById], references: [id], onDelete: Restrict)
  createdAt        DateTime                @default(now())

  acknowledgements PolicyAcknowledgement[]

  @@unique([policyId, versionNumber])
  @@index([policyId])
  @@map("policy_versions")
}

model PolicyAcknowledgement {
  id              String        @id @default(uuid())
  policyVersionId String
  policyVersion   PolicyVersion @relation(fields: [policyVersionId], references: [id], onDelete: Restrict)
  userId          String
  user            User          @relation("PolicyAcknowledgedBy", fields: [userId], references: [id], onDelete: Restrict)
  acknowledgedAt  DateTime      @default(now())

  @@unique([policyVersionId, userId])
  @@index([userId])
  @@map("policy_acknowledgements")
}

model ComplianceRecord {
  id            String           @id @default(uuid())
  complianceRef String           @unique
  category      String
  title         String
  description   String?
  status        ComplianceStatus @default(COMPLIANT)
  dueDate       DateTime         @db.Date
  lastCheckedAt DateTime?
  ownerUserId   String
  ownerUser     User             @relation("ComplianceOwner", fields: [ownerUserId], references: [id], onDelete: Restrict)
  staffId       String?
  staff         StaffProfile?    @relation(fields: [staffId], references: [id], onDelete: SetNull)
  serviceUserId String?
  serviceUser   ServiceUser?     @relation(fields: [serviceUserId], references: [id], onDelete: SetNull)
  createdById   String
  createdBy     User             @relation("ComplianceCreatedBy", fields: [createdById], references: [id], onDelete: Restrict)
  updatedById   String?
  updatedBy     User?            @relation("ComplianceUpdatedBy", fields: [updatedById], references: [id], onDelete: SetNull)
  createdAt     DateTime         @default(now())
  updatedAt     DateTime         @updatedAt

  actionPlans   ActionPlan[]

  @@index([status, dueDate])
  @@index([ownerUserId])
  @@map("compliance_records")
}
```

### C.3 Phase 6 — Audits & Action Plans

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
  serviceUser   ServiceUser?   @relation(fields: [serviceUserId], references: [id], onDelete: SetNull)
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
  id            String          @id @default(uuid())
  auditId       String
  audit         AuditRecord     @relation(fields: [auditId], references: [id], onDelete: Cascade)
  findingNumber Int
  severity      FindingSeverity @default(MEDIUM)
  description   String
  recommendation String?
  status        FindingStatus   @default(OPEN)
  resolvedAt    DateTime?
  createdById   String
  createdBy     User            @relation("AuditFindingCreatedBy", fields: [createdById], references: [id], onDelete: Restrict)
  createdAt     DateTime        @default(now())
  updatedAt     DateTime        @updatedAt

  actionPlans   ActionPlan[]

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
  auditFinding        AuditFinding?      @relation(fields: [auditFindingId], references: [id], onDelete: SetNull)
  complianceRecordId  String?
  complianceRecord    ComplianceRecord?  @relation(fields: [complianceRecordId], references: [id], onDelete: SetNull)
  riskControlActionId String?
  riskControlAction   RiskControlAction? @relation(fields: [riskControlActionId], references: [id], onDelete: SetNull)
  serviceUserId       String?
  serviceUser         ServiceUser?       @relation(fields: [serviceUserId], references: [id], onDelete: SetNull)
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

## D. Complete Entity Relationship Diagram (Mermaid)

```mermaid
erDiagram
  User ||--o| StaffProfile : "optional 1:1 login link"
  StaffProfile ||--o{ StaffDocument : "holds"
  StaffProfile ||--o{ TrainingRecord : "completes"
  TrainingCourse ||--o{ TrainingRecord : "defines"
  RecruitmentVacancy ||--o{ RecruitmentApplicant : "receives"
  RecruitmentApplicant o|--o| StaffProfile : "hired into"

  User ||--o{ PolicyDocument : "owns"
  PolicyDocument ||--o{ PolicyVersion : "versions"
  PolicyVersion ||--o{ PolicyAcknowledgement : "acknowledged by"
  User ||--o{ PolicyAcknowledgement : "signs"

  User ||--o{ ComplianceRecord : "owns"
  StaffProfile o|--o{ ComplianceRecord : "optional subject"
  ServiceUser o|--o{ ComplianceRecord : "optional subject"

  User ||--o{ AuditRecord : "audits"
  ServiceUser o|--o{ AuditRecord : "optional subject"
  AuditRecord ||--o{ AuditFinding : "identifies"

  AuditFinding o|--o{ ActionPlan : "triggers"
  ComplianceRecord o|--o{ ActionPlan : "triggers"
  RiskControlAction o|--o{ ActionPlan : "escalates to"
  ServiceUser o|--o{ ActionPlan : "optional subject"
  User ||--o{ ActionPlan : "owns"
```

---

## E. Relationship Explanation (Business Language)

- **Staff & Users:** Every system login is a `User`. Every employee is a `StaffProfile`. If an employee uses the software, their `StaffProfile.userId` links 1:1 to `User.id`; non-login staff can still have HR documents and training tracked without creating unnecessary login accounts.
- **Recruitment to Staff:** Applicants apply to a `RecruitmentVacancy`. When hired, a `StaffProfile` is created and linked back to `RecruitmentApplicant.hiredStaffId` without re-typing or duplicating HR records.
- **Training & Documents:** `StaffDocument` and `TrainingRecord` attach directly to `StaffProfile` so expiring DBS checks, certifications, and mandatory courses roll up to the Management Dashboard.
- **Policies & Acknowledgements:** Updating a `PolicyDocument` creates an immutable `PolicyVersion` (same pattern as `CarePlanVersion`), and `PolicyAcknowledgement` tracks which `User` acknowledged which specific version.
- **Compliance, Audits & Action Plans:** `ComplianceRecord` and `AuditRecord` → `AuditFinding` can each spawn formal `ActionPlan` items. `RiskControlAction` remains lightweight inside Risk Assessments and can optionally link to an organizational `ActionPlan` without duplicating risk mitigation tracking.

---

## F. Duplicate Prevention & Data Integrity Strategy

- **No `StaffUser` / `EmployeeAuth`:** Authentication, passwords, and sessions remain exclusively in `User` and `RefreshToken`.
- **No Duplicate Care Entities:** `ServiceUser`, `ServiceUserAssignment`, `CarePlan*`, `Risk*`, `DailyCareNote*`, and `Medication*` are reused directly.
- **No Hard Deletes:** Workforce, policy, compliance, audit, and action records use status transitions (`ARCHIVED`, `TERMINATED`, `CLOSED`, `CANCELLED`) and `onDelete: Restrict` on primary parent FKs.
- **Optimistic Concurrency:** `PolicyDocument` edits should reuse `expectedVersion` (`409 VERSION_CONFLICT`), and `AuditFinding.findingNumber` should use parent row-level `FOR UPDATE` locking (matching Phase 3.4/3.5).

---

## G. Recommended Migration Dependency Order

1. **Migration 6 (`phase4_hr_staff_recruitment_training`):** `StaffProfile`, `StaffDocument`, `RecruitmentVacancy`, `RecruitmentApplicant`, `TrainingCourse`, `TrainingRecord`.
2. **Migration 7 (`phase5_policies_compliance`):** `PolicyDocument`, `PolicyVersion`, `PolicyAcknowledgement`, `ComplianceRecord`.
3. **Migration 8 (`phase6_audits_action_plans`):** `AuditRecord`, `AuditFinding`, `ActionPlan`.
4. **Phase 7–8 (Dashboards & Reports):** Backend query updates in `dashboardService.js` only (no migration required).

---

## H. RBAC Permission Requirements (Existing 4 Roles Only)

*(Provisional mapping using existing `ADMIN`, `CARE_MANAGER`, `NURSE`, `CARE_WORKER` roles; no new roles introduced.)*

| Module | Proposed Permission Keys | `ADMIN` | `CARE_MANAGER` | `NURSE` | `CARE_WORKER` |
| --- | --- | :---: | :---: | :---: | :---: |
| **HR & Staff** | `hr:view`, `staff_records:view` *(existing)*, `staff_records:manage` | Yes | Yes | No | No |
| **Recruitment** | `recruitment:view` *(existing)*, `recruitment:manage` | Yes | Yes | No | No |
| **Training** | `training:view` *(existing)*, `training:manage` | Yes | Yes | View own* | View own* |
| **Policies** | `policies:view` *(existing)*, `policies:manage`, `policies:acknowledge` | Yes | Yes | View & Ack | View & Ack |
| **Compliance** | `compliance:view` *(existing)*, `compliance:manage` | Yes | Yes | No | No |
| **Audits** | `audits:view` *(existing)*, `audits:manage` | Yes | Yes | No | No |
| **Action Plans** | `action_plans:view` *(existing)*, `action_plans:manage` | Yes | Yes | Assigned only* | No |

*(All `DEMO` accounts remain strictly read-only via `rejectDemoWrites`.)*

---

## I. Dashboard Metrics & Source Tables (`dashboardService.js`)

| Dashboard Widget | Source Table(s) & Query Logic |
| --- | --- |
| **Total Staff** | `staff_profiles` (`COUNT WHERE employmentStatus = 'ACTIVE'`) |
| **Active Clients** | `service_users` (`COUNT WHERE status = 'ACTIVE'`) *(already live)* |
| **Pending Tasks** | `action_plans` (`COUNT WHERE status IN ('OPEN', 'IN_PROGRESS')`) + open `risk_control_actions` |
| **Compliance Overview** | `compliance_records` (counts grouped by `status`: `COMPLIANT`, `DUE_SOON`, `OVERDUE`, `NON_COMPLIANT`) |
| **Upcoming Training** | `training_records` (`WHERE status = 'SCHEDULED'` or `expiryDate <= today + 30d`) |
| **Expiring Documents** | `staff_documents` (`WHERE status IN ('EXPIRING_SOON', 'EXPIRED')` or `expiryDate <= today + 30d`) |
| **Recent Activities** | Live union/feed of `users.lastLoginAt`, recent `daily_care_notes`, and `care_plan_reviews` |
| **Audit Status** | `audit_records` (counts by `status` + open `audit_findings` count) |
| **Medication Alerts** | `medication_administrations` (`WHERE escalationRequired = true` or `outcome IN ('REFUSED', 'OMITTED')` within recent window) |

---

## J. Unresolved Client / Business Decisions

1. **Staff Email & Login Coupling:** Confirm whether `StaffProfile.email` may differ from `User.email` or if all staff eventually get `User` accounts.
2. **Document & Training Expiry Windows:** Confirm exact "Expiring Soon" / "Due Soon" day thresholds (e.g., 30 days) and mandatory `StaffDocument` types.
3. **Policy Acknowledgement Scope:** Confirm whether `PolicyAcknowledgement` applies to all active `User` accounts or specific roles.
4. **`RiskControlAction` vs. `ActionPlan`:** Confirm whether Risk Control Actions should remain separate with optional escalation to `ActionPlan` (recommended) or merge.
5. **Medication Alerts Window:** Confirm time window (e.g., last 24h/7d) and criteria for Dashboard `medicationAlerts`.

---

## K. Risks, Compatibility Concerns & Recommendations

- **Risk — `StaffProfile` vs. `User` Sync:** If a staff member's name or active status changes in HR, document whether `User.isActive` should also be deactivated automatically or managed separately by `ADMIN`.
- **Compatibility:** All 19 existing Phase 1–3.5 models, migrations, APIs, and `dashboardService.js` response contracts remain 100% backward-compatible.
- **Recommendation:** Implement in sequential migrations (`Migration 6` → `Migration 7` → `Migration 8` → `Dashboard Wiring`) after resolving Section J decisions.

---

## Final Recommendation

**`READY FOR PROJECT LEAD REVIEW`**

No `schema.prisma`, migration, seed, API, or UI files were modified. Awaiting Project Lead approval before starting Phase 4.

