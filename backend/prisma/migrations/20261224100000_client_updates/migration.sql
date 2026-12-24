-- Risk matrix levels
ALTER TYPE "RiskLevel" ADD VALUE 'LOW_MEDIUM' AFTER 'LOW';
ALTER TYPE "RiskLevel" ADD VALUE 'MEDIUM_HIGH' AFTER 'MEDIUM';

-- NHS number and care contacts
ALTER TABLE "service_users"
ADD COLUMN     "nhsNumber" TEXT,
ADD COLUMN     "doctorName" TEXT,
ADD COLUMN     "doctorPhone" TEXT,
ADD COLUMN     "dentistName" TEXT,
ADD COLUMN     "dentistPhone" TEXT,
ADD COLUMN     "opticianName" TEXT,
ADD COLUMN     "opticianPhone" TEXT,
ADD COLUMN     "localAuthorityName" TEXT,
ADD COLUMN     "localAuthorityPhone" TEXT,
ADD COLUMN     "socialWorkerName" TEXT,
ADD COLUMN     "socialWorkerPhone" TEXT;

-- Staff / service user meeting minutes
ALTER TABLE "compliance_records" ADD COLUMN     "meetingGroup" TEXT;
