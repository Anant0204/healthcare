# Beaumont Ridge — Phase 3.3, 3.4 & 3.5 Combined Care Management Planning & Architecture Audit

**Document Type:** Integrated Architecture & Implementation Plan (Planning Only — Zero code, schema, migrations, or dependencies modified)  
**Author Role:** Senior Healthcare Software Architect, Backend/Database/Frontend Architect  
**Existing Completed Phases:**
- Phase 1 & 2: Foundation, JWT + Rotating HttpOnly Refresh Auth, RBAC, Demo Read-Only Enforcement (`20261211071205_phase2_auth_rbac`)
- Phase 3.1: Service User Management (`20261211104848_phase3_1_service_users`)
- Phase 3.2: Care Plans & Reviews (`20261211112136_phase3_2_care_plans`)

---

## 1. Executive Summary

This document defines the unified database schema, cross-module workflows, RBAC & record-level security, REST API contracts, frontend plan, clinical safety safeguards, testing strategy, and sequential rollout for:
- **Phase 3.3 — Risk Assessments**
- **Phase 3.4 — Daily Care Notes**
- **Phase 3.5 — Medication Records (MAR)**

All three modules anchor to existing `ServiceUser.id` and `User.id` records, reuse existing authentication (`authenticate`, `requirePermissions`, `rejectDemoWrites`), validation (`validateRequest`), error handling (`AppError`, `asyncHandler`), and UI primitives (`PageHeader`, `FormField`, `ResponsiveTable`, `Card`, `Badge`, `Button`), and require **no** changes to Phase 3.1 or Phase 3.2 business logic.

---

## 2. Existing Architecture Audit (Verified Findings)

- **Prisma Schema (`backend/prisma/schema.prisma`):**
  - Existing models: `Role`, `Permission`, `RolePermission`, `User`, `RefreshToken`, `ServiceUser` (`ServiceUserStatus`), `CarePlan` (`CarePlanStatus`), `CarePlanVersion`, `CarePlanReview` (`ReviewOutcome`).
  - Existing migrations: `20261211071205_phase2_auth_rbac`, `20261211104848_phase3_1_service_users`, `20261211112136_phase3_2_care_plans`.
- **RBAC & Middleware (`backend/src/middleware/auth.js`, `backend/prisma/seed.js`):**
  - 4 operational roles (`ADMIN`, `CARE_MANAGER`, `NURSE`, `CARE_WORKER`) + 4 role-based demo accounts identified via `isDemoAccountEmail` (`req.user.isDemo`).
  - `rejectDemoWrites` returns `403 DEMO_READ_ONLY` on `POST`/`PUT`/`PATCH`/`DELETE` for demo sessions.
  - Record-level access in `carePlanService.js` currently scopes `CARE_WORKER` to `leadOwnerId === actor.id` because no `ServiceUserAssignment` table exists yet.
- **API & Frontend Conventions:**
  - Mounted in `backend/src/routes/index.js`: `/health`, `/auth`, `/users`, `/roles`, `/dashboard`, `/service-users`, `/care-plans`.
  - 8-menu sidebar in `frontend/src/utils/navigation.js` already includes routes for:
    - `/risk-assessments` (`risk_assessments:view`)
    - `/daily-care-notes` (`daily_care_notes:view`)
    - `/medication-records` (`medication_records:view`)
  - Existing tests (`backend/tests/`): `health.test.js`, `auth.test.js`, `rbacMenu.test.js`, `serviceUsers.test.js`, `carePlans.test.js` (19/19 passing).

---

## 3. Proposed Integrated Database Schema (Draft — Not Applied)

*(All models below are newly proposed and clearly separated from existing Phase 1–3.2 models. Do not apply until client confirmations in Section 13 are resolved.)*

