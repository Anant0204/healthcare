-- CreateEnum
CREATE TYPE "AuditFrequency" AS ENUM ('WEEKLY', 'MONTHLY', 'QUARTERLY', 'SIX_MONTHLY', 'YEARLY');

-- CreateEnum
CREATE TYPE "AuditAnswerResult" AS ENUM ('COMPLIANT', 'NON_COMPLIANT', 'NOT_APPLICABLE');

-- CreateTable
CREATE TABLE "audit_templates" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "auditType" TEXT NOT NULL,
    "frequency" "AuditFrequency" NOT NULL DEFAULT 'MONTHLY',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdById" TEXT NOT NULL,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "audit_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_template_sections" (
    "id" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "audit_template_sections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_template_questions" (
    "id" TEXT NOT NULL,
    "sectionId" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "guidance" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "audit_template_questions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_answers" (
    "id" TEXT NOT NULL,
    "auditId" TEXT NOT NULL,
    "templateQuestionId" TEXT,
    "sectionTitle" TEXT NOT NULL,
    "questionText" TEXT NOT NULL,
    "sectionOrder" INTEGER NOT NULL DEFAULT 0,
    "questionOrder" INTEGER NOT NULL DEFAULT 0,
    "result" "AuditAnswerResult",
    "evidence" TEXT,
    "answeredById" TEXT,
    "answeredAt" TIMESTAMP(3),

    CONSTRAINT "audit_answers_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "audit_records"
ADD COLUMN "templateId" TEXT,
ADD COLUMN "frequency" "AuditFrequency",
ADD COLUMN "nextDueDate" DATE,
ADD COLUMN "scorePercent" DECIMAL(5,2),
ADD COLUMN "managerReviewNotes" TEXT,
ADD COLUMN "signedOffById" TEXT,
ADD COLUMN "signedOffAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "audit_findings"
ADD COLUMN "answerId" TEXT;

-- CreateIndex
CREATE INDEX "audit_templates_isActive_frequency_idx" ON "audit_templates"("isActive", "frequency");

-- CreateIndex
CREATE INDEX "audit_template_sections_templateId_sortOrder_idx" ON "audit_template_sections"("templateId", "sortOrder");

-- CreateIndex
CREATE INDEX "audit_template_questions_sectionId_sortOrder_idx" ON "audit_template_questions"("sectionId", "sortOrder");

-- CreateIndex
CREATE INDEX "audit_answers_auditId_sectionOrder_questionOrder_idx" ON "audit_answers"("auditId", "sectionOrder", "questionOrder");

-- CreateIndex
CREATE INDEX "audit_records_templateId_idx" ON "audit_records"("templateId");

-- AddForeignKey
ALTER TABLE "audit_templates" ADD CONSTRAINT "audit_templates_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_templates" ADD CONSTRAINT "audit_templates_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_template_sections" ADD CONSTRAINT "audit_template_sections_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "audit_templates"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_template_questions" ADD CONSTRAINT "audit_template_questions_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "audit_template_sections"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_answers" ADD CONSTRAINT "audit_answers_auditId_fkey" FOREIGN KEY ("auditId") REFERENCES "audit_records"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_answers" ADD CONSTRAINT "audit_answers_templateQuestionId_fkey" FOREIGN KEY ("templateQuestionId") REFERENCES "audit_template_questions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_answers" ADD CONSTRAINT "audit_answers_answeredById_fkey" FOREIGN KEY ("answeredById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_records" ADD CONSTRAINT "audit_records_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "audit_templates"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_records" ADD CONSTRAINT "audit_records_signedOffById_fkey" FOREIGN KEY ("signedOffById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_findings" ADD CONSTRAINT "audit_findings_answerId_fkey" FOREIGN KEY ("answerId") REFERENCES "audit_answers"("id") ON DELETE SET NULL ON UPDATE CASCADE;
