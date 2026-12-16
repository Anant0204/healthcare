# Beaumont Connect Family Portal — Phase 1 Database Design (Validated & Corrected)

**Date:** 2026-12-16  
**Status:** Proposed Design Only (STRICT DESIGN-ONLY — `backend/prisma/schema.prisma` and live DB NOT modified)  
**Target ORM / DB:** Prisma 6.5.0 + PostgreSQL (UUID primary keys, snake_case `@@map` tables)

---

## 1. Model Count Reconciliation & Storage Decision

- **Exact Proposed New Model Count:** **17 models** (all additive; 0 existing tables altered structurally).
  1. `FamilyAccount` (`family_accounts`)
  2. `FamilyRefreshToken` (`family_refresh_tokens`)
  3. `FamilyAccountToken` (`family_account_tokens`) — password reset & email-change verification tokens
  4. `ServiceUserFamilyLink` (`service_user_family_links`)
  5. `FamilyInvitation` (`family_invitations`)
  6. `FamilyConsentRecord` (`family_consent_records`)
  7. `ServiceUserFamilyPermission` (`service_user_family_permissions`)
  8. `FamilyCareUpdate` (`family_care_updates`)
  9. `FamilyCarePlanShare` (`family_care_plan_shares`)
  10. `ServiceUserAppointment` (`service_user_appointments`)
  11. `ServiceUserActivity` (`service_user_activities`)
  12. `FamilySharedDocument` (`family_shared_documents`)
  13. `FamilyConversation` (`family_conversations`)
  14. `FamilyMessage` (`family_messages`)
  15. `FamilyNotification` (`family_notifications`)
  16. `FamilyFeedbackItem` (`family_feedback_items`)
  17. `FamilyAuditLog` (`family_audit_logs`)
- **Storage Architecture Decision:** **`FamilySharedDocument` directly owns storage metadata** (`storageProvider`, `storageKey`, `checksumSha256`, `mimeType`, `sizeBytes`, `originalFilename`) rather than introducing a separate `StorageObject` table. Each shared family document has a strict 1:1 relationship with its private binary file, avoiding extra joins and simplifying access/withdrawal checks.

---

## 2. Entity Relationship Diagram (ERD)

```mermaid
erDiagram
  ServiceUser ||--o{ ServiceUserFamilyLink : "has links"
  FamilyAccount ||--o{ ServiceUserFamilyLink : "linked to"
  FamilyAccount ||--o{ FamilyRefreshToken : "sessions"
  FamilyAccount ||--o{ FamilyAccountToken : "reset/email tokens"
  ServiceUserFamilyLink ||--o{ FamilyInvitation : "invites"
  ServiceUserFamilyLink ||--o{ FamilyConsentRecord : "consent history"
  ServiceUserFamilyLink ||--o{ ServiceUserFamilyPermission : "module permissions"

  ServiceUser ||--o{ FamilyCareUpdate : "published updates"
  ServiceUser ||--o{ FamilyCarePlanShare : "approved shares"
  CarePlan ||--o{ FamilyCarePlanShare : "source plan"
  ServiceUser ||--o{ ServiceUserAppointment : "appointments"
  ServiceUser ||--o{ ServiceUserActivity : "activities"
  ServiceUser ||--o{ FamilySharedDocument : "shared docs"

  ServiceUser ||--o{ FamilyConversation : "conversations"
  ServiceUserFamilyLink ||--o{ FamilyConversation : "participates"
  FamilyConversation ||--o{ FamilyMessage : "messages"

  FamilyAccount ||--o{ FamilyNotification : "notifications"
  ServiceUserFamilyLink ||--o{ FamilyNotification : "link-scoped"
  ServiceUser ||--o{ FamilyFeedbackItem : "feedback & concerns"
  ServiceUserFamilyLink ||--o{ FamilyFeedbackItem : "submitted by"
  ServiceUser ||--o{ FamilyAuditLog : "audit events"
  FamilyAccount ||--o{ FamilyAuditLog : "subject/actor"
```

---

## 3. Existing Model Inverse Relations Mapping (Additive in Phase 2)