### 3.1 Cross-Cutting Prerequisite: `ServiceUserAssignment` (Recommended)
To replace the temporary `leadOwnerId === actor.id` limitation for `CARE_WORKER` across Care Plans, Risk Assessments, Daily Care Notes, and MAR:
- **`ServiceUserAssignment`** (`service_user_assignments`)
  - `id` (`String`, UUID, `@id`)
  - `serviceUserId` (`String`, FK → `service_users.id`, `onDelete: Cascade`)
  - `userId` (`String`, FK → `users.id`, `onDelete: Cascade`)
  - `assignedById` (`String`, FK → `users.id`, `onDelete: Restrict`)
  - `isActive` (`Boolean`, default `true`)
  - `startsAt` (`DateTime`, default `now()`)
  - `endsAt` (`DateTime?`)
  - `createdAt`, `updatedAt` (`DateTime`)
  - **Indexes:** `@@index([userId, isActive])`, `@@index([serviceUserId, isActive])`

### 3.2 Phase 3.3 — Risk Assessments
Requires **version history** (like `CarePlanVersion`) and **append-only reviews**; no hard deletes.

1. **`RiskAssessmentTemplate`** (`risk_assessment_templates`) — Configurable templates/categories
   - `id` (`String`, UUID, `@id`)
   - `code` (`String`, `@unique`), `name` (`String`), `category` (`String`), `schemaConfig` (`Json?` — configurable prompts/fields), `isActive` (`Boolean`, default `true`)
   - `createdById` (`String`, FK → `users.id`, `onDelete: Restrict`), `createdAt`, `updatedAt`
2. **`RiskAssessment`** (`risk_assessments`)
   - `id` (`String`, UUID, `@id`)
   - `assessmentRef` (`String`, `@unique`)
   - `serviceUserId` (`String`, FK → `service_users.id`, `onDelete: Restrict`)
   - `carePlanId` (`String?`, optional FK → `care_plans.id`, `onDelete: SetNull`)
   - `templateId` (`String?`, optional FK → `risk_assessment_templates.id`, `onDelete: SetNull`)
   - `category` (`String`), `title` (`String`), `hazardDescription` (`String`)
   - `likelihoodScore` (`Int?`), `severityScore` (`Int?`), `riskScore` (`Int?`), `riskLevel` (`RiskLevel` enum: `LOW | MEDIUM | HIGH | CRITICAL`) — *scoring formula configurable upon clinical approval*
   - `existingControls` (`String`), `additionalControls` (`String?`)
   - `responsibleUserId` (`String`, FK → `users.id`, `onDelete: Restrict`)
   - `status` (`RiskAssessmentStatus` enum: `DRAFT | ACTIVE | UNDER_REVIEW | ARCHIVED`, default `DRAFT`)
   - `currentVersion` (`Int`, default `1`)
   - `assessedDate` (`DateTime @db.Date`), `nextReviewDate` (`DateTime @db.Date`), `lastReviewedAt` (`DateTime?`), `archivedAt` (`DateTime?`)
   - `createdById` (`String`, FK → `users.id`, `onDelete: Restrict`), `updatedById` (`String?`, FK → `users.id`, `onDelete: SetNull`)
   - `createdAt`, `updatedAt`
   - **Indexes:** `@@index([serviceUserId, status])`, `@@index([nextReviewDate])`, `@@index([carePlanId])`, `@@index([responsibleUserId])`
3. **`RiskAssessmentVersion`** (`risk_assessment_versions`) — Immutable snapshots
   - `id` (`String`, UUID, `@id`), `riskAssessmentId` (`String`, FK → `risk_assessments.id`, `onDelete: Cascade`), `versionNumber` (`Int`), `snapshot` (`Json`), `changeReason` (`String`), `createdById` (`String`, FK → `users.id`, `onDelete: Restrict`), `createdAt` (`DateTime`)
   - **Unique:** `@@unique([riskAssessmentId, versionNumber])`
4. **`RiskControlAction`** (`risk_control_actions`) — Additional control measures & action tracking
   - `id` (`String`, UUID, `@id`), `riskAssessmentId` (`String`, FK → `risk_assessments.id`, `onDelete: Cascade`), `description` (`String`), `ownerUserId` (`String`, FK → `users.id`, `onDelete: Restrict`), `dueDate` (`DateTime? @db.Date`), `status` (`OPEN | IN_PROGRESS | COMPLETED`), `completedAt` (`DateTime?`), `createdById`, `createdAt`, `updatedAt`
   - **Index:** `@@index([riskAssessmentId, status])`

