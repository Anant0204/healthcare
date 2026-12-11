-- CreateEnum
CREATE TYPE "RiskLevel" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL');

-- CreateEnum
CREATE TYPE "RiskAssessmentStatus" AS ENUM ('DRAFT', 'ACTIVE', 'UNDER_REVIEW', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "RiskControlActionStatus" AS ENUM ('OPEN', 'IN_PROGRESS', 'COMPLETED');

-- CreateEnum
CREATE TYPE "ShiftType" AS ENUM ('MORNING', 'AFTERNOON', 'EVENING', 'NIGHT');

-- CreateEnum
CREATE TYPE "MedicationStatus" AS ENUM ('ACTIVE', 'ON_HOLD', 'DISCONTINUED');

-- CreateEnum
CREATE TYPE "MarOutcome" AS ENUM ('ADMINISTERED', 'REFUSED', 'OMITTED', 'SELF_ADMINISTERED', 'UNAVAILABLE', 'OTHER');

-- CreateTable
CREATE TABLE "risk_assessment_templates" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "schemaConfig" JSONB,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "risk_assessment_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "risk_assessments" (
    "id" TEXT NOT NULL,
    "assessmentRef" TEXT NOT NULL,
    "serviceUserId" TEXT NOT NULL,
    "carePlanId" TEXT,
    "templateId" TEXT,
    "category" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "hazardDescription" TEXT NOT NULL,
    "likelihoodScore" INTEGER,
    "severityScore" INTEGER,
    "riskScore" INTEGER,
    "scoringMethodology" TEXT,
    "riskLevel" "RiskLevel" NOT NULL,
    "existingControls" TEXT NOT NULL,
    "additionalControls" TEXT,
    "responsibleUserId" TEXT NOT NULL,
    "status" "RiskAssessmentStatus" NOT NULL DEFAULT 'DRAFT',
    "currentVersion" INTEGER NOT NULL DEFAULT 1,
    "assessedDate" DATE NOT NULL,
    "nextReviewDate" DATE NOT NULL,
    "lastReviewedAt" TIMESTAMP(3),
    "archivedAt" TIMESTAMP(3),
    "createdById" TEXT NOT NULL,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "risk_assessments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "risk_assessment_versions" (
    "id" TEXT NOT NULL,
    "riskAssessmentId" TEXT NOT NULL,
    "versionNumber" INTEGER NOT NULL,
    "snapshot" JSONB NOT NULL,
    "changeReason" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "risk_assessment_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "risk_control_actions" (
    "id" TEXT NOT NULL,
    "riskAssessmentId" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "ownerUserId" TEXT NOT NULL,
    "dueDate" DATE,
    "status" "RiskControlActionStatus" NOT NULL DEFAULT 'OPEN',
    "completedAt" TIMESTAMP(3),
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "risk_control_actions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "daily_care_notes" (
    "id" TEXT NOT NULL,
    "serviceUserId" TEXT NOT NULL,
    "carePlanId" TEXT,
    "recordedById" TEXT NOT NULL,
    "activityAt" TIMESTAMP(3) NOT NULL,
    "shiftType" "ShiftType",
    "category" TEXT NOT NULL,
    "noteText" TEXT NOT NULL,
    "structuredDetails" JSONB,
    "hasConcern" BOOLEAN NOT NULL DEFAULT false,
    "escalationRequired" BOOLEAN NOT NULL DEFAULT false,
    "escalationNotes" TEXT,
    "handoverHighlight" BOOLEAN NOT NULL DEFAULT false,
    "isAmended" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "daily_care_notes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "daily_care_note_amendments" (
    "id" TEXT NOT NULL,
    "dailyCareNoteId" TEXT NOT NULL,
    "amendmentNumber" INTEGER NOT NULL,
    "amendmentText" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "amendedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "daily_care_note_amendments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "medication_records" (
    "id" TEXT NOT NULL,
    "serviceUserId" TEXT NOT NULL,
    "medicationName" TEXT NOT NULL,
    "dose" TEXT NOT NULL,
    "route" TEXT NOT NULL,
    "frequency" TEXT NOT NULL,
    "instructions" TEXT,
    "isPrn" BOOLEAN NOT NULL DEFAULT false,
    "prnIndication" TEXT,
    "scheduledTimes" JSONB,
    "startDate" DATE NOT NULL,
    "endDate" DATE,
    "status" "MedicationStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdById" TEXT NOT NULL,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "medication_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "medication_administrations" (
    "id" TEXT NOT NULL,
    "medicationRecordId" TEXT NOT NULL,
    "serviceUserId" TEXT NOT NULL,
    "medicationNameSnapshot" TEXT NOT NULL,
    "doseSnapshot" TEXT NOT NULL,
    "routeSnapshot" TEXT NOT NULL,
    "frequencySnapshot" TEXT NOT NULL,
    "instructionsSnapshot" TEXT,
    "isPrnSnapshot" BOOLEAN NOT NULL,
    "scheduledFor" TIMESTAMP(3),
    "administeredAt" TIMESTAMP(3) NOT NULL,
    "outcome" "MarOutcome" NOT NULL,
    "outcomeReason" TEXT,
    "prnReason" TEXT,
    "escalationRequired" BOOLEAN NOT NULL DEFAULT false,
    "escalationNotes" TEXT,
    "administeredById" TEXT NOT NULL,
    "witnessedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "medication_administrations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "medication_administration_corrections" (
    "id" TEXT NOT NULL,
    "administrationId" TEXT NOT NULL,
    "correctionNumber" INTEGER NOT NULL,
    "previousValues" JSONB NOT NULL,
    "correctedValues" JSONB NOT NULL,
    "correctionReason" TEXT NOT NULL,
    "correctedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "medication_administration_corrections_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "risk_assessment_templates_code_key" ON "risk_assessment_templates"("code");

-- CreateIndex
CREATE UNIQUE INDEX "risk_assessments_assessmentRef_key" ON "risk_assessments"("assessmentRef");

-- CreateIndex
CREATE INDEX "risk_assessments_serviceUserId_status_idx" ON "risk_assessments"("serviceUserId", "status");

-- CreateIndex
CREATE INDEX "risk_assessments_nextReviewDate_idx" ON "risk_assessments"("nextReviewDate");

-- CreateIndex
CREATE INDEX "risk_assessments_carePlanId_idx" ON "risk_assessments"("carePlanId");

-- CreateIndex
CREATE INDEX "risk_assessments_responsibleUserId_idx" ON "risk_assessments"("responsibleUserId");

-- CreateIndex
CREATE INDEX "risk_assessment_versions_riskAssessmentId_idx" ON "risk_assessment_versions"("riskAssessmentId");

-- CreateIndex
CREATE UNIQUE INDEX "risk_assessment_versions_riskAssessmentId_versionNumber_key" ON "risk_assessment_versions"("riskAssessmentId", "versionNumber");

-- CreateIndex
CREATE INDEX "risk_control_actions_riskAssessmentId_status_idx" ON "risk_control_actions"("riskAssessmentId", "status");

-- CreateIndex
CREATE INDEX "risk_control_actions_ownerUserId_idx" ON "risk_control_actions"("ownerUserId");

-- CreateIndex
CREATE INDEX "daily_care_notes_serviceUserId_activityAt_idx" ON "daily_care_notes"("serviceUserId", "activityAt");

-- CreateIndex
CREATE INDEX "daily_care_notes_recordedById_idx" ON "daily_care_notes"("recordedById");

-- CreateIndex
CREATE INDEX "daily_care_notes_hasConcern_escalationRequired_idx" ON "daily_care_notes"("hasConcern", "escalationRequired");

-- CreateIndex
CREATE INDEX "daily_care_note_amendments_dailyCareNoteId_createdAt_idx" ON "daily_care_note_amendments"("dailyCareNoteId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "daily_care_note_amendments_dailyCareNoteId_amendmentNumber_key" ON "daily_care_note_amendments"("dailyCareNoteId", "amendmentNumber");

-- CreateIndex
CREATE INDEX "medication_records_serviceUserId_status_idx" ON "medication_records"("serviceUserId", "status");

-- CreateIndex
CREATE INDEX "medication_administrations_serviceUserId_administeredAt_idx" ON "medication_administrations"("serviceUserId", "administeredAt");

-- CreateIndex
CREATE INDEX "medication_administrations_medicationRecordId_scheduledFor_idx" ON "medication_administrations"("medicationRecordId", "scheduledFor");

-- CreateIndex
CREATE INDEX "medication_administrations_administeredById_idx" ON "medication_administrations"("administeredById");

-- CreateIndex
CREATE INDEX "medication_administration_corrections_administrationId_crea_idx" ON "medication_administration_corrections"("administrationId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "medication_administration_corrections_administrationId_corr_key" ON "medication_administration_corrections"("administrationId", "correctionNumber");

-- AddForeignKey
ALTER TABLE "risk_assessment_templates" ADD CONSTRAINT "risk_assessment_templates_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "risk_assessments" ADD CONSTRAINT "risk_assessments_serviceUserId_fkey" FOREIGN KEY ("serviceUserId") REFERENCES "service_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "risk_assessments" ADD CONSTRAINT "risk_assessments_carePlanId_fkey" FOREIGN KEY ("carePlanId") REFERENCES "care_plans"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "risk_assessments" ADD CONSTRAINT "risk_assessments_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "risk_assessment_templates"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "risk_assessments" ADD CONSTRAINT "risk_assessments_responsibleUserId_fkey" FOREIGN KEY ("responsibleUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "risk_assessments" ADD CONSTRAINT "risk_assessments_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "risk_assessments" ADD CONSTRAINT "risk_assessments_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "risk_assessment_versions" ADD CONSTRAINT "risk_assessment_versions_riskAssessmentId_fkey" FOREIGN KEY ("riskAssessmentId") REFERENCES "risk_assessments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "risk_assessment_versions" ADD CONSTRAINT "risk_assessment_versions_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "risk_control_actions" ADD CONSTRAINT "risk_control_actions_riskAssessmentId_fkey" FOREIGN KEY ("riskAssessmentId") REFERENCES "risk_assessments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "risk_control_actions" ADD CONSTRAINT "risk_control_actions_ownerUserId_fkey" FOREIGN KEY ("ownerUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "risk_control_actions" ADD CONSTRAINT "risk_control_actions_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "daily_care_notes" ADD CONSTRAINT "daily_care_notes_serviceUserId_fkey" FOREIGN KEY ("serviceUserId") REFERENCES "service_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "daily_care_notes" ADD CONSTRAINT "daily_care_notes_carePlanId_fkey" FOREIGN KEY ("carePlanId") REFERENCES "care_plans"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "daily_care_notes" ADD CONSTRAINT "daily_care_notes_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "daily_care_note_amendments" ADD CONSTRAINT "daily_care_note_amendments_dailyCareNoteId_fkey" FOREIGN KEY ("dailyCareNoteId") REFERENCES "daily_care_notes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "daily_care_note_amendments" ADD CONSTRAINT "daily_care_note_amendments_amendedById_fkey" FOREIGN KEY ("amendedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "medication_records" ADD CONSTRAINT "medication_records_serviceUserId_fkey" FOREIGN KEY ("serviceUserId") REFERENCES "service_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "medication_records" ADD CONSTRAINT "medication_records_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "medication_records" ADD CONSTRAINT "medication_records_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "medication_administrations" ADD CONSTRAINT "medication_administrations_medicationRecordId_fkey" FOREIGN KEY ("medicationRecordId") REFERENCES "medication_records"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "medication_administrations" ADD CONSTRAINT "medication_administrations_serviceUserId_fkey" FOREIGN KEY ("serviceUserId") REFERENCES "service_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "medication_administrations" ADD CONSTRAINT "medication_administrations_administeredById_fkey" FOREIGN KEY ("administeredById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "medication_administrations" ADD CONSTRAINT "medication_administrations_witnessedById_fkey" FOREIGN KEY ("witnessedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "medication_administration_corrections" ADD CONSTRAINT "medication_administration_corrections_administrationId_fkey" FOREIGN KEY ("administrationId") REFERENCES "medication_administrations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "medication_administration_corrections" ADD CONSTRAINT "medication_administration_corrections_correctedById_fkey" FOREIGN KEY ("correctedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
