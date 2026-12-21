-- CreateTable
CREATE TABLE "staff_supervisions" (
    "id" TEXT NOT NULL,
    "staffProfileId" TEXT NOT NULL,
    "supervisorId" TEXT NOT NULL,
    "sessionType" TEXT NOT NULL,
    "sessionDate" DATE NOT NULL,
    "location" TEXT,
    "wellbeing" TEXT,
    "performance" TEXT,
    "trainingNeeds" TEXT,
    "discussionNotes" TEXT NOT NULL,
    "agreedActions" TEXT,
    "outcome" TEXT,
    "nextSessionDue" DATE,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "submittedAt" TIMESTAMP(3),
    "staffComments" TEXT,
    "staffAgrees" BOOLEAN,
    "acknowledgedAt" TIMESTAMP(3),
    "acknowledgedByUserId" TEXT,
    "createdById" TEXT NOT NULL,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "staff_supervisions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "key_worker_reports" (
    "id" TEXT NOT NULL,
    "serviceUserId" TEXT NOT NULL,
    "keyWorkerId" TEXT NOT NULL,
    "periodStart" DATE NOT NULL,
    "periodEnd" DATE NOT NULL,
    "healthAndWellbeing" TEXT NOT NULL,
    "activitiesAndInterests" TEXT,
    "familyAndRelationships" TEXT,
    "goalsProgress" TEXT,
    "concerns" TEXT,
    "nextSteps" TEXT,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "submittedAt" TIMESTAMP(3),
    "reviewedById" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "reviewNotes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "key_worker_reports_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "staff_supervisions_staffProfileId_sessionDate_idx" ON "staff_supervisions"("staffProfileId", "sessionDate");

-- CreateIndex
CREATE INDEX "staff_supervisions_status_idx" ON "staff_supervisions"("status");

-- CreateIndex
CREATE INDEX "staff_supervisions_nextSessionDue_idx" ON "staff_supervisions"("nextSessionDue");

-- CreateIndex
CREATE INDEX "key_worker_reports_serviceUserId_periodEnd_idx" ON "key_worker_reports"("serviceUserId", "periodEnd");

-- CreateIndex
CREATE INDEX "key_worker_reports_keyWorkerId_idx" ON "key_worker_reports"("keyWorkerId");

-- CreateIndex
CREATE INDEX "key_worker_reports_status_idx" ON "key_worker_reports"("status");

-- AddForeignKey
ALTER TABLE "staff_supervisions" ADD CONSTRAINT "staff_supervisions_staffProfileId_fkey" FOREIGN KEY ("staffProfileId") REFERENCES "staff_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_supervisions" ADD CONSTRAINT "staff_supervisions_supervisorId_fkey" FOREIGN KEY ("supervisorId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_supervisions" ADD CONSTRAINT "staff_supervisions_acknowledgedByUserId_fkey" FOREIGN KEY ("acknowledgedByUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_supervisions" ADD CONSTRAINT "staff_supervisions_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_supervisions" ADD CONSTRAINT "staff_supervisions_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "key_worker_reports" ADD CONSTRAINT "key_worker_reports_serviceUserId_fkey" FOREIGN KEY ("serviceUserId") REFERENCES "service_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "key_worker_reports" ADD CONSTRAINT "key_worker_reports_keyWorkerId_fkey" FOREIGN KEY ("keyWorkerId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "key_worker_reports" ADD CONSTRAINT "key_worker_reports_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