### 3.3 Phase 3.4 — Daily Care Notes
Requires **immutable append-only primary records** and **non-destructive correction/amendment records** (no silent edits or hard deletes).

1. **`DailyCareNote`** (`daily_care_notes`)
   - `id` (`String`, UUID, `@id`)
   - `serviceUserId` (`String`, FK → `service_users.id`, `onDelete: Restrict`)
   - `carePlanId` (`String?`, optional FK → `care_plans.id`, `onDelete: SetNull`)
   - `recordedById` (`String`, FK → `users.id`, `onDelete: Restrict`)
   - `activityAt` (`DateTime` — date/time of care activity)
   - `shiftType` (`ShiftType` enum: `MORNING | AFTERNOON | EVENING | NIGHT`, optional/configurable)
   - `category` (`String` — configurable, e.g., `Personal Care`, `Nutrition & Hydration`, `Mobility`, `Wellbeing`, `Mood & Behaviour`, `General`)
   - `noteText` (`String` — primary care activity & observations)
   - `structuredDetails` (`Json?` — optional configurable fields for personal care, nutrition/hydration, mobility, mood/behaviour)
   - `hasConcern` (`Boolean`, default `false`)
   - `escalationRequired` (`Boolean`, default `false`)
   - `escalationNotes` (`String?`)
   - `handoverHighlight` (`Boolean`, default `false` — flags note for future Shift Handover module)
   - `isAmended` (`Boolean`, default `false`)
   - `createdAt` (`DateTime`) *(no `updatedAt` for content; corrections create `DailyCareNoteAmendment`)*
   - **Indexes:** `@@index([serviceUserId, activityAt])`, `@@index([recordedById])`, `@@index([hasConcern, escalationRequired])`
2. **`DailyCareNoteAmendment`** (`daily_care_note_amendments`) — Append-only correction history
   - `id` (`String`, UUID, `@id`)
   - `dailyCareNoteId` (`String`, FK → `daily_care_notes.id`, `onDelete: Cascade`)
   - `amendmentText` (`String`), `reason` (`String`)
   - `amendedById` (`String`, FK → `users.id`, `onDelete: Restrict`)
   - `createdAt` (`DateTime`)
   - **Index:** `@@index([dailyCareNoteId, createdAt])`

### 3.4 Phase 3.5 — Medication Records (MAR)
Requires **strictly immutable administration history** (`MedicationAdministration` cannot be deleted or silently overwritten; corrections create `MedicationAdministrationCorrection`).

1. **`ServiceUserAllergy`** (`service_user_allergies`) — *only if approved by clinical lead*
   - `id` (`String`, UUID, `@id`), `serviceUserId` (`String`, FK → `service_users.id`, `onDelete: Restrict`), `allergen` (`String`), `reaction` (`String?`), `severity` (`String?`), `isActive` (`Boolean`, default `true`), `recordedById` (`String`, FK → `users.id`, `onDelete: Restrict`), `createdAt`, `updatedAt`
   - **Index:** `@@index([serviceUserId, isActive])`
2. **`MedicationRecord`** (`medication_records`) — Prescribed/scheduled medication profile per Service User
   - `id` (`String`, UUID, `@id`)
   - `serviceUserId` (`String`, FK → `service_users.id`, `onDelete: Restrict`)
   - `medicationName` (`String`), `dose` (`String`), `route` (`String`), `frequency` (`String`), `instructions` (`String?`)
   - `isPrn` (`Boolean`, default `false`), `prnIndication` (`String?`)
   - `scheduledTimes` (`Json?` — configurable schedule slots, e.g., `["08:00", "20:00"]`)
   - `startDate` (`DateTime @db.Date`), `endDate` (`DateTime? @db.Date`)
   - `status` (`MedicationStatus` enum: `ACTIVE | ON_HOLD | DISCONTINUED`, default `ACTIVE`)
   - `createdById` (`String`, FK → `users.id`, `onDelete: Restrict`), `updatedById` (`String?`, FK → `users.id`, `onDelete: SetNull`)
   - `createdAt`, `updatedAt`
   - **Indexes:** `@@index([serviceUserId, status])`
