CREATE UNIQUE INDEX IF NOT EXISTS "policy_acknowledgements_version_staff_active_key"
  ON "policy_acknowledgements"("policyVersionId", "staffId")
  WHERE "supersededAt" IS NULL AND "staffId" IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "policy_acknowledgements_version_user_active_key"
  ON "policy_acknowledgements"("policyVersionId", "userId")
  WHERE "supersededAt" IS NULL AND "userId" IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "medication_administrations_record_scheduled_key"
  ON "medication_administrations"("medicationRecordId", "scheduledFor")
  WHERE "scheduledFor" IS NOT NULL;
