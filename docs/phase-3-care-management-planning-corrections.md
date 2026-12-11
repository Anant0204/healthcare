# Beaumont Ridge — Phase 3.3, 3.4 & 3.5 Planning Corrections & Safeguards

**Document Type:** Supplementary Architecture Corrections (Planning Only — Zero code, schema, `seed.js`, migrations, dependencies, or database modified)  
**Companion To:** [phase-3-care-management-combined-planning.md](file:///Users/Software/Kiaan/HealthCare%20New/docs/phase-3-care-management-combined-planning.md)

---

## 1. `ServiceUserAssignment` — Safe Migration, Attribution, Uniqueness & Access Transition

### 1.1 Historical Assignment Attribution (Truthful Backfill)
- Do **not** assume `CarePlan.createdById` was the user who assigned a `CARE_WORKER` to a `ServiceUser`.
- Make `assignedById` **nullable** (`String?`, FK → `users.id`, `onDelete: SetNull`) and add `assignmentSource` (`MANUAL | MIGRATION_BACKFILL`):
  - Manual assignments created via API always set `assignedById = req.user.id` and `assignmentSource = 'MANUAL'`.
  - Historical backfilled rows created from existing `CarePlan` records where `leadOwner` has role `CARE_WORKER` set `assignedById = null` and `assignmentSource = 'MIGRATION_BACKFILL'` so unknown historical assigners are never fabricated.

### 1.2 Assignment Uniqueness (Client Confirmation Required)
Two distinct business rules exist and **must not be assumed**:
- **Option A (Multi-Worker / Shift Cover):** At most one `isActive = true` assignment per `(serviceUserId, userId)` pair (allows multiple care workers to be assigned to the same Service User simultaneously).
- **Option B (Single Primary Keyworker):** At most one `isActive = true` keyworker assignment per `serviceUserId` (or a `assignmentType` distinguishing `KEYWORKER` vs. `COVER`).
- **Requirement:** Historical rows (`isActive = false`, `endsAt` set) are always preserved without hard-deletion. Confirm Option A vs. Option B with the client before Batch 0 migration.

### 1.3 Authoritative Access Transition (Preventing Revoked-Access Leaks)
- A naive `hasActiveAssignment || leadOwnerId === actor.id` check is **unsafe** because revoking a worker's assignment (`isActive = false`) would still leave them with access via `CarePlan.leadOwnerId`.
- **Corrected Transition Rule:**
  1. **Authoritative Assignment Check:** Query `ServiceUserAssignment` for `(serviceUserId, actor.id)`:
     - If **any** assignment record exists (active or revoked), `ServiceUserAssignment` is **authoritative** — access is granted **only** if an `isActive === true` record exists. Revoked assignments (`isActive = false`) strictly deny access (`403 FORBIDDEN`) regardless of `CarePlan.leadOwnerId`.
  2. **Temporary Legacy Fallback:** Fallback to `CarePlan.leadOwnerId === actor.id` is allowed **only** when **zero** `ServiceUserAssignment` records exist for `(serviceUserId, actor.id)` during the migration window.
  3. **Fallback Removal:** Once the backfill script verifies that 100% of `CARE_WORKER`-owned `CarePlan` records have corresponding `ServiceUserAssignment` rows, remove the legacy `leadOwnerId` fallback completely so `ServiceUserAssignment` is the sole authority.

---

## 2. `MedicationAdministration` — Immutable Medication Snapshot

To prevent later edits, holds, or discontinuations on `MedicationRecord` from altering historical MAR interpretation, `MedicationAdministration` must capture an immutable snapshot of medication details at administration time inside `prisma.$transaction`:

- **Snapshot Fields on `MedicationAdministration`:**
  - `medicationNameSnapshot` (`String`)
  - `doseSnapshot` (`String`)
  - `routeSnapshot` (`String`)
  - `frequencySnapshot` (`String`)
  - `instructionsSnapshot` (`String?`)
  - `isPrnSnapshot` (`Boolean`)
- **Rule:** Historical MAR views and exports must read exclusively from `*Snapshot` columns, never from live `MedicationRecord` fields.

---

## 3. `MedicationAdministrationCorrection` — Effective Chain & Concurrency

### 3.1 Original Preservation & Effective Chain
- The original `MedicationAdministration` row is **never** mutated after creation (compute `isCorrected` from `corrections.length > 0`).
- Each `MedicationAdministrationCorrection` record stores:
  - `id` (`String`, UUID, `@id`)
  - `administrationId` (`String`, FK → `medication_administrations.id`, `onDelete: Restrict`)
  - `correctionNumber` (`Int`, `@@unique([administrationId, correctionNumber])`)
  - `previousValues` (`Json` — the **effective** values immediately before this correction: original administration fields for `correctionNumber = 1`, or `correction[n-1].correctedValues` for `correctionNumber = n > 1`)
  - `correctedValues` (`Json` — the **resulting effective** values after this correction, e.g., `outcome`, `outcomeReason`, `prnReason`, `escalationRequired`, `escalationNotes`)
  - `correctionReason` (`String`, required)
  - `correctedById` (`String`, FK → `users.id`, `onDelete: Restrict`)
  - `createdAt` (`DateTime`)
- API and UI return the untouched original `MedicationAdministration` row alongside the complete ordered `corrections[]` array (`correctionNumber ASC`) and display the latest effective values clearly.

### 3.2 Safe Concurrent Numbering
- `MAX(correctionNumber) + 1` under default `ReadCommitted` isolation is **insufficient** under concurrent requests.
- **Required Concurrency Safeguard:** Inside `prisma.$transaction`, acquire a row-level lock on the parent `MedicationAdministration` (`SELECT id FROM medication_administrations WHERE id = $1 FOR UPDATE`) before reading the latest correction (`correctionNumber` + effective `previousValues`) and inserting `correctionNumber + 1`, backed by `@@unique([administrationId, correctionNumber])` and bounded retry / `409` conflict handling.

---

## 4. `DailyCareNoteAmendment` — Original Preservation & Concurrency

- **Immutable Original Note:** `DailyCareNote` has **no** `PATCH` or `DELETE` endpoint; original content (`activityAt`, `category`, `noteText`, `structuredDetails`, `hasConcern`, `escalationRequired`, `escalationNotes`) is frozen at creation.
- **Sequenced Amendments:** `DailyCareNoteAmendment` stores `amendmentNumber` (`Int`, `@@unique([dailyCareNoteId, amendmentNumber])`), `amendmentText`, `reason`, `amendedById`, and `createdAt`.
- **Safe Concurrent Numbering:** Inside `prisma.$transaction`, lock the parent note row (`SELECT id FROM daily_care_notes WHERE id = $1 FOR UPDATE`) before computing `MAX(amendmentNumber) + 1` and inserting, backed by the unique constraint.
- **Presentation:** API returns `{ ...originalNote, amendments: [...] }` (`amendmentNumber ASC`). UI renders **"Original Care Note (Immutable)"** separately above the numbered **"Amendments / Corrections"** timeline.

---

## 5. `RiskAssessment` — Safe Handling Without Approved Scoring Formula

- **No Invented Formula or Thresholds:** Until the client or clinical lead approves a scoring methodology:
  - `likelihoodScore` (`Int?`), `severityScore` (`Int?`), and `riskScore` (`Int?`) remain **nullable/optional** and **must not be auto-calculated** by hardcoded thresholds.
  - `scoringMethodology` (`String?`) remains optional metadata; numeric scoring inputs remain hidden or optional until a `RiskAssessmentTemplate` formula is clinically approved.
  - `riskLevel` (`LOW | MEDIUM | HIGH | CRITICAL`) is explicitly selected by the qualified assessor (`CARE_MANAGER` / `NURSE` / `ADMIN`).

---

## 6. Permission Seed Review (`backend/prisma/seed.js`)

All proposed permissions must be added idempotently via `upsert` without modifying existing user accounts:

| Module | Permission Key | `ADMIN` | `CARE_MANAGER` | `NURSE` | `CARE_WORKER` |
| --- | --- | :---: | :---: | :---: | --- |
| **Assignments** | `assignments:manage` | Yes | Yes | No | No |
| **Risk Assessments** | `risk_assessments:view` *(existing)* | Yes | Yes | Yes | Assigned only |
| | `risk_assessments:create` / `edit` | Yes | Yes | Yes | No |
| | `risk_assessments:archive` | Yes | Yes | No | No |
| **Daily Care Notes** | `daily_care_notes:view` *(existing)* | Yes | Yes | Yes | Assigned only |
| | `daily_care_notes:create` | Yes | Yes | Yes | Assigned only |
| | `daily_care_notes:amend` | Yes | Yes | Yes | Own notes only |
| **Medication (MAR)** | `medication_records:view` *(existing)* | Yes | Yes | Yes | Pending clinical approval |
| | `medication_records:manage` | Yes | Yes | Yes *(confirm)* | No |
| | `medication_records:administer` | Yes | Yes | Yes | Pending clinical approval |
| | `medication_records:correct` | Yes | Yes | Yes *(confirm)* | No |

*(All `DEMO` accounts retain `isDemo = true` and are blocked on all mutations by `rejectDemoWrites`.)*

---

## 7. Summary & Readiness Status

### Issues Resolved
1. Prevented revoked `ServiceUserAssignment` access leaks via `CarePlan.leadOwnerId` by making existing assignment records authoritative and defining legacy fallback removal post-backfill.
2. Distinguished multi-worker vs. single-keyworker active assignment uniqueness without assuming either rule.
3. Replaced naive `max + 1` numbering with parent row-level `FOR UPDATE` locking + unique constraints for `amendmentNumber` and `correctionNumber`.
4. Made `assignedById` nullable with `assignmentSource = 'MIGRATION_BACKFILL'` so unknown historical assigners are not fabricated from `CarePlan.createdById`.
5. Defined `previousValues` (effective state immediately prior) and `correctedValues` (resulting effective state) across the full ordered MAR correction chain.

### Outstanding Client / Clinical Approvals
1. `ServiceUserAssignment` uniqueness rule (Option A multi-worker vs. Option B single keyworker) and cover rules.
2. Approved `RiskAssessment` likelihood/severity scale and `riskLevel` thresholds.
3. `DailyCareNote` mandatory vs. optional structured fields and facility `ShiftType` values.
4. `MAR` clinical rules (`CARE_WORKER` administration eligibility, controlled-drug `witnessedById`, duplicate-dose window, allergy hard-stop vs. warning).
5. Final 8-role permission mapping.

### Migration & Concurrency Safeguards
- **Batch 0:** `ServiceUserAssignment` + nullable `assignedById` backfill + authoritative assignment check + legacy fallback removal after verification.
- **Batch 1:** Phase 3.3 Risk Assessments (`expectedVersion` optimistic locking + optional scoring).
- **Batch 2:** Phase 3.4 Daily Care Notes (`SELECT ... FOR UPDATE` + `@@unique([dailyCareNoteId, amendmentNumber])`).
- **Batch 3:** Phase 3.5 Medication Records / MAR (`*Snapshot` capture + `SELECT ... FOR UPDATE` + `@@unique([administrationId, correctionNumber])`).

### Final Status: **PASS WITH CONDITIONS**
Implementation is **not approved** until the 5 client/clinical confirmations above are resolved.
