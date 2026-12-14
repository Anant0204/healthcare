---
phase: 9
plan: 09-02
title: Query Filter Fixes, Date Validation, Token Race, Email Sync & Button asChild
status: completed
bugs_addressed: [BUG-005, BUG-006, BUG-007, BUG-010, BUG-011, BUG-012]
---

# Summary 09-02: Query Filter Fixes, Date Validation, Token Race, Email Sync & Button asChild

## Changes Made

### 1. Query Filter Intersections (`BUG-005`, `BUG-006`)
- **`backend/src/services/dailyCareNoteService.js`**: Combined `concernsOnly` and `search` `OR` clauses into `where.AND` in `listDailyCareNotes` so `search` no longer overwrites `concernsOnly`.
- **`backend/src/services/carePlanService.js`**: Combined `restrictedWhere`/`status`, `reviewDueOnly`, and `search` via `where.AND` in `listCarePlans`, preserving `CARE_WORKER_VISIBLE_STATUSES` and intersecting `status` with `reviewDueOnly`.
- **`backend/src/services/riskAssessmentService.js`**: Combined `status`, `reviewDueOnly`, and `search` via `where.AND` in `listRiskAssessments` so `reviewDueOnly` no longer overwrites `status`.

### 2. Date String Validation (`BUG-007`)
- **`backend/src/validators/dailyCareNoteValidators.js`**: Added `.refine((v) => v === '' || !Number.isNaN(Date.parse(v)), ...)` validation to `dateFrom` and `dateTo` in `listDailyCareNotesQuerySchema`.
- **`backend/src/validators/medicationValidators.js`**: Added `.refine((v) => v === '' || !Number.isNaN(Date.parse(v)), ...)` validation to `dateFrom` and `dateTo` in `listAdministrationsQuerySchema`, and validated `scheduledFor` in `createAdministrationSchema` so malformed date strings return `400 VALIDATION_ERROR`.

### 3. Atomic Refresh Token Rotation & Linked User Email Guard (`BUG-011`, `BUG-012`)
- **`backend/src/services/authService.js`**: Replaced non-atomic `prisma.refreshToken.update` in `refreshUserSession` with an interactive `prisma.$transaction` using `tx.refreshToken.updateMany({ where: { id: existingRecord.id, revokedAt: null }, ... })`. When `count === 0`, all active tokens in `familyId` are revoked and `401 REFRESH_TOKEN_REUSED` is thrown after committing the revocation.
- **`backend/src/utils/staffLinking.js`**: Added shared `syncLinkedUserEmail(tx, user, targetEmail, confirmUserEmailSync)` helper that rejects mismatched `User.email` updates with `409 USER_EMAIL_SYNC_REQUIRED` unless `confirmUserEmailSync` is `true`, and revokes all active `RefreshToken` rows for the user when `User.email` is updated.
- **`backend/src/validators/staffValidators.js` & `backend/src/validators/recruitmentValidators.js`**: Added optional `confirmUserEmailSync` boolean field (default `false`) to `createStaffSchema`, `updateStaffSchema`, and `hireApplicantSchema`.
- **`backend/src/services/staffService.js` & `backend/src/services/recruitmentService.js`**: Replaced silent `tx.user.update` email overwrites with `syncLinkedUserEmail(...)`.

### 4. `Button` `asChild` Support (`BUG-010`)
- **`frontend/src/components/ui/button.jsx`**: Destructured `asChild = false` and `children` in `Button`, returning `React.cloneElement(children, { ...props, ref, className: cn(buttonClasses, children.props.className) })` when `asChild && React.isValidElement(children)`.

## Verification
- `node --check` passed on all 11 modified backend files.
- Zod schema validation checks (`listDailyCareNotesQuerySchema`, `listAdministrationsQuerySchema`, `createAdministrationSchema`) passed: invalid date strings rejected, valid dates accepted.
- `npm run build` (`vite build`) in `frontend/` completed with exit code 0 (`dist/assets/index-Bp7I7IaL.js` built).