3. **`MedicationAdministration`** (`medication_administrations`) — Immutable MAR log
   - `id` (`String`, UUID, `@id`)
   - `medicationRecordId` (`String`, FK → `medication_records.id`, `onDelete: Restrict`)
   - `serviceUserId` (`String`, FK → `service_users.id`, `onDelete: Restrict`)
   - `scheduledFor` (`DateTime?`), `administeredAt` (`DateTime`)
   - `outcome` (`MarOutcome` enum: `ADMINISTERED | REFUSED | OMITTED | SELF_ADMINISTERED | UNAVAILABLE | OTHER`)
   - `outcomeReason` (`String?` — required when `REFUSED`, `OMITTED`, `UNAVAILABLE`, `OTHER`)
   - `prnReason` (`String?` — required when `MedicationRecord.isPrn === true`)
   - `escalationRequired` (`Boolean`, default `false`), `escalationNotes` (`String?`)
   - `administeredById` (`String`, FK → `users.id`, `onDelete: Restrict`)
   - `witnessedById` (`String?`, FK → `users.id`, `onDelete: SetNull`) — *if controlled/double-sign-off approved*
   - `isCorrected` (`Boolean`, default `false`)
   - `createdAt` (`DateTime`)
   - **Indexes:** `@@index([serviceUserId, administeredAt])`, `@@index([medicationRecordId, scheduledFor])`, `@@index([administeredById])`
4. **`MedicationAdministrationCorrection`** (`medication_administration_corrections`) — Append-only correction log
   - `id` (`String`, UUID, `@id`)
   - `administrationId` (`String`, FK → `medication_administrations.id`, `onDelete: Restrict`)
   - `correctedOutcome` (`MarOutcome`), `correctionReason` (`String`), `notes` (`String?`)
   - `correctedById` (`String`, FK → `users.id`, `onDelete: Restrict`), `createdAt` (`DateTime`)
   - **Index:** `@@index([administrationId, createdAt])`

---

## 4. Module-Wise Requirements Summary

- **Phase 3.3 (Risk Assessments):** Lifecycle (`DRAFT → ACTIVE → UNDER_REVIEW → ARCHIVED`), configurable templates/categories, likelihood & severity scoring (formula pending clinical confirmation), existing/additional controls, `RiskControlAction` tracking, review reminders (`nextReviewDate`), and immutable `RiskAssessmentVersion` snapshots with `expectedVersion` concurrency protection.
- **Phase 3.4 (Daily Care Notes):** Timestamped (`activityAt`) care entries linked to `ServiceUser` and recording `User`, optional `CarePlan` link, configurable categories & `structuredDetails` (without forcing all fields mandatory), concern/escalation flags, handover flag, and append-only `DailyCareNoteAmendment` corrections.
- **Phase 3.5 (Medication Records / MAR):** Active medication list per `ServiceUser` (dose, route, frequency, instructions, PRN flag), optional allergy warnings, immutable `MedicationAdministration` records (`ADMINISTERED`, `REFUSED`, `OMITTED`, etc.) requiring reason on refusal/omission/PRN, missed-dose escalation flag, and append-only `MedicationAdministrationCorrection`.

---

## 5. Cross-Module Relationship Design

```text
ServiceUser (Phase 3.1)
  ├── CarePlan (Phase 3.2)
  │     ├── RiskAssessment (Phase 3.3, optional carePlanId) → RiskControlAction
  │     └── DailyCareNote (Phase 3.4, optional carePlanId) → DailyCareNoteAmendment
  ├── RiskAssessment (Phase 3.3)
  ├── DailyCareNote (Phase 3.4)
  └── MedicationRecord (Phase 3.5) → MedicationAdministration → MedicationAdministrationCorrection
```