To satisfy Prisma's bidirectional relation requirement, the following inverse relation fields will be added to existing models in Phase 2 (no existing columns or constraints changed):

- **On `User` (`backend/prisma/schema.prisma:47-121`):**
  - `createdFamilyLinks ServiceUserFamilyLink[] @relation("FamilyLinkCreatedBy")`
  - `revokedFamilyLinks ServiceUserFamilyLink[] @relation("FamilyLinkRevokedBy")`
  - `sentFamilyInvites FamilyInvitation[] @relation("FamilyInviteCreatedBy")`
  - `recordedFamilyConsents FamilyConsentRecord[] @relation("FamilyConsentRecordedBy")`
  - `verifiedFamilyConsents FamilyConsentRecord[] @relation("FamilyConsentVerifiedBy")`
  - `withdrawnFamilyConsents FamilyConsentRecord[] @relation("FamilyConsentWithdrawnBy")`
  - `updatedFamilyPermissions ServiceUserFamilyPermission[] @relation("FamilyPermissionUpdatedBy")`
  - `createdFamilyUpdates FamilyCareUpdate[] @relation("FamilyUpdateCreatedBy")`
  - `publishedFamilyUpdates FamilyCareUpdate[] @relation("FamilyUpdatePublishedBy")`
  - `approvedFamilyPlanShares FamilyCarePlanShare[] @relation("FamilyPlanApprovedBy")`
  - `createdAppointments ServiceUserAppointment[] @relation("AppointmentCreatedBy")`
  - `createdActivities ServiceUserActivity[] @relation("ActivityCreatedBy")`
  - `uploadedFamilyDocs FamilySharedDocument[] @relation("FamilyDocUploadedBy")`
  - `withdrawnFamilyDocs FamilySharedDocument[] @relation("FamilyDocWithdrawnBy")`
  - `sentFamilyMessages FamilyMessage[] @relation("StaffFamilyMessageSender")`
  - `respondedFamilyFeedback FamilyFeedbackItem[] @relation("FamilyFeedbackRespondedBy")`
- **On `ServiceUser` (`backend/prisma/schema.prisma:148-188`):**
  - `familyLinks ServiceUserFamilyLink[]`
  - `familyCareUpdates FamilyCareUpdate[]`
  - `familyCarePlanShares FamilyCarePlanShare[]`
  - `appointments ServiceUserAppointment[]`
  - `activities ServiceUserActivity[]`
  - `familySharedDocuments FamilySharedDocument[]`
  - `familyConversations FamilyConversation[]`
  - `familyNotifications FamilyNotification[]`
  - `familyFeedbackItems FamilyFeedbackItem[]`
  - `familyAuditLogs FamilyAuditLog[]`
- **On `CarePlan` (`backend/prisma/schema.prisma:203-238`):**
  - `familyShares FamilyCarePlanShare[]`
- **`DailyCareNote`:** Zero relations to family tables (remains strictly internal).

---

## 4. Proposed Prisma Enums & 17 Models

