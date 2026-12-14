---
phase: 10
plan: 10-01
title: Validation, Optimistic Locking & Frontend Performance
status: completed
bugs_addressed: [BUG-013, BUG-014, BUG-015, BUG-016, BUG-017, BUG-018, BUG-019, BUG-020, BUG-021, BUG-022, BUG-023, BUG-024]
---

# Summary 10-01: Validation, Optimistic Locking & Frontend Performance

## Changes Made

### 1. ErrorHandler Mapping & Service FK/Date Checks (`BUG-013`, `BUG-014`, `BUG-015`, `BUG-017`, `BUG-018`)
- **`backend/src/middleware/errorHandler.js`**: Mapped Prisma `P2003` (`400 FOREIGN_KEY_VIOLATION`) and `P2023` (`400 INVALID_ID_FORMAT`).
- **`backend/src/services/riskAssessmentService.js`**: Validated `templateId` (`isActive: true`) in `createRiskAssessment`, and validated `responsibleUserId` (`isActive: true`) and `carePlanId` (`serviceUserId` match) in `updateRiskAssessment`.
- **`backend/src/services/roleService.js`**: Deduplicated `permissionKeys` with `new Set(...)` in `createRole`.
- **`backend/src/services/auditService.js`**: Fixed `updateAudit` `serviceUserId` conflict check so clearing `serviceUserId` to `null` also checks for conflicting `AUDIT` action plans.
- **`backend/src/services/trainingService.js`**: Enforced `expiryDate >= completedDate` across all statuses in `validateTrainingStatusDates`.

### 2. Nullable Date Clearing & Empty-PATCH Refines (`BUG-016`, `BUG-021`)
- **`backend/src/validators/common.js`**: Created shared helpers `dateOnlySchema`, `optionalNullableDate` (`"" -> null`, `undefined -> undefined`), `optionalNullableString` (`"" -> null`, `undefined -> undefined`), `optionalExpectedUpdatedAt`, and `hasAnyMutableField`.
- **Validators updated**: `staffValidators.js`, `recruitmentValidators.js`, `trainingValidators.js`, `policyValidators.js`, `riskAssessmentValidators.js`, `complianceValidators.js`, `auditValidators.js`, `actionPlanValidators.js`, `userValidators.js` now use the shared helpers and reject empty `PATCH` payloads via `.refine(...)`.

### 3. Optimistic Locking & MAR Correction Outcome Filter (`BUG-019`, `BUG-020`)
- **`backend/src/services/carePlanService.js`**: Moved `addCarePlanReview` read inside `prisma.$transaction` with `SELECT ... FOR UPDATE` on `care_plans`.
- **`backend/src/services/actionPlanService.js`**, **`auditService.js`**, **`complianceService.js`**, **`staffService.js`**: Added `updatedAt` CAS (`updateMany` with `where: { id, updatedAt: expectedUpdatedAt }`) inside `$transaction`, throwing `409 VERSION_CONFLICT` on concurrent modification.
- **`backend/src/services/medicationService.js`**: Updated `listAdministrations` when `outcome` is supplied to query `OR: [{ outcome }, { corrections: { some: {} } }]`, enrich administrations, and filter/paginate by `effectiveValues.outcome`.

### 4. Frontend HR KPI Count, MAR Correction Validation & Code Splitting (`BUG-022`, `BUG-023`, `BUG-024`)
- **`backend/src/services/dashboardService.js`** & **`frontend/src/modules/hr/HrManagementPage.jsx`**: Returned total `expiringDocuments.value` count from `dashboardService.js` and rendered it in `HrManagementPage.jsx`.
- **`frontend/src/modules/medications/MedicationDetailPage.jsx`**: Added conditional `required` on `outcomeReason` in the MAR correction form when `outcome` is `REFUSED`, `OMITTED`, `UNAVAILABLE`, or `OTHER`.
- **`frontend/src/routes/AppRoutes.jsx`** & **`frontend/vite.config.js`**: Converted route page imports to `React.lazy()` + `<Suspense>` and added `manualChunks` (`react-vendor`, `ui-vendor`), reducing the main entry chunk from `636.30 kB` to `245.84 kB` (`75.69 kB` gzip).

## Verification
- `node --check` passed on all 21 modified/created backend files.
- Zod schema verification passed: empty `PATCH` payloads rejected (`updateStaffSchema`, `updateUserSchema`), `endDate: ""` transformed to `null`, omitted fields preserved as `undefined`.
- `npm run build` (`vite build`) in `frontend/` succeeded with exit code 0 (`dist/assets/index-DhoAQVVh.js` = `245.84 kB`).