- **Dependencies:** All three modules depend on `ServiceUser.id` (`onDelete: Restrict`) and `User.id`. `RiskAssessment.carePlanId` and `DailyCareNote.carePlanId` are **optional** (`SetNull`) so notes and risk assessments do not break when a Care Plan does not yet exist.
- **Risk Actions → Daily Notes:** Risk control actions remain in `RiskControlAction`; staff can reference active risk alerts on the Service User profile and log observations/concerns in `DailyCareNote`.
- **Medication Observations → Notes/Handover:** `MedicationAdministration` records with `REFUSED`/`OMITTED` and `escalationRequired: true` surface on the Service User MAR summary and can be referenced by future Shift Handover / Incidents modules via `handoverHighlight` / `escalationRequired` flags without tight coupling.
- **Service User Status Impact:** If `ServiceUser.status === 'ARCHIVED'`, creating new Risk Assessments, Daily Care Notes, Medication Records, or MAR administrations is **blocked** (`400 ARCHIVED_SERVICE_USER`), while historical records remain read-only viewable for audit/compliance.

---

## 6. API Contracts

All endpoints enforce `authenticate`. All mutations (`POST`, `PATCH`) enforce `rejectDemoWrites` (`403 DEMO_READ_ONLY`) and `validateRequest`. No hard-delete endpoints.

### 6.1 Risk Assessments (`/api/risk-assessments`)
- `GET /api/risk-assessments` (`risk_assessments:view` + record-level scope) — Query: `page`, `limit`, `serviceUserId`, `carePlanId`, `status`, `riskLevel`, `reviewDueOnly`, `search`.
- `GET /api/risk-assessments/:id` (`risk_assessments:view` + record-level scope) — Returns assessment, `versions`, and `actions`.
- `POST /api/risk-assessments` (`risk_assessments:create`) — Creates assessment + `RiskAssessmentVersion` v1 atomically (`201`).
- `PATCH /api/risk-assessments/:id` (`risk_assessments:edit`) — Requires `expectedVersion` and `changeReason`; blocks `ARCHIVED`; `409 VERSION_CONFLICT` on mismatch; appends `RiskAssessmentVersion`.
- `POST /api/risk-assessments/:id/actions` (`risk_assessments:edit`) — Adds `RiskControlAction`.
- `PATCH /api/risk-assessments/:id/actions/:actionId` (`risk_assessments:edit`) — Updates action status (`OPEN | IN_PROGRESS | COMPLETED`).
- `PATCH /api/risk-assessments/:id/status` (`risk_assessments:archive`) — Enforces status transitions & `archivedAt`.

### 6.2 Daily Care Notes (`/api/daily-care-notes`)
- `GET /api/daily-care-notes` (`daily_care_notes:view` + record-level scope) — Query: `page`, `limit`, `serviceUserId`, `category`, `dateFrom`, `dateTo`, `concernsOnly`, `search`.
- `GET /api/daily-care-notes/:id` (`daily_care_notes:view` + record-level scope) — Returns note + `amendments`.
- `POST /api/daily-care-notes` (`daily_care_notes:create`) — Creates immutable `DailyCareNote` (`201`, rejects archived `ServiceUser`).
- `POST /api/daily-care-notes/:id/amendments` (`daily_care_notes:amend`) — Appends `DailyCareNoteAmendment` and sets `isAmended = true` (`201`).

### 6.3 Medication Records — MAR (`/api/medications`)
- `GET /api/medications` (`medication_records:view` + record-level scope) — List `MedicationRecord`s by `serviceUserId` and `status`.
- `POST /api/medications` (`medication_records:manage`) — Add medication schedule (`201`).
- `PATCH /api/medications/:id/status` (`medication_records:manage`) — Transition `ACTIVE | ON_HOLD | DISCONTINUED`.
- `GET /api/medications/administrations` (`medication_records:view` + record-level scope) — Paginated MAR log by `serviceUserId`, `dateFrom`, `dateTo`, `outcome`.
- `POST /api/medications/:id/administrations` (`medication_records:administer`) — Records immutable `MedicationAdministration` (`201`; requires `outcomeReason` for `REFUSED`/`OMITTED`, `prnReason` for PRN; checks duplicate submission within configurable window).
- `POST /api/medications/administrations/:adminId/corrections` (`medication_records:correct`) — Appends `MedicationAdministrationCorrection` and marks `isCorrected = true` (`201`).

