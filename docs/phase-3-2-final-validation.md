# Beaumont Ridge — Phase 3.2 Final Planning Validation & Implementation Readiness

**Validation Scope:** Read-only architecture and contract validation of [phase-3-2-care-plans-planning.md](file:///Users/Software/Kiaan/HealthCare%20New/docs/phase-3-2-care-plans-planning.md) against the existing codebase ([schema.prisma](file:///Users/Software/Kiaan/HealthCare%20New/backend/prisma/schema.prisma), [auth.js](file:///Users/Software/Kiaan/HealthCare%20New/backend/src/middleware/auth.js), [seed.js](file:///Users/Software/Kiaan/HealthCare%20New/backend/prisma/seed.js), [AppRoutes.jsx](file:///Users/Software/Kiaan/HealthCare%20New/frontend/src/routes/AppRoutes.jsx), [navigation.js](file:///Users/Software/Kiaan/HealthCare%20New/frontend/src/utils/navigation.js)).  
**Code / Schema / Migration Changes Made:** None.

---

## 1. Confirmed Architecture

- Single React + Vite + JavaScript + Tailwind CSS frontend, single Node.js + Express backend, single PostgreSQL + Prisma database.
- Existing `authenticate`, `requirePermissions`, `rejectDemoWrites`, `validateRequest`, `asyncHandler`, `AppError`, and `errorHandler` middleware are confirmed reusable for `/api/care-plans`.
- Existing frontend components (`PageHeader`, `FormField`, `ResponsiveTable`, `Card`, `Badge`, `Button`, `ProtectedRoute`, `PermissionRoute`, `apiClient.js`) are confirmed reusable with zero duplication.
- Existing `ServiceUser` (`service_users`) and `User` (`users`) models support foreign-key references from `CarePlan` without altering existing columns or breaking Phase 1–3.1 flows.

---

## 2. Issues Found in Original Planning & Required Corrections

| # | Issue Found in `phase-3-2-care-plans-planning.md` | Required Correction |
| --- | --- | --- |
| 1 | **Missing Optimistic Concurrency Control:** `CarePlan` defined `currentVersion`, but `PATCH /api/care-plans/:id` did not require `expectedVersion` or perform an atomic version check. Concurrent edits could silently overwrite each other. | Require `expectedVersion` (integer `>= 1`) on `PATCH /api/care-plans/:id`. Execute an atomic conditional update (`where: { id, currentVersion: expectedVersion }`) inside `prisma.$transaction`; return HTTP `409 VERSION_CONFLICT` if `count === 0`. |
| 2 | **Record-Level Access Gap for `CARE_WORKER`:** `CARE_WORKER` has `care_plans:view` in `seed.js`, but Phase 3.1 intentionally blocked `CARE_WORKER` from `service_users:view` due to missing caseload assignment. Unrestricted `GET /api/care-plans` would expose all service users' care plans to `CARE_WORKER`. | Enforce record-level scoping in `carePlanService.js`: until a `ServiceUserAssignment` table exists, `CARE_WORKER` queries must be scoped (`leadOwnerId = req.user.id` or `serviceUser` assigned), or `CARE_WORKER` must remain restricted from unrestricted `GET /api/care-plans` / `GET /api/care-plans/:id` (`403 FORBIDDEN`) until assignment-based access is implemented. |
| 3 | **Unspecified Status Transition Matrix & Archive Edit Guard:** `PATCH /api/care-plans/:id/status` did not define allowed state transitions, and `PATCH /api/care-plans/:id` did not explicitly block edits to `ARCHIVED` plans. | Enforce a strict state machine (`DRAFT → ACTIVE | ARCHIVED`, `ACTIVE → UNDER_REVIEW | ARCHIVED`, `UNDER_REVIEW → ACTIVE | ARCHIVED`, `ARCHIVED → ACTIVE`) and reject `PATCH /api/care-plans/:id` when `status === 'ARCHIVED'` (`400 CANNOT_EDIT_ARCHIVED_PLAN`). |
| 4 | **Missing `leadOwnerId` Lookup for Non-Admin Roles (`NURSE`):** `GET /api/users` requires `users:manage`, which `NURSE` does not have. `CarePlanFormPage.jsx` needs a safe owner-selection list for `NURSE` and `CARE_MANAGER`. | Add `GET /api/care-plans/owners` (guarded by `care_plans:create` or `care_plans:edit`) returning only `{ id, firstName, lastName, role: { name } }` for active staff users (never `email` or `passwordHash`). |
| 5 | **Mixed Responsibility in `POST /api/care-plans/:id/reviews`:** Allowing review submission to optionally edit plan fields mixes two workflows and complicates version conflict checks. | Keep `POST /api/care-plans/:id/reviews` strictly append-only for `CarePlanReview` (recording `resultingVersion: carePlan.currentVersion` and updating `lastReviewedAt` / `nextReviewDate`). Content edits must go through `PATCH /api/care-plans/:id` with `expectedVersion` and `changeReason`. |

---

## 3. Final Proposed Prisma Models (Validated Against `schema.prisma`)

- `ServiceUser.id` (`onDelete: Restrict`) prevents hard-deleting a Service User who has Care Plans.
- `User.id` (`onDelete: Restrict` for `leadOwnerId`, `createdById`, `CarePlanVersion.createdById`, `CarePlanReview.reviewedById`; `onDelete: SetNull` for `updatedById`) matches Phase 3.1 `ServiceUser` conventions and preserves `User` soft-deactivation (`isActive = false`).
- Compatible with Developer 2's future `StaffProfile` (`StaffProfile` will link optionally to `User.id` via `userId? @unique`; no conflict with `CarePlan`).
- Compatible with future Medication (MAR) and Governance `AuditLog` modules (independent tables, linked via `serviceUserId` and `User.id`).

```prisma
enum CarePlanStatus {
  DRAFT
  ACTIVE
  UNDER_REVIEW
  ARCHIVED
}

enum ReviewOutcome {
  NO_CHANGES_REQUIRED
  UPDATED
  ESCALATED_FOR_CLINICAL_REVIEW
}

model CarePlan {
  id             String         @id @default(uuid())
  planReference  String         @unique
  serviceUserId  String
  serviceUser    ServiceUser    @relation(fields: [serviceUserId], references: [id], onDelete: Restrict)
  title          String
  domain         String
  summary        String
  goals          String
  supportNeeds   String
  preferences    String?
  status         CarePlanStatus @default(DRAFT)
  currentVersion Int            @default(1)
  startDate      DateTime       @db.Date
  nextReviewDate DateTime       @db.Date
  lastReviewedAt DateTime?
  leadOwnerId    String
  leadOwner      User           @relation("CarePlanLeadOwner", fields: [leadOwnerId], references: [id], onDelete: Restrict)
  createdById    String
  createdBy      User           @relation("CarePlanCreatedBy", fields: [createdById], references: [id], onDelete: Restrict)
  updatedById    String?
  updatedBy      User?          @relation("CarePlanUpdatedBy", fields: [updatedById], references: [id], onDelete: SetNull)
  archivedAt     DateTime?
  createdAt      DateTime       @default(now())
  updatedAt      DateTime       @updatedAt

  versions       CarePlanVersion[]
  reviews        CarePlanReview[]

  @@index([serviceUserId, status])
  @@index([nextReviewDate])
  @@index([leadOwnerId])
  @@map("care_plans")
}

model CarePlanVersion {
  id            String   @id @default(uuid())
  carePlanId    String
  carePlan      CarePlan @relation(fields: [carePlanId], references: [id], onDelete: Cascade)
  versionNumber Int
  snapshot      Json
  changeReason  String
  createdById   String
  createdBy     User     @relation("CarePlanVersionCreatedBy", fields: [createdById], references: [id], onDelete: Restrict)
  createdAt     DateTime @default(now())

  @@unique([carePlanId, versionNumber])
  @@index([carePlanId])
  @@map("care_plan_versions")
}

model CarePlanReview {
  id               String        @id @default(uuid())
  carePlanId       String
  carePlan         CarePlan      @relation(fields: [carePlanId], references: [id], onDelete: Cascade)
  reviewedById     String
  reviewedBy       User          @relation("CarePlanReviewedBy", fields: [reviewedById], references: [id], onDelete: Restrict)
  reviewedAt       DateTime      @default(now())
  outcome          ReviewOutcome
  notes            String
  nextReviewDate   DateTime      @db.Date
  resultingVersion Int

  @@index([carePlanId, reviewedAt])
  @@map("care_plan_reviews")
}
```

---

## 4. Final API Contract (`/api/care-plans`)

All routes use `authenticate`. All mutations (`POST`, `PATCH`) use `rejectDemoWrites` (`403 DEMO_READ_ONLY`) + `validateRequest`.

- `GET /api/care-plans` (`care_plans:view` + record-level scope) — Paginated list (`page`, `limit`, `serviceUserId`, `status`, `reviewDueOnly`, `search`).
- `GET /api/care-plans/owners` (`care_plans:create` or `care_plans:edit`) — Active staff user options (`id`, `firstName`, `lastName`, `role.name`).
- `GET /api/care-plans/:id` (`care_plans:view` + record-level scope) — Plan detail, `versions`, and `reviews`.
- `POST /api/care-plans` (`care_plans:create`) — Creates `CarePlan` (`currentVersion: 1`) + `CarePlanVersion` v1 atomically.
- `PATCH /api/care-plans/:id` (`care_plans:edit`) — Requires `expectedVersion` and `changeReason`; blocks if `ARCHIVED`; returns `409 VERSION_CONFLICT` on mismatch; increments `currentVersion` and appends `CarePlanVersion`.
- `POST /api/care-plans/:id/reviews` (`care_plans:review`) — Appends `CarePlanReview` (`resultingVersion: carePlan.currentVersion`) and updates `lastReviewedAt` + `nextReviewDate`.
- `PATCH /api/care-plans/:id/status` (`care_plans:archive`) — Enforces allowed state transitions and sets/clears `archivedAt`.

---

## 5. RBAC & Record-Level Access Rules

- **Permission Matrix:**
  - `ADMIN` & `CARE_MANAGER`: `care_plans:view`, `care_plans:create`, `care_plans:edit`, `care_plans:review`, `care_plans:archive`.
  - `NURSE`: `care_plans:view`, `care_plans:create`, `care_plans:edit`, `care_plans:review` (no `care_plans:archive`).
  - `CARE_WORKER`: Record-level scoped view only (`leadOwnerId === req.user.id` or future assigned caseload), or restricted (`403`) until assignment-based access is implemented.
- **Demo Accounts:** All 4 role-based demo accounts can read according to their role permissions; all `POST`/`PATCH` requests return `403 DEMO_READ_ONLY`.

---

## 6. Audit & Version History Strategy

- `CarePlanVersion` stores an immutable JSON snapshot of plan content + `changeReason` + `createdById` + `createdAt` on every create and edit.
- `CarePlanReview` is strictly append-only (`reviewedById`, `reviewedAt`, `outcome`, `notes`, `nextReviewDate`, `resultingVersion`).
- Neither table exposes `PATCH` or `DELETE` endpoints.
- **Note:** System-wide cross-module `AuditLog` remains deferred to the future Governance/Audit phase.

---

## 7. Integration Dependencies

- **Phase 3.1 (`ServiceUser`):** Untouched; `CarePlan` references `ServiceUser.id` (`Restrict`).
- **HR (`StaffProfile` - Developer 2):** No schema conflict; `leadOwnerId` uses `User.id` now and can link optionally to `StaffProfile` later.
- **Medication (MAR) & Governance (Developer 3):** No table overlap; future modules can reference `ServiceUser.id` and `User.id` independently.

---

## 8. Implementation Readiness Checklist

- [x] Existing `schema.prisma`, `User`, `ServiceUser`, `auth.js`, `seed.js`, `AppRoutes.jsx`, and `navigation.js` verified.
- [x] Optimistic concurrency (`expectedVersion` + `409 VERSION_CONFLICT`) specified.
- [x] Status transition state machine and `ARCHIVED` edit lock specified.
- [x] Record-level access rule for `CARE_WORKER` specified.
- [x] `GET /api/care-plans/owners` endpoint specified to avoid `users:manage` dependency for `NURSE`.
- [ ] **Client/Lead Confirmation:** Confirm the 5 unresolved questions below before running migration.

---

## 9. Unresolved Client Confirmations

1. Fixed enum vs. free-text list for `CarePlan.domain`.
2. Default review cycle (30/90/180 days) and reminder window (14 days assumed).
3. Whether `DRAFT → ACTIVE` requires Care Manager sign-off or Service User consent fields.
4. Whether `CARE_WORKER` should have `care_plans:view` restricted (`403`) until `ServiceUserAssignment` is built, or scoped to `leadOwnerId === req.user.id` in Phase 3.2.
5. Final 8-role permission mapping once client confirms the 8 organizational roles.

---

## Validation Status: **PASS (With Required Corrections Incorporated — Ready for Project Lead Approval)**

No source code, schema, migrations, or dependencies were modified. Awaiting Project Lead approval to begin Phase 3.2 implementation.

