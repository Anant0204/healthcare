-- CreateEnum
CREATE TYPE "DiagnosisStatus" AS ENUM ('ACTIVE', 'RESOLVED');

-- CreateEnum
CREATE TYPE "MedicationReviewOutcome" AS ENUM ('CONTINUE', 'CHANGE', 'STOP');

-- AlterTable
ALTER TABLE "incident_reports"
ADD COLUMN "incidentTypes" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
ADD COLUMN "debriefNotes" TEXT,
ADD COLUMN "debriefLearning" TEXT,
ADD COLUMN "debriefById" TEXT,
ADD COLUMN "debriefAt" TIMESTAMP(3),
ADD COLUMN "managementFeedback" TEXT,
ADD COLUMN "signedOffById" TEXT,
ADD COLUMN "signedOffAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "service_user_diagnoses" (
    "id" TEXT NOT NULL,
    "serviceUserId" TEXT NOT NULL,
    "condition" TEXT NOT NULL,
    "diagnosedOn" DATE,
    "status" "DiagnosisStatus" NOT NULL DEFAULT 'ACTIVE',
    "notes" TEXT,
    "createdById" TEXT NOT NULL,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "archivedAt" TIMESTAMP(3),

    CONSTRAINT "service_user_diagnoses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "medication_stock_counts" (
    "id" TEXT NOT NULL,
    "medicationRecordId" TEXT NOT NULL,
    "serviceUserId" TEXT NOT NULL,
    "countedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "quantityCounted" INTEGER NOT NULL,
    "quantityExpected" INTEGER,
    "discrepancyNote" TEXT,
    "nextCountDue" TIMESTAMP(3) NOT NULL,
    "countedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "medication_stock_counts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "medication_reviews" (
    "id" TEXT NOT NULL,
    "medicationRecordId" TEXT NOT NULL,
    "serviceUserId" TEXT NOT NULL,
    "reviewedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "outcome" "MedicationReviewOutcome" NOT NULL,
    "notes" TEXT NOT NULL,
    "nextReviewDate" TIMESTAMP(3),
    "reviewedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "medication_reviews_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "service_user_diagnoses_serviceUserId_idx" ON "service_user_diagnoses"("serviceUserId");

-- CreateIndex
CREATE INDEX "medication_stock_counts_medicationRecordId_countedAt_idx" ON "medication_stock_counts"("medicationRecordId", "countedAt");

-- CreateIndex
CREATE INDEX "medication_stock_counts_serviceUserId_idx" ON "medication_stock_counts"("serviceUserId");

-- CreateIndex
CREATE INDEX "medication_reviews_medicationRecordId_reviewedAt_idx" ON "medication_reviews"("medicationRecordId", "reviewedAt");

-- CreateIndex
CREATE INDEX "medication_reviews_serviceUserId_idx" ON "medication_reviews"("serviceUserId");

-- AddForeignKey
ALTER TABLE "incident_reports" ADD CONSTRAINT "incident_reports_debriefById_fkey" FOREIGN KEY ("debriefById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "incident_reports" ADD CONSTRAINT "incident_reports_signedOffById_fkey" FOREIGN KEY ("signedOffById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "service_user_diagnoses" ADD CONSTRAINT "service_user_diagnoses_serviceUserId_fkey" FOREIGN KEY ("serviceUserId") REFERENCES "service_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "service_user_diagnoses" ADD CONSTRAINT "service_user_diagnoses_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "service_user_diagnoses" ADD CONSTRAINT "service_user_diagnoses_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "medication_stock_counts" ADD CONSTRAINT "medication_stock_counts_medicationRecordId_fkey" FOREIGN KEY ("medicationRecordId") REFERENCES "medication_records"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "medication_stock_counts" ADD CONSTRAINT "medication_stock_counts_serviceUserId_fkey" FOREIGN KEY ("serviceUserId") REFERENCES "service_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "medication_stock_counts" ADD CONSTRAINT "medication_stock_counts_countedById_fkey" FOREIGN KEY ("countedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "medication_reviews" ADD CONSTRAINT "medication_reviews_medicationRecordId_fkey" FOREIGN KEY ("medicationRecordId") REFERENCES "medication_records"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "medication_reviews" ADD CONSTRAINT "medication_reviews_serviceUserId_fkey" FOREIGN KEY ("serviceUserId") REFERENCES "service_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "medication_reviews" ADD CONSTRAINT "medication_reviews_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