---

## 7. RBAC and Security Matrix (Provisional)

| Permission Key | `ADMIN` | `CARE_MANAGER` | `NURSE` | `CARE_WORKER` | `DEMO` (Any Role) |
| --- | :---: | :---: | :---: | :---: | --- |
| `risk_assessments:view` | Yes | Yes | Yes | Assigned only* | Read-only |
| `risk_assessments:create` / `edit` | Yes | Yes | Yes | No | Blocked (`403`) |
| `risk_assessments:archive` | Yes | Yes | No | No | Blocked (`403`) |
| `daily_care_notes:view` | Yes | Yes | Yes | Assigned only* | Read-only |
| `daily_care_notes:create` | Yes | Yes | Yes | Assigned only* | Blocked (`403`) |
| `daily_care_notes:amend` | Yes | Yes | Yes | Own notes only* | Blocked (`403`) |
| `medication_records:view` | Yes | Yes | Yes | No* *(confirm)* | Read-only |
| `medication_records:manage` | Yes | Yes | Yes *(confirm)* | No | Blocked (`403`) |
| `medication_records:administer` | Yes | Yes | Yes | No* *(confirm)* | Blocked (`403`) |
| `medication_records:correct` | Yes | Yes | Yes *(confirm)* | No | Blocked (`403`) |

*\*Record-Level Access:* Existing `leadOwnerId === actor.id` in Phase 3.2 is insufficient for Daily Care Notes and MAR. Implementing `ServiceUserAssignment` is a prerequisite before granting `CARE_WORKER` access to notes or MAR.

---

## 8. Frontend Implementation Plan

Reuse `PageHeader`, `FormField`, `ResponsiveTable`, `Card`, `Badge`, `Button`, `ProtectedRoute`, `PermissionRoute`, and `apiClient.js`:
- **Phase 3.3 (`frontend/src/modules/riskAssessments/`):** `RiskAssessmentsListPage.jsx` (risk-level & overdue badges), `RiskAssessmentFormPage.jsx` (`expectedVersion` + `changeReason`), `RiskAssessmentDetailPage.jsx` (controls, actions, version history).
- **Phase 3.4 (`frontend/src/modules/dailyCareNotes/`):** `DailyCareNotesListPage.jsx` (date-range, service user, concern filter), `DailyCareNoteFormPage.jsx` (optional structured sections), `DailyCareNoteDetailPage.jsx` (immutable note + append-only amendment form/history).
- **Phase 3.5 (`frontend/src/modules/medications/`):** `MedicationListPage.jsx` (active/PRN medications + allergy banner), `MedicationFormPage.jsx`, `MarAdministrationModal.jsx` / `MarLogPage.jsx` (outcome, PRN/refusal reason, escalation flag, correction history).

---

## 9. Clinical Safety & Data Integrity Safeguards

1. **Immutability:** `DailyCareNote`, `MedicationAdministration`, `RiskAssessmentVersion`, and correction/amendment tables have **no `PATCH` or `DELETE` endpoints**.
2. **Duplicate MAR Submission Guard:** Enforce a configurable duplicate-administration check (e.g., same `medicationRecordId` + `scheduledFor` slot or within N minutes) returning `409 DUPLICATE_MAR_ENTRY` unless overridden with explicit reason.
3. **Optimistic Concurrency:** `RiskAssessment` edits require `expectedVersion` (`409 VERSION_CONFLICT`).
4. **Attribution & Timestamps:** Server-assigned `createdById` / `recordedById` / `administeredById` from `req.user.id` (never trusted from client body) + server `createdAt`.
5. **Archived Service User Guard:** Block all new clinical/MAR/note writes when `ServiceUser.status === 'ARCHIVED'`.
6. **Demo Protection:** `rejectDemoWrites` on all routers; UI disables all write/amend/administer buttons when `isDemoMode === true`.

---

## 10. Testing Strategy

