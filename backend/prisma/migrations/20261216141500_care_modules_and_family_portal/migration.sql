-- CreateEnum
CREATE TYPE "FoodNutritionRecordType" AS ENUM ('FOOD_FLUID_CHART', 'NUTRITION_MONITORING', 'DIETARY_REQUIREMENT', 'MEAL_RECORD', 'WEIGHT_MONITORING');

-- CreateEnum
CREATE TYPE "ClinicalObservationCategory" AS ENUM ('HEALTH_OBSERVATION', 'PHYSICAL_HEALTH', 'MENTAL_HEALTH', 'PRESENTATION_CHANGE', 'CLINICAL_COMMS', 'WELLBEING_MONITORING');

-- CreateEnum
CREATE TYPE "PersonalCareType" AS ENUM ('PERSONAL_CARE', 'HYGIENE_SUPPORT', 'DAILY_LIVING_ACTIVITY', 'INDEPENDENCE_MONITORING');

-- CreateEnum
CREATE TYPE "ActivityShareVisibility" AS ENUM ('STAFF_ONLY', 'AUTHORISED_FAMILY');

-- CreateEnum
CREATE TYPE "AppointmentStatus" AS ENUM ('SCHEDULED', 'COMPLETED', 'CANCELLED', 'RESCHEDULED');

-- CreateEnum
CREATE TYPE "IncidentCategory" AS ENUM ('INCIDENT', 'ACCIDENT', 'SAFEGUARDING_CONCERN', 'SELF_HARM_CONCERN', 'NEAR_MISS');

-- CreateEnum
CREATE TYPE "IncidentSeverity" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL');

-- CreateEnum
CREATE TYPE "IncidentStatus" AS ENUM ('OPEN', 'UNDER_REVIEW', 'FOLLOW_UP_REQUIRED', 'CLOSED');

-- CreateEnum
CREATE TYPE "HandoverDirection" AS ENUM ('INCOMING', 'OUTGOING');

-- CreateEnum
CREATE TYPE "DailyTaskStatus" AS ENUM ('PENDING', 'COMPLETED', 'SKIPPED', 'OVERDUE');

-- CreateEnum
CREATE TYPE "FamilyAccountStatus" AS ENUM ('INVITED', 'ACTIVE', 'SUSPENDED', 'DEACTIVATED');

-- CreateEnum
CREATE TYPE "FamilyAccountTokenType" AS ENUM ('PASSWORD_RESET', 'EMAIL_CHANGE');

-- CreateEnum
CREATE TYPE "FamilyLinkStatus" AS ENUM ('PENDING_INVITE', 'ACTIVE', 'SUSPENDED', 'REVOKED');

-- CreateEnum
CREATE TYPE "FamilyRelationshipType" AS ENUM ('SPOUSE_PARTNER', 'PARENT', 'CHILD', 'SIBLING', 'NEXT_OF_KIN', 'LEGAL_GUARDIAN', 'LPA_ATTORNEY', 'COURT_DEPUTY', 'OTHER_AUTHORISED');

-- CreateEnum
CREATE TYPE "FamilyConsentStatus" AS ENUM ('PENDING', 'GRANTED', 'DECLINED', 'WITHDRAWN');

-- CreateEnum
CREATE TYPE "ServiceUserCapacityStatus" AS ENUM ('HAS_CAPACITY', 'LACKS_CAPACITY_BEST_INTERESTS', 'ASSESSMENT_PENDING');

-- CreateEnum
CREATE TYPE "LegalAuthorityType" AS ENUM ('NONE', 'SERVICE_USER_CONSENT', 'LPA_HEALTH_AND_WELFARE', 'COURT_APPOINTED_DEPUTY', 'BEST_INTERESTS_DECISION');

-- CreateEnum
CREATE TYPE "FamilyPortalModule" AS ENUM ('CARE_UPDATES', 'APPOINTMENTS', 'CARE_PLANS', 'ACTIVITIES', 'MESSAGES', 'DOCUMENTS', 'FEEDBACK', 'CONCERNS', 'NOTIFICATIONS');

