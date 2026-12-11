-- CreateEnum
CREATE TYPE "CarePlanStatus" AS ENUM ('DRAFT', 'ACTIVE', 'UNDER_REVIEW', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "ReviewOutcome" AS ENUM ('NO_CHANGES_REQUIRED', 'UPDATED', 'ESCALATED_FOR_CLINICAL_REVIEW');

-- CreateTable
CREATE TABLE "care_plans" (
    "id" TEXT NOT NULL,
    "planReference" TEXT NOT NULL,
    "serviceUserId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "domain" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "goals" TEXT NOT NULL,
    "supportNeeds" TEXT NOT NULL,
    "preferences" TEXT,
    "status" "CarePlanStatus" NOT NULL DEFAULT 'DRAFT',
    "currentVersion" INTEGER NOT NULL DEFAULT 1,
    "startDate" DATE NOT NULL,
    "nextReviewDate" DATE NOT NULL,
    "lastReviewedAt" TIMESTAMP(3),
    "leadOwnerId" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,
    "updatedById" TEXT,
    "archivedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "care_plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "care_plan_versions" (
    "id" TEXT NOT NULL,
    "carePlanId" TEXT NOT NULL,
    "versionNumber" INTEGER NOT NULL,
    "snapshot" JSONB NOT NULL,
    "changeReason" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "care_plan_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "care_plan_reviews" (
    "id" TEXT NOT NULL,
    "carePlanId" TEXT NOT NULL,
    "reviewedById" TEXT NOT NULL,
    "reviewedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "outcome" "ReviewOutcome" NOT NULL,
    "notes" TEXT NOT NULL,
    "nextReviewDate" DATE NOT NULL,
    "resultingVersion" INTEGER NOT NULL,

    CONSTRAINT "care_plan_reviews_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "care_plans_planReference_key" ON "care_plans"("planReference");

-- CreateIndex
CREATE INDEX "care_plans_serviceUserId_status_idx" ON "care_plans"("serviceUserId", "status");

-- CreateIndex
CREATE INDEX "care_plans_nextReviewDate_idx" ON "care_plans"("nextReviewDate");

-- CreateIndex
CREATE INDEX "care_plans_leadOwnerId_idx" ON "care_plans"("leadOwnerId");

-- CreateIndex
CREATE INDEX "care_plan_versions_carePlanId_idx" ON "care_plan_versions"("carePlanId");

-- CreateIndex
CREATE UNIQUE INDEX "care_plan_versions_carePlanId_versionNumber_key" ON "care_plan_versions"("carePlanId", "versionNumber");

-- CreateIndex
CREATE INDEX "care_plan_reviews_carePlanId_reviewedAt_idx" ON "care_plan_reviews"("carePlanId", "reviewedAt");

-- AddForeignKey
ALTER TABLE "care_plans" ADD CONSTRAINT "care_plans_serviceUserId_fkey" FOREIGN KEY ("serviceUserId") REFERENCES "service_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care_plans" ADD CONSTRAINT "care_plans_leadOwnerId_fkey" FOREIGN KEY ("leadOwnerId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care_plans" ADD CONSTRAINT "care_plans_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care_plans" ADD CONSTRAINT "care_plans_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care_plan_versions" ADD CONSTRAINT "care_plan_versions_carePlanId_fkey" FOREIGN KEY ("carePlanId") REFERENCES "care_plans"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care_plan_versions" ADD CONSTRAINT "care_plan_versions_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care_plan_reviews" ADD CONSTRAINT "care_plan_reviews_carePlanId_fkey" FOREIGN KEY ("carePlanId") REFERENCES "care_plans"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care_plan_reviews" ADD CONSTRAINT "care_plan_reviews_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
