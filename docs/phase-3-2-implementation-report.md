# Beaumont Ridge — Phase 3.2 Implementation Report: Care Plans & Reviews

**Status:** Implemented & Verified (Backend APIs, Live PostgreSQL Migration & Tests, Frontend Build)  
**Migration:** `20261211112136_phase3_2_care_plans` (applied to local development database `HealthCare`)

---

## 1. Files Created and Modified

### Database & Seed
- Modified [schema.prisma](file:///Users/Software/Kiaan/HealthCare%20New/backend/prisma/schema.prisma) (`CarePlanStatus`, `ReviewOutcome`, `CarePlan`, `CarePlanVersion`, `CarePlanReview`, and reverse relations on `User` and `ServiceUser`)
- Modified [seed.js](file:///Users/Software/Kiaan/HealthCare%20New/backend/prisma/seed.js) (added `care_plans:create`, `care_plans:edit`, `care_plans:review`, `care_plans:archive`)

### Backend (`backend/src/` & `backend/tests/`)
- Created [carePlanValidators.js](file:///Users/Software/Kiaan/HealthCare%20New/backend/src/validators/carePlanValidators.js)
- Created [carePlanService.js](file:///Users/Software/Kiaan/HealthCare%20New/backend/src/services/carePlanService.js)
- Created [carePlanController.js](file:///Users/Software/Kiaan/HealthCare%20New/backend/src/controllers/carePlanController.js)
- Created [carePlanRoutes.js](file:///Users/Software/Kiaan/HealthCare%20New/backend/src/routes/carePlanRoutes.js)
- Modified [index.js](file:///Users/Software/Kiaan/HealthCare%20New/backend/src/routes/index.js)
- Created [carePlans.test.js](file:///Users/Software/Kiaan/HealthCare%20New/backend/tests/carePlans.test.js)

### Frontend (`frontend/src/`)
- Created [carePlanService.js](file:///Users/Software/Kiaan/HealthCare%20New/frontend/src/services/carePlanService.js)
- Created [CarePlansListPage.jsx](file:///Users/Software/Kiaan/HealthCare%20New/frontend/src/modules/carePlans/CarePlansListPage.jsx)
- Created [CarePlanFormPage.jsx](file:///Users/Software/Kiaan/HealthCare%20New/frontend/src/modules/carePlans/CarePlanFormPage.jsx)
- Created [CarePlanDetailPage.jsx](file:///Users/Software/Kiaan/HealthCare%20New/frontend/src/modules/carePlans/CarePlanDetailPage.jsx)
- Created [CarePlanReviewForm.jsx](file:///Users/Software/Kiaan/HealthCare%20New/frontend/src/modules/carePlans/CarePlanReviewForm.jsx)
- Modified [AppRoutes.jsx](file:///Users/Software/Kiaan/HealthCare%20New/frontend/src/routes/AppRoutes.jsx)

---

## 2. Migration & Database Verification
- Verified active target DB before migration: `HealthCare` on `127.0.0.1:5432` (`NODE_ENV: development`).
- `npx prisma validate` passed.
- `npx prisma migrate dev --name phase3_2_care_plans` applied `20261211112136_phase3_2_care_plans` and regenerated `@prisma/client`.
- `npm run prisma:seed` updated permissions idempotently without disturbing existing users or demo accounts.

---

## 3. APIs Implemented (`/api/care-plans`)
All routes enforce `authenticate` and `rejectDemoWrites`:
- `GET /api/care-plans` (`care_plans:view` + record-level `CARE_WORKER` scoping)
- `GET /api/care-plans/owners` (`care_plans:create` or `care_plans:edit`; returns only `id`, `firstName`, `lastName`, `role.name` — no `email` or `passwordHash`)
- `GET /api/care-plans/:id` (`care_plans:view` + record-level `CARE_WORKER` check)
- `POST /api/care-plans` (`care_plans:create`) — creates `CarePlan` + initial `CarePlanVersion` v1 atomically
- `PATCH /api/care-plans/:id` (`care_plans:edit`) — requires `expectedVersion` and `changeReason`; blocks `ARCHIVED` plans (`400 CANNOT_EDIT_ARCHIVED_PLAN`); returns `409 VERSION_CONFLICT` on concurrent edit; appends immutable `CarePlanVersion`
- `POST /api/care-plans/:id/reviews` (`care_plans:review`) — appends `CarePlanReview` and updates `lastReviewedAt` & `nextReviewDate`
- `PATCH /api/care-plans/:id/status` (`care_plans:archive`) — enforces status transition state machine and `archivedAt`

---

## 4. RBAC & Record-Level Behavior
- `ADMIN` & `CARE_MANAGER`: `care_plans:view`, `care_plans:create`, `care_plans:edit`, `care_plans:review`, `care_plans:archive`.
- `NURSE`: `care_plans:view`, `care_plans:create`, `care_plans:edit`, `care_plans:review` (no archive).
- `CARE_WORKER`: Record-level scoped to `leadOwnerId === req.user.id` only (cannot view other care plans, cannot create/edit/review/archive).
- Demo accounts: Blocked on all mutations (`403 DEMO_READ_ONLY`).

---

## 5. Test & Build Results
- **Backend & Live PostgreSQL Tests (`npm test`):** **19/19 tests passed** across 5 suites (`auth.test.js`, `carePlans.test.js`, `health.test.js`, `rbacMenu.test.js`, `serviceUsers.test.js`).
- **Frontend Production Build (`npm run build`):** Succeeded (`vite build`).

---

## 6. Known Limitations & Pending Client Confirmations
- `CarePlan.domain` is currently a configurable string; client confirmation needed on fixed domain list vs. free-text.
- Review reminder window defaults to 14 days; confirm standard review cycle and reminder threshold.
- `CARE_WORKER` caseload assignment (`ServiceUserAssignment`) is deferred until client confirms assignment workflow.
- Live browser visual QA remains for manual check (Chrome DevTools remote debugging / Playwright unavailable in this environment).

