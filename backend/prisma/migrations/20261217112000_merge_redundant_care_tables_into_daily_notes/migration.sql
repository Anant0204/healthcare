-- Guard: refuse to drop any of the 3 care tables if they contain existing rows.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM "personal_care_records") THEN
    RAISE EXCEPTION 'Cannot drop personal_care_records: table is not empty';
  END IF;
  IF EXISTS (SELECT 1 FROM "behaviour_records") THEN
    RAISE EXCEPTION 'Cannot drop behaviour_records: table is not empty';
  END IF;
  IF EXISTS (SELECT 1 FROM "one_to_one_support_records") THEN
    RAISE EXCEPTION 'Cannot drop one_to_one_support_records: table is not empty';
  END IF;
END
$$;

DROP TABLE "personal_care_records";
DROP TABLE "behaviour_records";
DROP TABLE "one_to_one_support_records";
DROP TYPE IF EXISTS "PersonalCareType";

