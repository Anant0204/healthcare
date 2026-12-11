# Beaumont Ridge — Phase 3.2 Planning Report: Care Plans & Reviews

**Mode:** Planning & Audit Only (No source code, schema, migrations, or dependencies modified)  
**Author Role:** Senior Full-Stack Architect & Project Lead (Care Management Domain)  
**Prerequisite Completed:** Phase 3.1 Service User Management (`20261211104848_phase3_1_service_users`)

---

## 1. Existing Architecture Findings

- **Stack:** React + Vite + JavaScript + Tailwind CSS (`frontend/`), Node.js + Express.js (`backend/`), PostgreSQL + Prisma ORM (`backend/prisma/schema.prisma`). Single frontend, single backend, single shared database.
- **Authentication & Security (`backend/src/`):**
  - `middleware/auth.js`: `authenticate` (Bearer JWT + DB active check + `isDemo` detection), `requirePermissions(...keys)`, and `rejectDemoWrites` (blocks `POST`/`PUT`/`PATCH`/`DELETE` for demo accounts with `403 DEMO_READ_ONLY`).
  - `middleware/validate.js`: `validateRequest({ body, query, params })` using Zod schemas.
  - `middleware/errorHandler.js`: Centralized `notFoundHandler`, `errorHandler` (`AppError`, `ZodError`, Prisma `P2002`/`P2025`), and `utils/asyncHandler.js`.
- **Frontend Reusable Primitives (`frontend/src/`):**
  - `components/ui/`: `Button`, `Card`, `Badge`, `Input`, `Label`, `Select`, `Textarea`.
  - `components/common/`: `PageHeader`, `PlaceholderBanner`.
  - `components/forms/`: `FormField`.
  - `components/tables/`: `ResponsiveTable` (desktop table + mobile stacked cards).
  - `components/auth/`: `ProtectedRoute`, `PermissionRoute`.
  - `services/apiClient.js`: In-memory access token, automatic single-flight `/api/auth/refresh`, `apiGet`/`apiPost`/`apiPatch`/`apiPut`.
  - `utils/navigation.js`: 8-menu sidebar (`Care Plans & Risk` already groups `Care Plans` at `/care-plans` with `care_plans:view`).

**Reuse Strategy:** Phase 3.2 will reuse `authenticate`, `rejectDemoWrites`, `requirePermissions`, `validateRequest`, `asyncHandler`, `AppError`, `apiClient.js`, `PageHeader`, `FormField`, `ResponsiveTable`, `Card`, `Badge`, and `Button` without duplicating any auth, layout, or UI logic.

---

## 2. Existing Database Relationship Findings

Current tables in [schema.prisma](file:///Users/Software/Kiaan/HealthCare%20New/backend/prisma/schema.prisma):
- `Role` (`roles`), `Permission` (`permissions`), `RolePermission` (`role_permissions`), `User` (`users`), `RefreshToken` (`refresh_tokens`), `ServiceUser` (`service_users`).
- **`ServiceUser` (`service_users`):**
  - PK: `id` (UUID). Unique: `referenceCode`.
  - Status enum: `ServiceUserStatus` (`ACTIVE`, `INACTIVE`, `ARCHIVED`).
  - Accountability FKs: `createdById → users.id` (`onDelete: Restrict`), `updatedById → users.id` (`onDelete: SetNull`).
- **Missing Cross-Module Entity:**
  - `StaffProfile` (owned by HR Management / Developer 2) does **not** exist yet. Therefore, Phase 3.2 **must** link Care Plan ownership/reviewers (`leadOwnerId`, `createdById`, `updatedById`, `reviewedById`) to `User.id` now, with an optional future foreign key `staffProfileId?` when HR introduces `StaffProfile`.

---

## 3. Proposed Prisma Models & Relationships

*(Draft for review; do not apply until approved.)*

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
  id                 String         @id @default(uuid())
  planReference      String         @unique
  serviceUserId      String
  serviceUser        ServiceUser    @relation(fields: [serviceUserId], references: [id], onDelete: Restrict)
  title              String
  domain             String         // e.g. Personal Care, Mobility, Nutrition, Communication (client to confirm enum vs free-text)
  summary            String
  goals              String
  supportNeeds       String
  preferences        String?
  status             CarePlanStatus @default(DRAFT)
  currentVersion     Int            @default(1)
  startDate          DateTime       @db.Date
  nextReviewDate     DateTime       @db.Date
  lastReviewedAt     DateTime?
  leadOwnerId        String
  leadOwner          User           @relation("CarePlanLeadOwner", fields: [leadOwnerId], references: [id], onDelete: Restrict)
  createdById        String
  createdBy          User           @relation("CarePlanCreatedBy", fields: [createdById], references: [id], onDelete: Restrict)
  updatedById        String?
  updatedBy          User?          @relation("CarePlanUpdatedBy", fields: [updatedById], references: [id], onDelete: SetNull)
  archivedAt         DateTime?
  createdAt          DateTime       @default(now())
  updatedAt          DateTime       @updatedAt

  versions           CarePlanVersion[]
  reviews            CarePlanReview[]

  @@index([serviceUserId, status])
  @@index([nextReviewDate])
  @@index([leadOwnerId])
  @@map("care_plans")
}

