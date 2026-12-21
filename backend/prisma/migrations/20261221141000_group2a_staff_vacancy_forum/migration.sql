-- AlterTable
ALTER TABLE "staff_profiles"
ADD COLUMN "nextOfKinName" TEXT,
ADD COLUMN "nextOfKinRelationship" TEXT,
ADD COLUMN "nextOfKinPhone" TEXT,
ADD COLUMN "nextOfKinEmail" TEXT,
ADD COLUMN "nextOfKinAddress" TEXT,
ADD COLUMN "disabilityNotes" TEXT,
ADD COLUMN "allergies" TEXT,
ADD COLUMN "reasonableAdjustments" TEXT;

-- AlterTable
ALTER TABLE "recruitment_vacancies"
ADD COLUMN "payType" TEXT,
ADD COLUMN "payMin" DECIMAL(10,2),
ADD COLUMN "payMax" DECIMAL(10,2),
ADD COLUMN "requirements" TEXT;

-- AlterTable
ALTER TABLE "forum_topics"
ADD COLUMN "allowedDepartments" TEXT[] DEFAULT ARRAY[]::TEXT[];