-- CreateEnum
CREATE TYPE "FamilyPublicationStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'WITHDRAWN');

-- CreateEnum
CREATE TYPE "FamilyFeedbackType" AS ENUM ('COMPLIMENT', 'SUGGESTION', 'QUESTION', 'CONCERN');

-- CreateEnum
CREATE TYPE "FamilyFeedbackStatus" AS ENUM ('OPEN', 'IN_REVIEW', 'RESPONDED', 'CLOSED');

-- CreateTable
CREATE TABLE "food_nutrition_records" (
    "id" TEXT NOT NULL,
    "serviceUserId" TEXT NOT NULL,
    "carePlanId" TEXT,
    "riskAssessmentId" TEXT,
    "recordType" "FoodNutritionRecordType" NOT NULL,
    "recordedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "mealType" TEXT,
    "foodItems" TEXT,
    "intakeAmount" TEXT,
    "fluidMl" INTEGER,
    "weightKg" DOUBLE PRECISION,
    "bmi" DOUBLE PRECISION,
    "dietaryNotes" TEXT,
    "concernFlag" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,
    "recordedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "food_nutrition_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "clinical_observations" (
    "id" TEXT NOT NULL,
    "serviceUserId" TEXT NOT NULL,
    "category" "ClinicalObservationCategory" NOT NULL,
    "recordedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "title" TEXT NOT NULL,
    "temperatureC" DOUBLE PRECISION,
    "pulseBpm" INTEGER,
    "bloodPressure" TEXT,
    "respiratoryRate" INTEGER,
    "oxygenSatPct" INTEGER,
    "bloodGlucose" DOUBLE PRECISION,
    "moodScore" INTEGER,
    "observationNotes" TEXT NOT NULL,
    "followUpRequired" BOOLEAN NOT NULL DEFAULT false,
    "followUpNotes" TEXT,
    "recordedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "clinical_observations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "personal_care_records" (
    "id" TEXT NOT NULL,
    "serviceUserId" TEXT NOT NULL,
    "supportType" "PersonalCareType" NOT NULL,
    "recordedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "assistanceLevel" TEXT NOT NULL,
    "dignityChecked" BOOLEAN NOT NULL DEFAULT true,
    "independenceNotes" TEXT,
    "notes" TEXT NOT NULL,
    "recordedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "personal_care_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "service_user_activities" (
    "id" TEXT NOT NULL,
    "serviceUserId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "description" TEXT,
    "engagementLevel" TEXT,
    "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "visibility" "ActivityShareVisibility" NOT NULL DEFAULT 'STAFF_ONLY',
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "service_user_activities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "service_user_appointments" (
    "id" TEXT NOT NULL,
    "serviceUserId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "appointmentType" TEXT NOT NULL,
    "clinicianOrOrg" TEXT,
    "location" TEXT,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3),
    "status" "AppointmentStatus" NOT NULL DEFAULT 'SCHEDULED',
    "outcomeNotes" TEXT,
    "cancellationReason" TEXT,
    "shareWithFamily" BOOLEAN NOT NULL DEFAULT false,
    "familyVisibleNote" TEXT,
    "internalNote" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "service_user_appointments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "incident_reports" (
    "id" TEXT NOT NULL,
    "serviceUserId" TEXT NOT NULL,
    "category" "IncidentCategory" NOT NULL,
    "severity" "IncidentSeverity" NOT NULL DEFAULT 'MEDIUM',
    "status" "IncidentStatus" NOT NULL DEFAULT 'OPEN',
    "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "location" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "immediateAction" TEXT,
    "followUpActions" TEXT,
    "safeguardingReferralRef" TEXT,
    "recordedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "incident_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shift_handovers" (
    "id" TEXT NOT NULL,
    "serviceUserId" TEXT,
    "direction" "HandoverDirection" NOT NULL,
    "shiftDate" DATE NOT NULL,
    "shiftType" "ShiftType" NOT NULL,
    "summary" TEXT NOT NULL,
    "importantUpdates" TEXT,
    "outstandingTasks" TEXT,
    "risksAndConcerns" TEXT,
    "recordedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "shift_handovers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "behaviour_records" (
    "id" TEXT NOT NULL,
    "serviceUserId" TEXT NOT NULL,
    "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "severity" "IncidentSeverity" NOT NULL DEFAULT 'LOW',
    "antecedent" TEXT NOT NULL,
    "behaviour" TEXT NOT NULL,
    "consequence" TEXT NOT NULL,
    "deEscalationUsed" TEXT,
    "followUpNotes" TEXT,
    "recordedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "behaviour_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "one_to_one_support_records" (
    "id" TEXT NOT NULL,
    "serviceUserId" TEXT NOT NULL,
    "sessionDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "durationMinutes" INTEGER NOT NULL,
    "supportFocus" TEXT NOT NULL,
    "sessionSummary" TEXT NOT NULL,
    "progressNotes" TEXT,
    "goalsLinked" TEXT,
    "recordedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "one_to_one_support_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "daily_task_checks" (
    "id" TEXT NOT NULL,
    "serviceUserId" TEXT NOT NULL,
    "taskDate" DATE NOT NULL,
    "shiftType" "ShiftType" NOT NULL DEFAULT 'MORNING',
    "category" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "status" "DailyTaskStatus" NOT NULL DEFAULT 'PENDING',
    "notes" TEXT,
    "createdById" TEXT NOT NULL,
    "completedById" TEXT,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "daily_task_checks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "family_accounts" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
    "phone" TEXT,
    "preferredContactMethod" TEXT,
    "addressLine1" TEXT,
    "city" TEXT,
    "postcode" TEXT,
    "status" "FamilyAccountStatus" NOT NULL DEFAULT 'INVITED',
    "emailVerifiedAt" TIMESTAMP(3),
    "lastLoginAt" TIMESTAMP(3),
    "failedLoginAttempts" INTEGER NOT NULL DEFAULT 0,
    "lockedUntil" TIMESTAMP(3),
    "deactivatedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "family_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "family_refresh_tokens" (
    "id" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "familyId" TEXT NOT NULL,
    "familyAccountId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "replacedByTokenHash" TEXT,
    "userAgent" TEXT,
    "ipAddress" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "family_refresh_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "family_account_tokens" (
    "id" TEXT NOT NULL,
    "familyAccountId" TEXT NOT NULL,
    "type" "FamilyAccountTokenType" NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "pendingEmail" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "family_account_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "service_user_family_links" (
    "id" TEXT NOT NULL,
    "serviceUserId" TEXT NOT NULL,
    "familyAccountId" TEXT NOT NULL,
    "relationshipType" "FamilyRelationshipType" NOT NULL,
    "isPrimaryNextOfKin" BOOLEAN NOT NULL DEFAULT false,
    "status" "FamilyLinkStatus" NOT NULL DEFAULT 'PENDING_INVITE',
    "notes" TEXT,
    "createdById" TEXT NOT NULL,
    "revokedById" TEXT,
    "revokedAt" TIMESTAMP(3),
    "revocationReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "service_user_family_links_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "family_invitations" (
    "id" TEXT NOT NULL,
    "linkId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "invitedEmail" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "acceptedAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "invitedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "family_invitations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "family_consent_records" (
    "id" TEXT NOT NULL,
    "linkId" TEXT NOT NULL,
    "consentStatus" "FamilyConsentStatus" NOT NULL DEFAULT 'PENDING',
    "capacityStatus" "ServiceUserCapacityStatus" NOT NULL,
    "legalAuthorityType" "LegalAuthorityType" NOT NULL DEFAULT 'NONE',
    "authorityReference" TEXT,
    "evidenceNotes" TEXT,
    "verifiedById" TEXT,
    "verifiedAt" TIMESTAMP(3),
    "effectiveFrom" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewDate" DATE,
    "withdrawnAt" TIMESTAMP(3),
    "withdrawnById" TEXT,
    "withdrawalReason" TEXT,
    "isCurrent" BOOLEAN NOT NULL DEFAULT true,
    "recordedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "family_consent_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "service_user_family_permissions" (
    "id" TEXT NOT NULL,
    "linkId" TEXT NOT NULL,
    "module" "FamilyPortalModule" NOT NULL,
    "canView" BOOLEAN NOT NULL DEFAULT false,
    "canInteract" BOOLEAN NOT NULL DEFAULT false,
    "updatedById" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "service_user_family_permissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "family_care_updates" (
    "id" TEXT NOT NULL,
    "serviceUserId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "summaryText" TEXT NOT NULL,
    "wellbeingMood" TEXT,
    "category" TEXT,
    "status" "FamilyPublicationStatus" NOT NULL DEFAULT 'DRAFT',
    "publishedAt" TIMESTAMP(3),
    "withdrawnAt" TIMESTAMP(3),
    "publishedById" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "family_care_updates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "family_care_plan_shares" (
    "id" TEXT NOT NULL,
    "serviceUserId" TEXT NOT NULL,
    "carePlanId" TEXT NOT NULL,
    "sourceVersion" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "approvedSummary" TEXT NOT NULL,
    "goalsSummary" TEXT,
    "status" "FamilyPublicationStatus" NOT NULL DEFAULT 'DRAFT',
    "approvedById" TEXT NOT NULL,
    "publishedAt" TIMESTAMP(3),
    "withdrawnAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "family_care_plan_shares_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "family_shared_documents" (
    "id" TEXT NOT NULL,
    "serviceUserId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "description" TEXT,
    "originalFilename" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "storageProvider" TEXT NOT NULL DEFAULT 'LOCAL_PRIVATE',
    "storageKey" TEXT NOT NULL,
    "checksumSha256" TEXT NOT NULL,
    "status" "FamilyPublicationStatus" NOT NULL DEFAULT 'DRAFT',
    "uploadedById" TEXT NOT NULL,
    "withdrawnById" TEXT,
    "publishedAt" TIMESTAMP(3),
    "withdrawnAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "family_shared_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "family_conversations" (
    "id" TEXT NOT NULL,
    "serviceUserId" TEXT NOT NULL,
    "linkId" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "isClosed" BOOLEAN NOT NULL DEFAULT false,
    "lastMessageAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "family_conversations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "family_messages" (
    "id" TEXT NOT NULL,
    "conversationId" TEXT NOT NULL,
    "senderType" TEXT NOT NULL,
    "senderFamilyId" TEXT,
    "senderStaffId" TEXT,
    "body" TEXT NOT NULL,
    "readByFamilyAt" TIMESTAMP(3),
    "readByStaffAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "family_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "family_notifications" (
    "id" TEXT NOT NULL,
    "familyAccountId" TEXT NOT NULL,
    "linkId" TEXT,
    "serviceUserId" TEXT,
    "module" "FamilyPortalModule" NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "targetPath" TEXT,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "family_notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "family_feedback_items" (
    "id" TEXT NOT NULL,
    "serviceUserId" TEXT NOT NULL,
    "linkId" TEXT NOT NULL,
    "type" "FamilyFeedbackType" NOT NULL,
    "subject" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "status" "FamilyFeedbackStatus" NOT NULL DEFAULT 'OPEN',
    "staffResponse" TEXT,
    "respondedById" TEXT,
    "respondedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "family_feedback_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "family_audit_logs" (
    "id" TEXT NOT NULL,
    "serviceUserId" TEXT,
    "familyAccountId" TEXT,
    "actorType" TEXT NOT NULL,
    "actorUserId" TEXT,
    "action" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT,
    "metadata" JSONB,
    "ipAddress" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "family_audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "food_nutrition_records_serviceUserId_recordType_recordedAt_idx" ON "food_nutrition_records"("serviceUserId", "recordType", "recordedAt");

-- CreateIndex
CREATE INDEX "food_nutrition_records_recordedById_idx" ON "food_nutrition_records"("recordedById");

-- CreateIndex
CREATE INDEX "clinical_observations_serviceUserId_category_recordedAt_idx" ON "clinical_observations"("serviceUserId", "category", "recordedAt");

-- CreateIndex
CREATE INDEX "clinical_observations_recordedById_idx" ON "clinical_observations"("recordedById");

-- CreateIndex
CREATE INDEX "personal_care_records_serviceUserId_supportType_recordedAt_idx" ON "personal_care_records"("serviceUserId", "supportType", "recordedAt");

-- CreateIndex
CREATE INDEX "personal_care_records_recordedById_idx" ON "personal_care_records"("recordedById");

-- CreateIndex
CREATE INDEX "service_user_activities_serviceUserId_visibility_occurredAt_idx" ON "service_user_activities"("serviceUserId", "visibility", "occurredAt");

-- CreateIndex
CREATE INDEX "service_user_appointments_serviceUserId_startsAt_idx" ON "service_user_appointments"("serviceUserId", "startsAt");

-- CreateIndex
CREATE INDEX "service_user_appointments_serviceUserId_shareWithFamily_sta_idx" ON "service_user_appointments"("serviceUserId", "shareWithFamily", "startsAt");

-- CreateIndex
CREATE INDEX "incident_reports_serviceUserId_category_occurredAt_idx" ON "incident_reports"("serviceUserId", "category", "occurredAt");

-- CreateIndex
CREATE INDEX "incident_reports_status_severity_idx" ON "incident_reports"("status", "severity");

-- CreateIndex
CREATE INDEX "shift_handovers_serviceUserId_shiftDate_idx" ON "shift_handovers"("serviceUserId", "shiftDate");

-- CreateIndex
CREATE INDEX "shift_handovers_shiftDate_shiftType_idx" ON "shift_handovers"("shiftDate", "shiftType");

-- CreateIndex
CREATE INDEX "behaviour_records_serviceUserId_occurredAt_idx" ON "behaviour_records"("serviceUserId", "occurredAt");

-- CreateIndex
CREATE INDEX "one_to_one_support_records_serviceUserId_sessionDate_idx" ON "one_to_one_support_records"("serviceUserId", "sessionDate");

-- CreateIndex
CREATE INDEX "daily_task_checks_serviceUserId_taskDate_status_idx" ON "daily_task_checks"("serviceUserId", "taskDate", "status");

-- CreateIndex
CREATE UNIQUE INDEX "family_accounts_email_key" ON "family_accounts"("email");

-- CreateIndex
CREATE INDEX "family_accounts_status_idx" ON "family_accounts"("status");

-- CreateIndex
CREATE UNIQUE INDEX "family_refresh_tokens_tokenHash_key" ON "family_refresh_tokens"("tokenHash");

-- CreateIndex
CREATE INDEX "family_refresh_tokens_familyAccountId_idx" ON "family_refresh_tokens"("familyAccountId");

-- CreateIndex
CREATE INDEX "family_refresh_tokens_familyId_idx" ON "family_refresh_tokens"("familyId");

-- CreateIndex
CREATE INDEX "family_refresh_tokens_expiresAt_idx" ON "family_refresh_tokens"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "family_account_tokens_tokenHash_key" ON "family_account_tokens"("tokenHash");

-- CreateIndex
CREATE INDEX "family_account_tokens_familyAccountId_type_idx" ON "family_account_tokens"("familyAccountId", "type");

-- CreateIndex
CREATE INDEX "family_account_tokens_expiresAt_idx" ON "family_account_tokens"("expiresAt");

-- CreateIndex
CREATE INDEX "service_user_family_links_familyAccountId_status_idx" ON "service_user_family_links"("familyAccountId", "status");

-- CreateIndex
CREATE INDEX "service_user_family_links_serviceUserId_status_idx" ON "service_user_family_links"("serviceUserId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "service_user_family_links_serviceUserId_familyAccountId_key" ON "service_user_family_links"("serviceUserId", "familyAccountId");

-- CreateIndex
CREATE UNIQUE INDEX "family_invitations_tokenHash_key" ON "family_invitations"("tokenHash");

-- CreateIndex
CREATE INDEX "family_invitations_linkId_idx" ON "family_invitations"("linkId");

-- CreateIndex
CREATE INDEX "family_invitations_expiresAt_idx" ON "family_invitations"("expiresAt");

-- CreateIndex
CREATE INDEX "family_consent_records_linkId_isCurrent_idx" ON "family_consent_records"("linkId", "isCurrent");

-- CreateIndex
CREATE INDEX "family_consent_records_consentStatus_idx" ON "family_consent_records"("consentStatus");

-- CreateIndex
CREATE INDEX "family_consent_records_reviewDate_idx" ON "family_consent_records"("reviewDate");

-- CreateIndex
CREATE INDEX "service_user_family_permissions_linkId_idx" ON "service_user_family_permissions"("linkId");

-- CreateIndex
CREATE UNIQUE INDEX "service_user_family_permissions_linkId_module_key" ON "service_user_family_permissions"("linkId", "module");

-- CreateIndex
CREATE INDEX "family_care_updates_serviceUserId_status_publishedAt_idx" ON "family_care_updates"("serviceUserId", "status", "publishedAt");

-- CreateIndex
CREATE INDEX "family_care_plan_shares_serviceUserId_status_idx" ON "family_care_plan_shares"("serviceUserId", "status");

-- CreateIndex
CREATE INDEX "family_care_plan_shares_carePlanId_idx" ON "family_care_plan_shares"("carePlanId");

-- CreateIndex
CREATE UNIQUE INDEX "family_shared_documents_storageKey_key" ON "family_shared_documents"("storageKey");

-- CreateIndex
CREATE INDEX "family_shared_documents_serviceUserId_status_idx" ON "family_shared_documents"("serviceUserId", "status");

-- CreateIndex
CREATE INDEX "family_conversations_linkId_lastMessageAt_idx" ON "family_conversations"("linkId", "lastMessageAt");

-- CreateIndex
CREATE INDEX "family_conversations_serviceUserId_lastMessageAt_idx" ON "family_conversations"("serviceUserId", "lastMessageAt");

-- CreateIndex
CREATE INDEX "family_messages_conversationId_createdAt_idx" ON "family_messages"("conversationId", "createdAt");

-- CreateIndex
CREATE INDEX "family_notifications_familyAccountId_readAt_createdAt_idx" ON "family_notifications"("familyAccountId", "readAt", "createdAt");

-- CreateIndex
CREATE INDEX "family_notifications_linkId_createdAt_idx" ON "family_notifications"("linkId", "createdAt");

-- CreateIndex
CREATE INDEX "family_feedback_items_serviceUserId_type_status_idx" ON "family_feedback_items"("serviceUserId", "type", "status");

-- CreateIndex
CREATE INDEX "family_feedback_items_linkId_createdAt_idx" ON "family_feedback_items"("linkId", "createdAt");

-- CreateIndex
CREATE INDEX "family_audit_logs_serviceUserId_createdAt_idx" ON "family_audit_logs"("serviceUserId", "createdAt");

-- CreateIndex
CREATE INDEX "family_audit_logs_familyAccountId_createdAt_idx" ON "family_audit_logs"("familyAccountId", "createdAt");

-- CreateIndex
CREATE INDEX "family_audit_logs_action_createdAt_idx" ON "family_audit_logs"("action", "createdAt");

-- AddForeignKey
ALTER TABLE "food_nutrition_records" ADD CONSTRAINT "food_nutrition_records_serviceUserId_fkey" FOREIGN KEY ("serviceUserId") REFERENCES "service_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "food_nutrition_records" ADD CONSTRAINT "food_nutrition_records_carePlanId_fkey" FOREIGN KEY ("carePlanId") REFERENCES "care_plans"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "food_nutrition_records" ADD CONSTRAINT "food_nutrition_records_riskAssessmentId_fkey" FOREIGN KEY ("riskAssessmentId") REFERENCES "risk_assessments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "food_nutrition_records" ADD CONSTRAINT "food_nutrition_records_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clinical_observations" ADD CONSTRAINT "clinical_observations_serviceUserId_fkey" FOREIGN KEY ("serviceUserId") REFERENCES "service_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clinical_observations" ADD CONSTRAINT "clinical_observations_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "personal_care_records" ADD CONSTRAINT "personal_care_records_serviceUserId_fkey" FOREIGN KEY ("serviceUserId") REFERENCES "service_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "personal_care_records" ADD CONSTRAINT "personal_care_records_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "service_user_activities" ADD CONSTRAINT "service_user_activities_serviceUserId_fkey" FOREIGN KEY ("serviceUserId") REFERENCES "service_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "service_user_activities" ADD CONSTRAINT "service_user_activities_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "service_user_appointments" ADD CONSTRAINT "service_user_appointments_serviceUserId_fkey" FOREIGN KEY ("serviceUserId") REFERENCES "service_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "service_user_appointments" ADD CONSTRAINT "service_user_appointments_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "incident_reports" ADD CONSTRAINT "incident_reports_serviceUserId_fkey" FOREIGN KEY ("serviceUserId") REFERENCES "service_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "incident_reports" ADD CONSTRAINT "incident_reports_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shift_handovers" ADD CONSTRAINT "shift_handovers_serviceUserId_fkey" FOREIGN KEY ("serviceUserId") REFERENCES "service_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shift_handovers" ADD CONSTRAINT "shift_handovers_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "behaviour_records" ADD CONSTRAINT "behaviour_records_serviceUserId_fkey" FOREIGN KEY ("serviceUserId") REFERENCES "service_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "behaviour_records" ADD CONSTRAINT "behaviour_records_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "one_to_one_support_records" ADD CONSTRAINT "one_to_one_support_records_serviceUserId_fkey" FOREIGN KEY ("serviceUserId") REFERENCES "service_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "one_to_one_support_records" ADD CONSTRAINT "one_to_one_support_records_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "daily_task_checks" ADD CONSTRAINT "daily_task_checks_serviceUserId_fkey" FOREIGN KEY ("serviceUserId") REFERENCES "service_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "daily_task_checks" ADD CONSTRAINT "daily_task_checks_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "daily_task_checks" ADD CONSTRAINT "daily_task_checks_completedById_fkey" FOREIGN KEY ("completedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "family_refresh_tokens" ADD CONSTRAINT "family_refresh_tokens_familyAccountId_fkey" FOREIGN KEY ("familyAccountId") REFERENCES "family_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "family_account_tokens" ADD CONSTRAINT "family_account_tokens_familyAccountId_fkey" FOREIGN KEY ("familyAccountId") REFERENCES "family_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "service_user_family_links" ADD CONSTRAINT "service_user_family_links_serviceUserId_fkey" FOREIGN KEY ("serviceUserId") REFERENCES "service_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "service_user_family_links" ADD CONSTRAINT "service_user_family_links_familyAccountId_fkey" FOREIGN KEY ("familyAccountId") REFERENCES "family_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "service_user_family_links" ADD CONSTRAINT "service_user_family_links_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "service_user_family_links" ADD CONSTRAINT "service_user_family_links_revokedById_fkey" FOREIGN KEY ("revokedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "family_invitations" ADD CONSTRAINT "family_invitations_linkId_fkey" FOREIGN KEY ("linkId") REFERENCES "service_user_family_links"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "family_invitations" ADD CONSTRAINT "family_invitations_invitedById_fkey" FOREIGN KEY ("invitedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "family_consent_records" ADD CONSTRAINT "family_consent_records_linkId_fkey" FOREIGN KEY ("linkId") REFERENCES "service_user_family_links"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "family_consent_records" ADD CONSTRAINT "family_consent_records_verifiedById_fkey" FOREIGN KEY ("verifiedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "family_consent_records" ADD CONSTRAINT "family_consent_records_withdrawnById_fkey" FOREIGN KEY ("withdrawnById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "family_consent_records" ADD CONSTRAINT "family_consent_records_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "service_user_family_permissions" ADD CONSTRAINT "service_user_family_permissions_linkId_fkey" FOREIGN KEY ("linkId") REFERENCES "service_user_family_links"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "service_user_family_permissions" ADD CONSTRAINT "service_user_family_permissions_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "family_care_updates" ADD CONSTRAINT "family_care_updates_serviceUserId_fkey" FOREIGN KEY ("serviceUserId") REFERENCES "service_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "family_care_updates" ADD CONSTRAINT "family_care_updates_publishedById_fkey" FOREIGN KEY ("publishedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "family_care_updates" ADD CONSTRAINT "family_care_updates_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "family_care_plan_shares" ADD CONSTRAINT "family_care_plan_shares_serviceUserId_fkey" FOREIGN KEY ("serviceUserId") REFERENCES "service_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "family_care_plan_shares" ADD CONSTRAINT "family_care_plan_shares_carePlanId_fkey" FOREIGN KEY ("carePlanId") REFERENCES "care_plans"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "family_care_plan_shares" ADD CONSTRAINT "family_care_plan_shares_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "family_shared_documents" ADD CONSTRAINT "family_shared_documents_serviceUserId_fkey" FOREIGN KEY ("serviceUserId") REFERENCES "service_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "family_shared_documents" ADD CONSTRAINT "family_shared_documents_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "family_shared_documents" ADD CONSTRAINT "family_shared_documents_withdrawnById_fkey" FOREIGN KEY ("withdrawnById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "family_conversations" ADD CONSTRAINT "family_conversations_serviceUserId_fkey" FOREIGN KEY ("serviceUserId") REFERENCES "service_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "family_conversations" ADD CONSTRAINT "family_conversations_linkId_fkey" FOREIGN KEY ("linkId") REFERENCES "service_user_family_links"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "family_messages" ADD CONSTRAINT "family_messages_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "family_conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "family_messages" ADD CONSTRAINT "family_messages_senderFamilyId_fkey" FOREIGN KEY ("senderFamilyId") REFERENCES "family_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "family_messages" ADD CONSTRAINT "family_messages_senderStaffId_fkey" FOREIGN KEY ("senderStaffId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "family_notifications" ADD CONSTRAINT "family_notifications_familyAccountId_fkey" FOREIGN KEY ("familyAccountId") REFERENCES "family_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "family_notifications" ADD CONSTRAINT "family_notifications_linkId_fkey" FOREIGN KEY ("linkId") REFERENCES "service_user_family_links"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "family_notifications" ADD CONSTRAINT "family_notifications_serviceUserId_fkey" FOREIGN KEY ("serviceUserId") REFERENCES "service_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "family_feedback_items" ADD CONSTRAINT "family_feedback_items_serviceUserId_fkey" FOREIGN KEY ("serviceUserId") REFERENCES "service_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "family_feedback_items" ADD CONSTRAINT "family_feedback_items_linkId_fkey" FOREIGN KEY ("linkId") REFERENCES "service_user_family_links"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "family_feedback_items" ADD CONSTRAINT "family_feedback_items_respondedById_fkey" FOREIGN KEY ("respondedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "family_audit_logs" ADD CONSTRAINT "family_audit_logs_serviceUserId_fkey" FOREIGN KEY ("serviceUserId") REFERENCES "service_users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "family_audit_logs" ADD CONSTRAINT "family_audit_logs_familyAccountId_fkey" FOREIGN KEY ("familyAccountId") REFERENCES "family_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