```prisma
enum FamilyAccountStatus { INVITED ACTIVE SUSPENDED DEACTIVATED }
enum FamilyAccountTokenType { PASSWORD_RESET EMAIL_CHANGE }
enum FamilyLinkStatus { PENDING_INVITE ACTIVE SUSPENDED REVOKED }
enum FamilyRelationshipType { SPOUSE_PARTNER PARENT CHILD SIBLING NEXT_OF_KIN LEGAL_GUARDIAN LPA_ATTORNEY COURT_DEPUTY OTHER_AUTHORISED }
enum FamilyConsentStatus { PENDING GRANTED DECLINED WITHDRAWN }
enum ServiceUserCapacityStatus { HAS_CAPACITY LACKS_CAPACITY_BEST_INTERESTS ASSESSMENT_PENDING }
enum LegalAuthorityType { NONE SERVICE_USER_CONSENT LPA_HEALTH_AND_WELFARE COURT_APPOINTED_DEPUTY BEST_INTERESTS_DECISION }
enum FamilyPortalModule { CARE_UPDATES APPOINTMENTS CARE_PLANS ACTIVITIES MESSAGES DOCUMENTS FEEDBACK CONCERNS NOTIFICATIONS }
enum FamilyPublicationStatus { DRAFT PUBLISHED WITHDRAWN }
enum AppointmentStatus { SCHEDULED COMPLETED CANCELLED RESCHEDULED }
enum ActivityShareVisibility { STAFF_ONLY AUTHORISED_FAMILY }
enum FamilyFeedbackType { COMPLIMENT SUGGESTION QUESTION CONCERN }
enum FamilyFeedbackStatus { OPEN IN_REVIEW RESPONDED CLOSED }

model FamilyAccount {
  id                     String              @id @default(uuid())
  email                  String              @unique
  passwordHash           String?
  firstName              String
  lastName               String
  phone                  String?
  preferredContactMethod String?
  addressLine1           String?
  city                   String?
  postcode               String?
  status                 FamilyAccountStatus @default(INVITED)
  emailVerifiedAt        DateTime?
  lastLoginAt            DateTime?
  failedLoginAttempts    Int                 @default(0)
  lockedUntil            DateTime?
  deactivatedAt          DateTime?
  createdAt              DateTime            @default(now())
  updatedAt              DateTime            @updatedAt

  refreshTokens          FamilyRefreshToken[]
  accountTokens          FamilyAccountToken[]
  serviceUserLinks       ServiceUserFamilyLink[]
  notifications          FamilyNotification[]
  sentMessages           FamilyMessage[]     @relation("FamilyMessageSender")
  auditLogs              FamilyAuditLog[]

  @@index([status])
  @@map("family_accounts")
}

model FamilyRefreshToken {
  id                  String        @id @default(uuid())
  tokenHash           String        @unique
  familyId            String
  familyAccountId     String
  familyAccount       FamilyAccount @relation(fields: [familyAccountId], references: [id], onDelete: Cascade)
  expiresAt           DateTime
  revokedAt           DateTime?
  replacedByTokenHash String?
  userAgent           String?
  ipAddress           String?
  createdAt           DateTime      @default(now())

  @@index([familyAccountId])
  @@index([familyId])
  @@index([expiresAt])
  @@map("family_refresh_tokens")
}

model FamilyAccountToken {
  id              String                 @id @default(uuid())
  familyAccountId String
  familyAccount   FamilyAccount          @relation(fields: [familyAccountId], references: [id], onDelete: Cascade)
  type            FamilyAccountTokenType
  tokenHash       String                 @unique
  pendingEmail    String?                // Populated for EMAIL_CHANGE tokens
  expiresAt       DateTime
  usedAt          DateTime?
  createdAt       DateTime               @default(now())

  @@index([familyAccountId, type])
  @@index([expiresAt])
  @@map("family_account_tokens")
}

model ServiceUserFamilyLink {
  id                  String                 @id @default(uuid())
  serviceUserId       String
  serviceUser         ServiceUser            @relation(fields: [serviceUserId], references: [id], onDelete: Restrict)
  familyAccountId     String
  familyAccount       FamilyAccount          @relation(fields: [familyAccountId], references: [id], onDelete: Restrict)
  relationshipType    FamilyRelationshipType
  isPrimaryNextOfKin  Boolean                @default(false)
  status              FamilyLinkStatus       @default(PENDING_INVITE)
  notes               String?
  createdById         String
  createdBy           User                   @relation("FamilyLinkCreatedBy", fields: [createdById], references: [id], onDelete: Restrict)
  revokedById         String?
  revokedBy           User?                  @relation("FamilyLinkRevokedBy", fields: [revokedById], references: [id], onDelete: SetNull)
  revokedAt           DateTime?
  revocationReason    String?
  createdAt           DateTime               @default(now())
  updatedAt           DateTime               @updatedAt

  invitations         FamilyInvitation[]
  consentRecords      FamilyConsentRecord[]
  modulePermissions   ServiceUserFamilyPermission[]
  conversations       FamilyConversation[]
  notifications       FamilyNotification[]
  feedbackItems       FamilyFeedbackItem[]

  @@unique([serviceUserId, familyAccountId])
  @@index([familyAccountId, status])
  @@index([serviceUserId, status])
  @@map("service_user_family_links")
}

model FamilyInvitation {
  id             String                @id @default(uuid())
  linkId         String
  link           ServiceUserFamilyLink @relation(fields: [linkId], references: [id], onDelete: Cascade)
  tokenHash      String                @unique
  invitedEmail   String
  expiresAt      DateTime
  acceptedAt     DateTime?
  revokedAt      DateTime?
  invitedById    String
  invitedBy      User                  @relation("FamilyInviteCreatedBy", fields: [invitedById], references: [id], onDelete: Restrict)
  createdAt      DateTime              @default(now())

  @@index([linkId])
  @@index([expiresAt])
  @@map("family_invitations")
}

model FamilyConsentRecord {
  id                   String                    @id @default(uuid())
  linkId               String
  link                 ServiceUserFamilyLink     @relation(fields: [linkId], references: [id], onDelete: Restrict)
  consentStatus        FamilyConsentStatus       @default(PENDING)
  capacityStatus       ServiceUserCapacityStatus
  legalAuthorityType   LegalAuthorityType        @default(NONE)
  authorityReference   String?
  evidenceNotes        String?
  verifiedById         String?
  verifiedBy           User?                     @relation("FamilyConsentVerifiedBy", fields: [verifiedById], references: [id], onDelete: SetNull)
  verifiedAt           DateTime?
  effectiveFrom        DateTime                  @default(now())
  reviewDate           DateTime?                 @db.Date
  withdrawnAt          DateTime?
  withdrawnById        String?
  withdrawnBy          User?                     @relation("FamilyConsentWithdrawnBy", fields: [withdrawnById], references: [id], onDelete: SetNull)
  withdrawalReason     String?
  isCurrent            Boolean                   @default(true)
  recordedById         String
  recordedBy           User                      @relation("FamilyConsentRecordedBy", fields: [recordedById], references: [id], onDelete: Restrict)
  createdAt            DateTime                  @default(now())

  // NOTE: Raw SQL partial unique index on ("linkId") WHERE "isCurrent" = true
  // guarantees at most one active consent record per ServiceUserFamilyLink.
  @@index([linkId, isCurrent])
  @@index([consentStatus])
  @@index([reviewDate])
  @@map("family_consent_records")
}

model ServiceUserFamilyPermission {
  id          String                @id @default(uuid())
  linkId      String
  link        ServiceUserFamilyLink @relation(fields: [linkId], references: [id], onDelete: Cascade)
  module      FamilyPortalModule
  canView     Boolean               @default(false)
  canInteract Boolean               @default(false)
  updatedById String
  updatedBy   User                  @relation("FamilyPermissionUpdatedBy", fields: [updatedById], references: [id], onDelete: Restrict)
  updatedAt   DateTime              @updatedAt

  @@unique([linkId, module])
  @@index([linkId])
  @@map("service_user_family_permissions")
}

model FamilyCareUpdate {
  id             String                  @id @default(uuid())
  serviceUserId  String
  serviceUser    ServiceUser             @relation(fields: [serviceUserId], references: [id], onDelete: Restrict)
  title          String
  summaryText    String
  wellbeingMood  String?
  category       String?
  status         FamilyPublicationStatus @default(DRAFT)
  publishedAt    DateTime?
  withdrawnAt    DateTime?
  publishedById  String?
  publishedBy    User?                   @relation("FamilyUpdatePublishedBy", fields: [publishedById], references: [id], onDelete: SetNull)
  createdById    String
  createdBy      User                    @relation("FamilyUpdateCreatedBy", fields: [createdById], references: [id], onDelete: Restrict)
  createdAt      DateTime                @default(now())
  updatedAt      DateTime                @updatedAt

  @@index([serviceUserId, status, publishedAt])
  @@map("family_care_updates")
}

model FamilyCarePlanShare {
  id               String                  @id @default(uuid())
  serviceUserId    String
  serviceUser      ServiceUser             @relation(fields: [serviceUserId], references: [id], onDelete: Restrict)
  carePlanId       String
  carePlan         CarePlan                @relation(fields: [carePlanId], references: [id], onDelete: Restrict)
  sourceVersion    Int
  title            String
  approvedSummary  String
  goalsSummary     String?
  status           FamilyPublicationStatus @default(DRAFT)
  approvedById     String
  approvedBy       User                    @relation("FamilyPlanApprovedBy", fields: [approvedById], references: [id], onDelete: Restrict)
  publishedAt      DateTime?
  withdrawnAt      DateTime?
  createdAt        DateTime                @default(now())
  updatedAt        DateTime                @updatedAt

  @@index([serviceUserId, status])
  @@index([carePlanId])
  @@map("family_care_plan_shares")
}

model ServiceUserAppointment {
  id                String            @id @default(uuid())
  serviceUserId     String
  serviceUser       ServiceUser       @relation(fields: [serviceUserId], references: [id], onDelete: Restrict)
  title             String
  appointmentType   String
  location          String?
  startsAt          DateTime
  endsAt            DateTime?
  status            AppointmentStatus @default(SCHEDULED)
  cancellationReason String?
  shareWithFamily   Boolean           @default(false)
  familyVisibleNote String?
  internalNote      String?
  createdById       String
  createdBy         User              @relation("AppointmentCreatedBy", fields: [createdById], references: [id], onDelete: Restrict)
  createdAt         DateTime          @default(now())
  updatedAt         DateTime          @updatedAt

  @@index([serviceUserId, startsAt])
  @@index([serviceUserId, shareWithFamily, startsAt])
  @@map("service_user_appointments")
}

model ServiceUserActivity {
  id            String                  @id @default(uuid())
  serviceUserId String
  serviceUser   ServiceUser             @relation(fields: [serviceUserId], references: [id], onDelete: Restrict)
  title         String
  category      String
  description   String?
  occurredAt    DateTime
  visibility    ActivityShareVisibility @default(STAFF_ONLY)
  createdById   String
  createdBy     User                    @relation("ActivityCreatedBy", fields: [createdById], references: [id], onDelete: Restrict)
  createdAt     DateTime                @default(now())
  updatedAt     DateTime                @updatedAt

  @@index([serviceUserId, visibility, occurredAt])
  @@map("service_user_activities")
}

model FamilySharedDocument {
  id               String                  @id @default(uuid())
  serviceUserId    String
  serviceUser      ServiceUser             @relation(fields: [serviceUserId], references: [id], onDelete: Restrict)
  title            String
  category         String
  description      String?
  originalFilename String
  mimeType         String
  sizeBytes        Int
  storageProvider  String                  @default("LOCAL_PRIVATE") // LOCAL_PRIVATE | S3
  storageKey       String                  @unique
  checksumSha256   String
  status           FamilyPublicationStatus @default(DRAFT)
  uploadedById     String
  uploadedBy       User                    @relation("FamilyDocUploadedBy", fields: [uploadedById], references: [id], onDelete: Restrict)
  withdrawnById    String?
  withdrawnBy      User?                   @relation("FamilyDocWithdrawnBy", fields: [withdrawnById], references: [id], onDelete: SetNull)
  publishedAt      DateTime?
  withdrawnAt      DateTime?
  createdAt        DateTime                @default(now())

  @@index([serviceUserId, status])
  @@map("family_shared_documents")
}

model FamilyConversation {
  id            String                @id @default(uuid())
  serviceUserId String
  serviceUser   ServiceUser           @relation(fields: [serviceUserId], references: [id], onDelete: Restrict)
  linkId        String
  link          ServiceUserFamilyLink @relation(fields: [linkId], references: [id], onDelete: Restrict)
  subject       String
  isClosed      Boolean               @default(false)
  lastMessageAt DateTime              @default(now())
  createdAt     DateTime              @default(now())

  messages      FamilyMessage[]

  @@index([linkId, lastMessageAt])
  @@index([serviceUserId, lastMessageAt])
  @@map("family_conversations")
}

model FamilyMessage {
  id             String             @id @default(uuid())
  conversationId String
  conversation   FamilyConversation @relation(fields: [conversationId], references: [id], onDelete: Cascade)
  senderType     String             // 'FAMILY' | 'STAFF'
  senderFamilyId String?
  senderFamily   FamilyAccount?     @relation("FamilyMessageSender", fields: [senderFamilyId], references: [id], onDelete: SetNull)
  senderStaffId  String?
  senderStaff    User?              @relation("StaffFamilyMessageSender", fields: [senderStaffId], references: [id], onDelete: SetNull)
  body           String
  readByFamilyAt DateTime?
  readByStaffAt  DateTime?
  createdAt      DateTime           @default(now())

  @@index([conversationId, createdAt])
  @@map("family_messages")
}

model FamilyNotification {
  id              String                 @id @default(uuid())
  familyAccountId String
  familyAccount   FamilyAccount          @relation(fields: [familyAccountId], references: [id], onDelete: Cascade)
  linkId          String?
  link            ServiceUserFamilyLink? @relation(fields: [linkId], references: [id], onDelete: Cascade)
  serviceUserId   String?
  serviceUser     ServiceUser?           @relation(fields: [serviceUserId], references: [id], onDelete: Cascade)
  module          FamilyPortalModule
  title           String                 // Generic non-PHI title only
  message         String                 // Generic non-PHI summary only
  targetPath      String?
  readAt          DateTime?
  createdAt       DateTime               @default(now())

  @@index([familyAccountId, readAt, createdAt])
  @@index([linkId, createdAt])
  @@map("family_notifications")
}

model FamilyFeedbackItem {
  id            String                @id @default(uuid())
  serviceUserId String
  serviceUser   ServiceUser           @relation(fields: [serviceUserId], references: [id], onDelete: Restrict)
  linkId        String
  link          ServiceUserFamilyLink @relation(fields: [linkId], references: [id], onDelete: Restrict)
  type          FamilyFeedbackType
  subject       String
  description   String
  status        FamilyFeedbackStatus  @default(OPEN)
  staffResponse String?
  respondedById String?
  respondedBy   User?                 @relation("FamilyFeedbackRespondedBy", fields: [respondedById], references: [id], onDelete: SetNull)
  respondedAt   DateTime?
  createdAt     DateTime              @default(now())
  updatedAt     DateTime              @updatedAt

  @@index([serviceUserId, type, status])
  @@index([linkId, createdAt])
  @@map("family_feedback_items")
}

model FamilyAuditLog {
  id              String         @id @default(uuid())
  serviceUserId   String?
  serviceUser     ServiceUser?   @relation(fields: [serviceUserId], references: [id], onDelete: SetNull)
  familyAccountId String?
  familyAccount   FamilyAccount? @relation(fields: [familyAccountId], references: [id], onDelete: SetNull)
  actorType       String         // 'STAFF' | 'FAMILY' | 'SYSTEM'
  actorUserId     String?
  action          String
  entityType      String
  entityId        String?
  metadata        Json?
  ipAddress       String?
  createdAt       DateTime       @default(now())

  @@index([serviceUserId, createdAt])
  @@index([familyAccountId, createdAt])
  @@index([action, createdAt])
  @@map("family_audit_logs")
}
```

---

## 5. Single-Current-Consent Constraint, Retention & Deletion Policy

- **Single Current Consent Constraint:** Migration A adds raw SQL partial unique index:
  `CREATE UNIQUE INDEX "family_consent_records_single_current_key" ON "family_consent_records"("linkId") WHERE "isCurrent" = true;`
- **Append-Only Retention:**
  - `FamilyAuditLog` and `FamilyConsentRecord` are **immutable / never hard-deleted** (`FamilyConsentRecord` uses `onDelete: Restrict` on `link` and `recordedBy`).
  - `FamilyAccount` uses soft deactivation (`status: DEACTIVATED`, `deactivatedAt`) so historical messages, feedback, consent evidence, and audit logs remain intact for regulatory inspection.
  - `ServiceUserFamilyLink` uses `REVOKED` status (`onDelete: Restrict` on `serviceUser` and `familyAccount`).
