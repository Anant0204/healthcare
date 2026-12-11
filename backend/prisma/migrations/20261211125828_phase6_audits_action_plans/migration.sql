-- CreateEnum
CREATE TYPE "AuditStatus" AS ENUM ('PLANNED', 'IN_PROGRESS', 'COMPLETED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "FindingSeverity" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL');

-- CreateEnum
CREATE TYPE "FindingStatus" AS ENUM ('OPEN', 'IN_PROGRESS', 'RESOLVED');

-- CreateEnum
CREATE TYPE "ActionPlanSource" AS ENUM ('AUDIT', 'COMPLIANCE', 'RISK', 'GENERAL');

-- CreateEnum
CREATE TYPE "ActionPlanPriority" AS ENUM ('LOW', 'MEDIUM', 'HIGH');

-- CreateEnum
CREATE TYPE "ActionPlanStatus" AS ENUM ('OPEN', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED');

-- CreateTable
CREATE TABLE "audit_records" (
    "id" TEXT NOT NULL,
    "auditRef" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "auditType" TEXT NOT NULL,
    "scopeSummary" TEXT,
    "auditDate" DATE NOT NULL,
    "status" "AuditStatus" NOT NULL DEFAULT 'PLANNED',
    "auditorId" TEXT NOT NULL,
    "serviceUserId" TEXT,
    "completedAt" TIMESTAMP(3),
    "createdById" TEXT NOT NULL,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "audit_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_findings" (
    "id" TEXT NOT NULL,
    "auditId" TEXT NOT NULL,
    "findingNumber" INTEGER NOT NULL,
    "severity" "FindingSeverity" NOT NULL DEFAULT 'MEDIUM',
    "description" TEXT NOT NULL,
    "recommendation" TEXT,
    "status" "FindingStatus" NOT NULL DEFAULT 'OPEN',
    "resolvedAt" TIMESTAMP(3),
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "audit_findings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "action_plans" (
    "id" TEXT NOT NULL,
    "actionRef" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "sourceModule" "ActionPlanSource" NOT NULL DEFAULT 'GENERAL',
    "priority" "ActionPlanPriority" NOT NULL DEFAULT 'MEDIUM',
    "status" "ActionPlanStatus" NOT NULL DEFAULT 'OPEN',
    "dueDate" DATE NOT NULL,
    "completedAt" TIMESTAMP(3),
    "ownerId" TEXT NOT NULL,
    "auditFindingId" TEXT,
    "complianceRecordId" TEXT,
    "riskControlActionId" TEXT,
    "serviceUserId" TEXT,
    "createdById" TEXT NOT NULL,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "action_plans_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "audit_records_auditRef_key" ON "audit_records"("auditRef");

-- CreateIndex
CREATE INDEX "audit_records_status_auditDate_idx" ON "audit_records"("status", "auditDate");

-- CreateIndex
CREATE INDEX "audit_records_auditorId_idx" ON "audit_records"("auditorId");

-- CreateIndex
CREATE INDEX "audit_findings_auditId_status_idx" ON "audit_findings"("auditId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "audit_findings_auditId_findingNumber_key" ON "audit_findings"("auditId", "findingNumber");

-- CreateIndex
CREATE UNIQUE INDEX "action_plans_actionRef_key" ON "action_plans"("actionRef");

-- CreateIndex
CREATE INDEX "action_plans_status_dueDate_idx" ON "action_plans"("status", "dueDate");

-- CreateIndex
CREATE INDEX "action_plans_ownerId_status_idx" ON "action_plans"("ownerId", "status");

-- CreateIndex
CREATE INDEX "action_plans_auditFindingId_idx" ON "action_plans"("auditFindingId");

-- CreateIndex
CREATE INDEX "action_plans_complianceRecordId_idx" ON "action_plans"("complianceRecordId");

-- CreateIndex
CREATE INDEX "action_plans_riskControlActionId_idx" ON "action_plans"("riskControlActionId");

-- AddForeignKey
ALTER TABLE "audit_records" ADD CONSTRAINT "audit_records_auditorId_fkey" FOREIGN KEY ("auditorId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_records" ADD CONSTRAINT "audit_records_serviceUserId_fkey" FOREIGN KEY ("serviceUserId") REFERENCES "service_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_records" ADD CONSTRAINT "audit_records_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_records" ADD CONSTRAINT "audit_records_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_findings" ADD CONSTRAINT "audit_findings_auditId_fkey" FOREIGN KEY ("auditId") REFERENCES "audit_records"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_findings" ADD CONSTRAINT "audit_findings_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "action_plans" ADD CONSTRAINT "action_plans_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "action_plans" ADD CONSTRAINT "action_plans_auditFindingId_fkey" FOREIGN KEY ("auditFindingId") REFERENCES "audit_findings"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "action_plans" ADD CONSTRAINT "action_plans_complianceRecordId_fkey" FOREIGN KEY ("complianceRecordId") REFERENCES "compliance_records"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "action_plans" ADD CONSTRAINT "action_plans_riskControlActionId_fkey" FOREIGN KEY ("riskControlActionId") REFERENCES "risk_control_actions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "action_plans" ADD CONSTRAINT "action_plans_serviceUserId_fkey" FOREIGN KEY ("serviceUserId") REFERENCES "service_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "action_plans" ADD CONSTRAINT "action_plans_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "action_plans" ADD CONSTRAINT "action_plans_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
