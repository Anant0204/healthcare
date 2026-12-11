# Beaumont Ridge — Phase 4–8 Unified Database Schema Design (V4 — Final Focused Validation)

**Document Type:** Design-Only Architecture Specification (Zero `schema.prisma`, migration, seed, API, UI, or database modifications)  
**Supersedes:** [PHASE_4_TO_8_UNIFIED_SCHEMA_DESIGN_V3.md](file:///Users/Software/Kiaan/HealthCare%20New/docs/PHASE_4_TO_8_UNIFIED_SCHEMA_DESIGN_V3.md)  
**Baseline Verified:** 19 existing Prisma models across 5 applied migrations (`HealthCare` PostgreSQL DB, zero schema drift)  
**Roles Preserved:** `ADMIN`, `CARE_MANAGER`, `NURSE`, `CARE_WORKER` (4 roles only; no new roles)

---

## 1. Focused V4 Architecture Resolutions (Closing All Remaining Gaps)

All 9 V2 corrections and 5 V3 resolutions are preserved. Below are the exact fixes for the 5 focused validation issues in V4.

### 1.1 `ActionPlan` Source Consistency (Parent Mutations & Concurrency)

**Vulnerability in V3:**  
V3's `trg_validate_action_plan_service_user` trigger only ran `BEFORE INSERT OR UPDATE ON "action_plans"`. Under `READ COMMITTED`:
1. Updating `AuditRecord.serviceUserId`, `ComplianceRecord.scope`/`serviceUserId`, or `RiskAssessment.serviceUserId` after an `ActionPlan` already existed left existing `ActionPlan.serviceUserId` values silently inconsistent.
2. Concurrent parent update + `ActionPlan` insert/update could read stale parent values before commit.

**V4 Enforcement (Both Directions + Row Locking):**
1. **Child-side trigger (`action_plans`):** Acquire `FOR SHARE` on the referenced parent row (`audit_records`, `compliance_records`, or `risk_assessments`) before validating `NEW."serviceUserId"`. This blocks concurrent parent updates until the `ActionPlan` transaction completes.
2. **Parent-side triggers (`audit_records`, `compliance_records`, `risk_assessments`):** On `BEFORE UPDATE` of `serviceUserId` (or `ComplianceRecord.scope`), PostgreSQL holds the exclusive row lock on the parent row (blocking any concurrent `ActionPlan` `FOR SHARE` until commit, and seeing all previously committed `ActionPlan` rows). The trigger rejects the parent update (`RAISE EXCEPTION`) if any linked `ActionPlan` would become inconsistent:
   - `audit_records`: Reject changing `serviceUserId` if `NEW."serviceUserId" IS NOT NULL` and any linked `ActionPlan` has `serviceUserId IS DISTINCT FROM NEW."serviceUserId"`.
   - `compliance_records`: Reject changing `scope` or `serviceUserId` if any linked `ActionPlan` violates the new `scope`/`serviceUserId` rule.
   - `risk_assessments`: Reject changing `serviceUserId` if any linked `ActionPlan` (via `risk_control_actions`) has `serviceUserId IS DISTINCT FROM NEW."serviceUserId"`.
3. **Service-layer `prisma.$transaction`:** Both `actionPlanService` and parent update services perform the same validation inside `prisma.$transaction` (acquiring `SELECT ... FOR SHARE` / `FOR UPDATE` via `$queryRaw`) so API callers receive clean `400`/`409` responses before hitting DB trigger exceptions.

---

### 1.2 Cross-Table Case-Insensitive Email Uniqueness (`User.email` & `StaffProfile.email`)

**Requirement:**  
`StaffProfile.email` and `User.email` must be case-insensitively unique across both tables, allow the same email for a legitimately linked `User`–`StaffProfile` pair (`StaffProfile.userId = User.id`), and prevent unrelated records from sharing the same normalized email even under concurrent requests.

**V4 PostgreSQL Solution (No Separate Identity Table Needed):**
1. **Single-table functional unique indexes** (Migration 6):
   - `CREATE UNIQUE INDEX "staff_profiles_email_lower_unique" ON "staff_profiles" (LOWER("email"));`
   - `CREATE UNIQUE INDEX "users_email_lower_unique" ON "users" (LOWER("email"));`
2. **Cross-table trigger + transaction-scoped advisory lock:**
   - Attach `enforce_cross_table_email_uniqueness()` as `BEFORE INSERT OR UPDATE OF "email"` on `users` and `BEFORE INSERT OR UPDATE OF "email", "userId"` on `staff_profiles`.
   - Inside the trigger:
     1. Normalize `NEW."email" := LOWER(TRIM(NEW."email"))`.
     2. Acquire `PERFORM pg_advisory_xact_lock(hashtext('email:' || NEW."email"));` so concurrent transactions touching the same email across either table serialize cleanly without blocking unrelated emails.
     3. Check the opposite table:
        - On `users`: reject if any `staff_profiles` row has `LOWER("email") = NEW."email"` AND `("userId" IS NULL OR "userId" <> NEW."id")`.
        - On `staff_profiles`: reject if any `users` row has `LOWER("email") = NEW."email"` AND `(NEW."userId" IS NULL OR "id" <> NEW."userId")`.
3. **Linked-pair email synchronization:** When `StaffProfile.userId` is set, `User.email` is authoritative; any email update on a linked pair updates both `User` and `StaffProfile` inside `prisma.$transaction`.

---

### 1.3 `PolicyAcknowledgement` Migration & Deterministic History Preservation

**Vulnerability in V3:**  
V3 suggested deleting a duplicate `PolicyAcknowledgement` row if both `User` and `StaffProfile` had acknowledged the same `policyVersionId` prior to linking, which would silently discard historical evidence (`acknowledgedAt`, `recordedById`, `acknowledgementMethod`).

**V4 Deterministic & Lossless Design:**
1. Add two nullable audit-preservation columns to `PolicyAcknowledgement`:
   - `supersededAt DateTime?`
   - `supersededReason String?`
2. Scope the partial unique indexes to **active** (`supersededAt IS NULL`) acknowledgements only:
   - `CREATE UNIQUE INDEX "policy_ack_version_staff_unique" ON "policy_acknowledgements" ("policyVersionId", "staffId") WHERE "staffId" IS NOT NULL AND "supersededAt" IS NULL;`
   - `CREATE UNIQUE INDEX "policy_ack_version_user_unique" ON "policy_acknowledgements" ("policyVersionId", "userId") WHERE "userId" IS NOT NULL AND "supersededAt" IS NULL;`
3. Keep the strict subject constraint:
   - `CHECK ((("staffId" IS NOT NULL)::int + ("userId" IS NOT NULL)::int) = 1)`
4. **Deterministic Linking Procedure (`prisma.$transaction` when linking `User` → `StaffProfile`):**
   - For each `PolicyAcknowledgement` currently referencing `userId = user.id`:
     - **Case A (No existing `staffId` row for that `policyVersionId`):** Update in place (`staffId = staff.id, userId = NULL`). All original fields (`id`, `acknowledgedAt`, `recordedById`, `acknowledgementMethod`) remain untouched.
     - **Case B (Both `staffId` and `userId` have an active row for the same `policyVersionId`):** Deterministically select the **winner** by earliest `acknowledgedAt` (tie-break: `SELF_SERVICE` over `ADMIN_RECORDED`, then lowest `id`). Keep the winner as the active row (`staffId = staff.id, userId = NULL, supersededAt = NULL`), and mark the other row `staffId = staff.id, userId = NULL, supersededAt = NOW(), supersededReason = 'LINKED_USER_STAFF_DEDUP'`.
   - **Result:** Strictly one active acknowledgement per `(policyVersionId, staffId)`, strictly one subject per row, and **zero historical records deleted**.

---

### 1.4 `AcknowledgementMethod` Validation (`SELF_SERVICE` vs. `ADMIN_RECORDED`)

| Rule / Check | `SELF_SERVICE` | `ADMIN_RECORDED` |
| --- | --- | --- |
| **Required Permission** | `policies:acknowledge` (all 4 roles) | `policies:manage` (`ADMIN`, `CARE_MANAGER` only; `NURSE`/`CARE_WORKER` → `403`) |
| **Demo Accounts** | Blocked (`rejectDemoWrites` → `403`) | Blocked (`rejectDemoWrites` → `403`) |
| **Actor vs. Subject** | Actor (`req.user.id`) MUST be the subject; cannot submit for another `User` or `StaffProfile` (`403`). | Actor (`req.user.id`) records on behalf of target `StaffProfile` or `User`; `recordedById = req.user.id`. |
| **Non-Login `StaffProfile` (`userId IS NULL`)** | **Rejected (`400`)** — no login session exists. | **Allowed** → stores `staffId = targetStaff.id, userId = NULL`. |
| **Linked Employee (`StaffProfile.userId IS NOT NULL`)** | **Allowed** → stores `staffId = actorStaff.id, userId = NULL`. | **Allowed** (e.g., offline/paper sign-off) → stores `staffId = targetStaff.id, userId = NULL`. |
| **`User`-Only Account (no `StaffProfile`)** | **Allowed** → stores `userId = actor.id, staffId = NULL`. | **Allowed** → stores `userId = targetUser.id, staffId = NULL`. |
| **Policy State** | `PolicyDocument.status` MUST be `ACTIVE` and `policyVersionId` MUST belong to `policyId`. | `PolicyDocument.status` MUST be `ACTIVE` and `policyVersionId` MUST belong to `policyId`. |

---

### 1.5 Unresolved Business Decisions (Preserved Without Assumptions)

The following decisions remain open and require explicit Project Lead / client confirmation before Phase 4–6 implementation:
1. **`StaffDocument` Types & Warning Threshold:** Confirm approved document categories and the exact day threshold for `EXPIRING_SOON` / `DUE_SOON` (e.g., 30 days vs. 60 days).
2. **Mandatory Policy Acknowledgement Scope:** Confirm whether `PolicyAcknowledgement` is required for all active `StaffProfile` records or scoped by role/policy category.
3. **`MedicationAlerts` Dashboard Lookback Window:** Confirm the lookback window for dashboard medication alerts (e.g., last 24 hours vs. 7 days).
4. **Pre-Migration Email Collision Check:** Confirm cleanup handling if any existing `users` rows contain case-only email duplicates before applying `users_email_lower_unique` in Migration 6.

---

## 2. Updated Prisma Model Diff (Over V3)

Only `PolicyAcknowledgement` requires a model-level addition over V3 (`supersededAt`, `supersededReason`); all other 12 proposed models and 19 existing models remain identical to V3.

```prisma
model PolicyAcknowledgement {
  id                    String                @id @default(uuid())
  policyVersionId       String
  policyVersion         PolicyVersion         @relation(fields: [policyVersionId], references: [id], onDelete: Restrict)
  staffId               String?
  staff                 StaffProfile?         @relation(fields: [staffId], references: [id], onDelete: Restrict)
  userId                String?
  user                  User?                 @relation("PolicyAcknowledgedBy", fields: [userId], references: [id], onDelete: Restrict)
  recordedById          String
  recordedBy            User                  @relation("PolicyAckRecordedBy", fields: [recordedById], references: [id], onDelete: Restrict)
  acknowledgementMethod AcknowledgementMethod @default(SELF_SERVICE)
  acknowledgedAt        DateTime              @default(now())
  supersededAt          DateTime?
  supersededReason      String?

  @@index([policyVersionId])
  @@index([staffId])
  @@index([userId])
  @@map("policy_acknowledgements")
}
```

---

## 3. Updated Migration SQL Additions (Migrations 6, 7, and 8)

### 3.1 Migration 6 (`phase4_hr_staff_recruitment_training`)
- Keep V3's `staff_profiles_email_lower_unique`, `users_email_lower_unique`, `applicant_hired_staff_check`, and `training_status_dates_check`.
- **Add V4 Cross-Table Email Uniqueness Trigger:**
```sql
CREATE OR REPLACE FUNCTION enforce_cross_table_email_uniqueness()
RETURNS TRIGGER AS $$
BEGIN
  NEW."email" := LOWER(TRIM(NEW."email"));
  PERFORM pg_advisory_xact_lock(hashtext('email:' || NEW."email"));

  IF TG_TABLE_NAME = 'users' THEN
    IF EXISTS (
      SELECT 1 FROM "staff_profiles" sp
      WHERE LOWER(sp."email") = NEW."email"
        AND (sp."userId" IS NULL OR sp."userId" <> NEW."id")
    ) THEN
      RAISE EXCEPTION 'Email % already belongs to an unlinked or different StaffProfile', NEW."email"
        USING ERRCODE = '23505';
    END IF;
  ELSIF TG_TABLE_NAME = 'staff_profiles' THEN
    IF EXISTS (
      SELECT 1 FROM "users" u
      WHERE LOWER(u."email") = NEW."email"
        AND (NEW."userId" IS NULL OR u."id" <> NEW."userId")
    ) THEN
      RAISE EXCEPTION 'Email % already belongs to an unlinked or different User', NEW."email"
        USING ERRCODE = '23505';
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_users_cross_email_unique
BEFORE INSERT OR UPDATE OF "email" ON "users"
FOR EACH ROW EXECUTE FUNCTION enforce_cross_table_email_uniqueness();

CREATE TRIGGER trg_staff_profiles_cross_email_unique
BEFORE INSERT OR UPDATE OF "email", "userId" ON "staff_profiles"
FOR EACH ROW EXECUTE FUNCTION enforce_cross_table_email_uniqueness();
```

### 3.2 Migration 7 (`phase5_policies_compliance`)
- Keep V3's `policy_ack_exactly_one_subject_check` and `compliance_scope_target_check`.
- **Update V4 Partial Unique Indexes on `policy_acknowledgements`:**
```sql
CREATE UNIQUE INDEX "policy_ack_version_staff_unique"
ON "policy_acknowledgements" ("policyVersionId", "staffId")
WHERE "staffId" IS NOT NULL AND "supersededAt" IS NULL;

CREATE UNIQUE INDEX "policy_ack_version_user_unique"
ON "policy_acknowledgements" ("policyVersionId", "userId")
WHERE "userId" IS NOT NULL AND "supersededAt" IS NULL;
```

### 3.3 Migration 8 (`phase6_audits_action_plans`)
- Keep V3's `action_plan_source_check`.
- **Replace V3's `validate_action_plan_service_user()` with V4 Bidirectional + `FOR SHARE` Locking Triggers:**
```sql
CREATE OR REPLACE FUNCTION validate_action_plan_service_user()
RETURNS TRIGGER AS $$
DECLARE
  expected_su_id TEXT;
  comp_scope TEXT;
BEGIN
  IF NEW."sourceModule" = 'AUDIT' THEN
    SELECT ar."serviceUserId" INTO expected_su_id
    FROM "audit_findings" af
    JOIN "audit_records" ar ON ar."id" = af."auditId"
    WHERE af."id" = NEW."auditFindingId"
    FOR SHARE OF ar;
    IF expected_su_id IS NOT NULL AND NEW."serviceUserId" IS DISTINCT FROM expected_su_id THEN
      RAISE EXCEPTION 'ActionPlan.serviceUserId must match AuditRecord.serviceUserId (%)', expected_su_id;
    END IF;
  ELSIF NEW."sourceModule" = 'COMPLIANCE' THEN
    SELECT cr."scope"::text, cr."serviceUserId" INTO comp_scope, expected_su_id
    FROM "compliance_records" cr
    WHERE cr."id" = NEW."complianceRecordId"
    FOR SHARE OF cr;
    IF comp_scope = 'SERVICE_USER' AND NEW."serviceUserId" IS DISTINCT FROM expected_su_id THEN
      RAISE EXCEPTION 'ActionPlan.serviceUserId must match ComplianceRecord.serviceUserId (%)', expected_su_id;
    ELSIF comp_scope IN ('ORGANIZATION', 'STAFF') AND NEW."serviceUserId" IS NOT NULL THEN
      RAISE EXCEPTION 'ActionPlan.serviceUserId must be NULL for % compliance records', comp_scope;
    END IF;
  ELSIF NEW."sourceModule" = 'RISK' THEN
    SELECT ra."serviceUserId" INTO expected_su_id
    FROM "risk_control_actions" rca
    JOIN "risk_assessments" ra ON ra."id" = rca."riskAssessmentId"
    WHERE rca."id" = NEW."riskControlActionId"
    FOR SHARE OF ra;
    IF NEW."serviceUserId" IS DISTINCT FROM expected_su_id THEN
      RAISE EXCEPTION 'ActionPlan.serviceUserId must match RiskAssessment.serviceUserId (%)', expected_su_id;
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_validate_action_plan_service_user
BEFORE INSERT OR UPDATE ON "action_plans"
FOR EACH ROW EXECUTE FUNCTION validate_action_plan_service_user();

CREATE OR REPLACE FUNCTION guard_parent_action_plan_consistency()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_TABLE_NAME = 'audit_records' THEN
    IF NEW."serviceUserId" IS NOT NULL AND EXISTS (
      SELECT 1 FROM "action_plans" ap
      JOIN "audit_findings" af ON af."id" = ap."auditFindingId"
      WHERE af."auditId" = NEW."id"
        AND ap."sourceModule" = 'AUDIT'
        AND ap."serviceUserId" IS DISTINCT FROM NEW."serviceUserId"
    ) THEN
      RAISE EXCEPTION 'Cannot change AuditRecord.serviceUserId while inconsistent ActionPlans exist';
    END IF;
  ELSIF TG_TABLE_NAME = 'compliance_records' THEN
    IF EXISTS (
      SELECT 1 FROM "action_plans" ap
      WHERE ap."complianceRecordId" = NEW."id"
        AND ap."sourceModule" = 'COMPLIANCE'
        AND (
          (NEW."scope" = 'SERVICE_USER' AND ap."serviceUserId" IS DISTINCT FROM NEW."serviceUserId") OR
          (NEW."scope" IN ('ORGANIZATION', 'STAFF') AND ap."serviceUserId" IS NOT NULL)
        )
    ) THEN
      RAISE EXCEPTION 'Cannot change ComplianceRecord scope/serviceUserId while inconsistent ActionPlans exist';
    END IF;
  ELSIF TG_TABLE_NAME = 'risk_assessments' THEN
    IF EXISTS (
      SELECT 1 FROM "action_plans" ap
      JOIN "risk_control_actions" rca ON rca."id" = ap."riskControlActionId"
      WHERE rca."riskAssessmentId" = NEW."id"
        AND ap."sourceModule" = 'RISK'
        AND ap."serviceUserId" IS DISTINCT FROM NEW."serviceUserId"
    ) THEN
      RAISE EXCEPTION 'Cannot change RiskAssessment.serviceUserId while inconsistent ActionPlans exist';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_guard_audit_action_plans
BEFORE UPDATE OF "serviceUserId" ON "audit_records"
FOR EACH ROW EXECUTE FUNCTION guard_parent_action_plan_consistency();

CREATE TRIGGER trg_guard_compliance_action_plans
BEFORE UPDATE OF "scope", "serviceUserId" ON "compliance_records"
FOR EACH ROW EXECUTE FUNCTION guard_parent_action_plan_consistency();

CREATE TRIGGER trg_guard_risk_action_plans
BEFORE UPDATE OF "serviceUserId" ON "risk_assessments"
FOR EACH ROW EXECUTE FUNCTION guard_parent_action_plan_consistency();
```

---

## 4. Remaining Technical Risks & Final Recommendation

- **Remaining Technical Risks:**
  1. `prisma migrate dev` shadow-database replay must include the `--create-only` custom SQL triggers/indexes; all trigger/index SQL must be kept strictly in versioned `migration.sql` files (never applied manually out-of-band).
  2. Existing `users` table must be verified free of case-only email duplicates before `users_email_lower_unique` is applied in Migration 6.
- **Final Recommendation:** **`READY FOR PROJECT LEAD APPROVAL`**

No `schema.prisma`, migration, `seed.js`, API, UI, or PostgreSQL database files were modified.

