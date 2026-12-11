-- CreateEnum
CREATE TYPE "AssignmentSource" AS ENUM ('MANUAL', 'MIGRATION_BACKFILL');

-- CreateTable
CREATE TABLE "service_user_assignments" (
    "id" TEXT NOT NULL,
    "serviceUserId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "assignedById" TEXT,
    "assignmentSource" "AssignmentSource" NOT NULL DEFAULT 'MANUAL',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "startsAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endsAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "service_user_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "service_user_assignments_userId_isActive_idx" ON "service_user_assignments"("userId", "isActive");

-- CreateIndex
CREATE INDEX "service_user_assignments_serviceUserId_isActive_idx" ON "service_user_assignments"("serviceUserId", "isActive");

-- AddForeignKey
ALTER TABLE "service_user_assignments" ADD CONSTRAINT "service_user_assignments_serviceUserId_fkey" FOREIGN KEY ("serviceUserId") REFERENCES "service_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "service_user_assignments" ADD CONSTRAINT "service_user_assignments_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "service_user_assignments" ADD CONSTRAINT "service_user_assignments_assignedById_fkey" FOREIGN KEY ("assignedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Partial Unique Index (Option A: At most one active assignment per serviceUserId + userId pair)
CREATE UNIQUE INDEX "service_user_assignments_active_pair_unique"
ON "service_user_assignments" ("serviceUserId", "userId")
WHERE "isActive" = true;