model CarePlanVersion {
  id                 String   @id @default(uuid())
  carePlanId         String
  carePlan           CarePlan @relation(fields: [carePlanId], references: [id], onDelete: Cascade)
  versionNumber      Int
  snapshot           Json     // Immutable snapshot of title, domain, summary, goals, supportNeeds, preferences, nextReviewDate
  changeReason       String
  createdById        String
  createdBy          User     @relation("CarePlanVersionCreatedBy", fields: [createdById], references: [id], onDelete: Restrict)
  createdAt          DateTime @default(now())

  @@unique([carePlanId, versionNumber])
  @@index([carePlanId])
  @@map("care_plan_versions")
}

model CarePlanReview {
  id                 String        @id @default(uuid())
  carePlanId         String
  carePlan           CarePlan      @relation(fields: [carePlanId], references: [id], onDelete: Cascade)
  reviewedById       String
  reviewedBy         User          @relation("CarePlanReviewedBy", fields: [reviewedById], references: [id], onDelete: Restrict)
  reviewedAt         DateTime      @default(now())
  outcome            ReviewOutcome
  notes              String
  nextReviewDate     DateTime      @db.Date
  resultingVersion   Int?

  @@index([carePlanId, reviewedAt])
  @@map("care_plan_reviews")
}
```

**Required Reverse Relations:**
- `ServiceUser`: `carePlans CarePlan[]`
- `User`: `ownedCarePlans`, `createdCarePlans`, `updatedCarePlans`, `carePlanVersions`, `carePlanReviews`

---

## 4. Proposed API Endpoints & Contracts (`/api/care-plans`)

All endpoints require `authenticate`. All write endpoints (`POST`, `PATCH`) enforce `rejectDemoWrites` (`403 DEMO_READ_ONLY`). No hard-delete endpoint.

| Method & Path | Permission | Purpose & Contract |
| --- | --- | --- |
| `GET /api/care-plans` | `care_plans:view` | Query: `page=1`, `limit=10`, `serviceUserId?`, `status?`, `reviewDueOnly?` (`nextReviewDate <= today + 14d`), `search?`. Returns `{ items, pagination }`. |
| `GET /api/care-plans/:id` | `care_plans:view` | Returns full care plan, `serviceUser` summary, `leadOwner`, `versions` list, and `reviews` history. |
| `POST /api/care-plans` | `care_plans:create` | Creates `CarePlan` + initial `CarePlanVersion` (`versionNumber: 1`) inside `prisma.$transaction`. Returns `201`. |
| `PATCH /api/care-plans/:id` | `care_plans:edit` | Requires `changeReason` when clinical/support content changes; increments `currentVersion` and writes a new immutable `CarePlanVersion` snapshot in `$transaction`. |
| `POST /api/care-plans/:id/reviews` | `care_plans:review` | Records a `CarePlanReview` (`outcome`, `notes`, `nextReviewDate`), updates `CarePlan.lastReviewedAt` and `CarePlan.nextReviewDate` (and optionally updates plan fields + creates a new version if `outcome === 'UPDATED'`). |
| `PATCH /api/care-plans/:id/status` | `care_plans:archive` | Transitions status (`DRAFT` → `ACTIVE`, `ACTIVE` → `UNDER_REVIEW` / `ARCHIVED`, etc.) and manages `archivedAt`. |

*(Also supports `GET /api/service-users/:serviceUserId/care-plans` or filtering via `?serviceUserId=` on `GET /api/care-plans`.)*

---

## 5. Proposed RBAC Permissions (Provisional)

| Permission Key | `ADMIN` | `CARE_MANAGER` | `NURSE` | `CARE_WORKER` |
| --- | :---: | :---: | :---: | :---: |
| `care_plans:view` | Yes | Yes | Yes | Yes *(existing; see note below)* |
| `care_plans:create` | Yes | Yes | Yes *(provisional)* | No |
| `care_plans:edit` | Yes | Yes | Yes *(provisional)* | No |
| `care_plans:review` | Yes | Yes | Yes *(provisional)* | No |
| `care_plans:archive` | Yes | Yes | No | No |

> **Assignment-Based Access Note:** `CARE_WORKER` currently has `care_plans:view` in `seed.js`, but does **not** have `service_users:view`. Until Support Worker caseload assignment is implemented, `CARE_WORKER` care plan access should either be scoped to assigned service users or kept restricted pending client confirmation.

---

## 6. Frontend Pages & Components

Replace the `/care-plans` placeholder in [AppRoutes.jsx](file:///Users/Software/Kiaan/HealthCare%20New/frontend/src/routes/AppRoutes.jsx) with:
1. `CarePlansListPage.jsx` (`/care-plans`): Filter by `serviceUserId`, `status`, and **Review Due / Overdue** reminder badge (`nextReviewDate <= today` = overdue; `<= today + 14 days` = due soon), `ResponsiveTable`, and permission-gated **Create Care Plan** button.
2. `CarePlanFormPage.jsx` (`/care-plans/new`, `/care-plans/:id/edit`): Select active `ServiceUser`, assign `leadOwnerId` (staff user), set `startDate`, `nextReviewDate`, goals/support needs, and require `changeReason` on edit.
3. `CarePlanDetailPage.jsx` (`/care-plans/:id`): Tabbed or sectioned view showing current plan details, **Record Review** modal/panel, **Version History** timeline (`CarePlanVersion`), and **Review History** (`CarePlanReview`).
4. `ServiceUserDetailPage.jsx` integration: Add a lightweight **Care Plans** summary card/link on the Service User profile (visible only if `hasPermission('care_plans:view')`).

---

## 7. Validation & Business Rules

- `planReference`: `trim().toUpperCase()`, `^[A-Z0-9-]{3,32}$`, unique (`409` on duplicate).
- `serviceUserId`: Must exist and **cannot** be `ARCHIVED` when creating a new `CarePlan`.
- `leadOwnerId`: Must reference an active `User` (`isActive: true`).
- `nextReviewDate`: Must be `>= startDate` (and on review, `>= today`).
- `changeReason`: Required (`min 5 chars`) on every content edit to preserve version auditability.
- **Immutability:** `CarePlanVersion` and `CarePlanReview` records are append-only (no `PATCH` or `DELETE` endpoints).
- **Demo Mode:** All write actions blocked by `rejectDemoWrites` (`403 DEMO_READ_ONLY`) and disabled in UI.

---

## 8. Integration Dependencies & Conflict Prevention

| Integrating Module | Owner | Contract / Dependency |
| --- | --- | --- |
| **Service Users (Phase 3.1)** | Project Lead | `CarePlan.serviceUserId → ServiceUser.id` (`onDelete: Restrict`). Phase 3.1 endpoints & schema remain untouched. |
| **HR / Staff Records** | Developer 2 | Currently `leadOwnerId` references `User.id`. When HR adds `StaffProfile`, we can add an optional `staffProfileId?` FK or join via `StaffProfile.userId` without breaking `CarePlan`. |
| **Medication (MAR) & Governance** | Developer 3 | Governance `AuditLog` (if introduced later) can subscribe to Care Plan version/review events; `CarePlan` stays independent of MAR tables. |
| **Dashboard (`dashboardService.js`)** | Project Lead (Shared) | Future optional widget: `carePlansDueForReview` count (`nextReviewDate <= today + 14d` and `status = 'ACTIVE'`), keeping existing `dashboardService.js` keys backward-compatible. |

---

## 9. Testing Plan

- **Backend Integration Tests (`backend/tests/carePlans.test.js`):**
  - Create `CarePlan` + verify `CarePlanVersion` v1 created atomically.
  - Reject creation for `ARCHIVED` ServiceUser (`400`) or duplicate `planReference` (`409`).
  - Edit `CarePlan` with `changeReason` → verify `currentVersion` increments to `2` and v1 snapshot remains intact.
  - Record `CarePlanReview` → verify `lastReviewedAt` and `nextReviewDate` update.
  - Filter by `reviewDueOnly=true`, `serviceUserId`, `status`, pagination.
  - RBAC: `CARE_WORKER` blocked from create/edit/review/archive (`403`); Demo accounts blocked from all writes (`403 DEMO_READ_ONLY`).
- **Regression:** Re-run all existing Phase 1, Phase 2, RBAC, and Phase 3.1 tests (`npm test`) + `vite build`.

---

## 10. Files Expected to Change During Implementation

- **Modify:** `backend/prisma/schema.prisma`, `backend/prisma/seed.js`, `backend/src/routes/index.js`, `frontend/src/routes/AppRoutes.jsx`, `frontend/src/modules/serviceUsers/ServiceUserDetailPage.jsx`, `docs/API_DOCUMENTATION.md`, `docs/RBAC_MATRIX.md`, `docs/CHANGELOG.md`.
- **Create:** `backend/src/validators/carePlanValidators.js`, `backend/src/services/carePlanService.js`, `backend/src/controllers/carePlanController.js`, `backend/src/routes/carePlanRoutes.js`, `backend/tests/carePlans.test.js`, `frontend/src/services/carePlanService.js`, `frontend/src/modules/carePlans/{CarePlansListPage.jsx,CarePlanFormPage.jsx,CarePlanDetailPage.jsx}`.

---

## 11. Risks & Unanswered Client Questions

1. **Care Plan Domains/Categories:** Are care plan domains a fixed list (e.g., Personal Care, Mobility, Nutrition, Mental Health, Communication) or free-text? *(Assumed string field for now until confirmed.)*
2. **Default Review Frequency:** What is the standard review cycle (e.g., 30, 90, or 180 days) and "due soon" reminder threshold (assumed 14 days)?
3. **Approval / Sign-off Workflow:** Does a `DRAFT` care plan require Care Manager sign-off before becoming `ACTIVE`, and is Service User / Next-of-Kin consent signature/date required?
4. **Support Worker (`CARE_WORKER`) Access:** Confirm whether Support Workers should view all Care Plans or only Care Plans for assigned Service Users (requires assignment table).
5. **Final 8-Role Mapping:** Confirm which of the client's 8 final roles may create, edit, review, or archive Care Plans.

---

## 12. Recommended Implementation Sequence

1. Confirm client answers on domain list, sign-off rules, and `CARE_WORKER` scoping.
2. Update `schema.prisma` (`CarePlan`, `CarePlanVersion`, `CarePlanReview`) and run `npx prisma migrate dev --name phase3_2_care_plans`.
3. Update `seed.js` with `care_plans:create`, `care_plans:edit`, `care_plans:review`, `care_plans:archive` and run `npm run prisma:seed`.
4. Implement backend validators, service (transactional versioning & reviews), controller, and routes.
5. Implement frontend list, form, and detail/review/version-history pages and wire `AppRoutes.jsx`.
6. Run `npm test` (including new `carePlans.test.js`) and `npm run build`, then perform QA.