- **Backend Integration Tests (Live PostgreSQL):**
  - `riskAssessments.test.js`: create + v1 snapshot, versioned edit + `409 VERSION_CONFLICT`, actions, status transitions, `ARCHIVED` lock, RBAC & Demo `403`.
  - `dailyCareNotes.test.js`: create note, append-only amendment (`isAmended: true`), reject archived `ServiceUser`, `CARE_WORKER` assignment scoping, Demo `403`.
  - `medications.test.js`: create medication, record `ADMINISTERED` / `REFUSED` (requires reason) / `PRN` (requires reason), duplicate slot `409`, append-only correction, Demo `403`.
  - **Regression:** Re-run `health.test.js`, `auth.test.js`, `rbacMenu.test.js`, `serviceUsers.test.js`, `carePlans.test.js`.
- **Frontend & Responsive QA:** `vite build` + manual/automated verification across `1440`, `1024`, `768`, `390`, `320px`.

---

## 11. Implementation Sequence (Sequential Batches)

1. **Client & Clinical Sign-off:** Resolve Section 13 confirmations before writing schema.
2. **Batch 0 (Shared Prerequisite):** Add `ServiceUserAssignment` model + migration (`phase3_3_assignments`), update `CARE_WORKER` record-level scoping across Phase 3.2+.
3. **Batch 1 — Phase 3.3 (Risk Assessments):** Migration (`phase3_3_risk_assessments`) → Seed permissions → Backend API + tests → Frontend pages → `vite build`.
4. **Batch 2 — Phase 3.4 (Daily Care Notes):** Migration (`phase3_4_daily_care_notes`) → Seed permissions → Backend API + tests → Frontend pages → `vite build`.
5. **Batch 3 — Phase 3.5 (Medication Records / MAR):** Migration (`phase3_5_medications`) → Seed permissions → Backend API + tests → Frontend pages → `vite build` → Full cross-module regression.

---

## 12. Dependencies & Risks

- **Shared `schema.prisma` Ownership:** Only Project Lead applies migrations sequentially to avoid Prisma migration conflicts.
- **Unconfirmed `CARE_WORKER` Assignment Rules:** Implementing Daily Care Notes or MAR before `ServiceUserAssignment` risks either over-exposing records or blocking Care Workers from their core workflow.
- **Clinical Liability Risk:** Medication MAR rules (PRN max frequency, witness double-sign-off, allergy hard-stops) must be clinically approved, not developer-invented.

---

## 13. Client & Clinical Confirmations Required

1. **Assignment Model:** Confirm `ServiceUserAssignment` rules (who assigns staff, temporary shift cover vs. permanent keyworker).
2. **Risk Scoring Methodology (3.3):** Confirm likelihood × severity matrix scale (e.g., 1–5 × 1–5) and `LOW`/`MEDIUM`/`HIGH`/`CRITICAL` thresholds, plus fixed vs. configurable risk categories.
3. **Daily Care Notes Fields (3.4):** Confirm which categories (`Personal Care`, `Nutrition & Hydration`, `Mobility`, `Mood & Behaviour`) are mandatory vs. optional, and whether `ShiftType` matches facility shifts.
4. **Medication / MAR Clinical Rules (3.5):** Confirm whether `CARE_WORKER` (with medication training) may administer/record MAR or only `NURSE`/`CARE_MANAGER`, whether controlled drugs require `witnessedById` double sign-off, duplicate-dose window, and allergy warning behaviour.
5. **Final 8-Role Mapping:** Confirm final 8 organizational roles and permissions.

---

## 14. Final Architecture Recommendation & Readiness Status

**Status: `PASS WITH CONDITIONS`**

The existing Phase 1–3.2 architecture cleanly supports Phases 3.3, 3.4, and 3.5 without rewriting existing modules. Implementation is **blocked** on:
1. Client/clinical confirmation of Section 13 items (especially `ServiceUserAssignment`, Risk scoring thresholds, Daily Note mandatory fields, and MAR clinical sign-off rules).
2. Sequential batch execution owned by the Project Lead starting with `ServiceUserAssignment` → Phase 3.3 → Phase 3.4 → Phase 3.5.

