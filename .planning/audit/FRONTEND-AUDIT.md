# Frontend Audit Report

**Scope:** `c:\Users\ASUS\Desktop\healthcare\frontend\src`  
**Method:** Static code inspection of all routes, layouts, contexts, UI primitives, hooks, utilities, and module pages. (No runtime browser execution was performed in this read-only audit.)

---

## 1. Architecture & Core Infrastructure

| Area | File | Status | Notes |
|---|---|---|---|
| Entry & Error Boundary | `App.jsx`, `main.jsx`, `ErrorBoundary.jsx` | Pass | `BrowserRouter` -> `AuthProvider` -> `LayoutProvider` -> `ErrorBoundary` -> `AppRoutes`. |
| Auth Context | `context/AuthContext.jsx` | Pass | In-memory access token only (`apiClient.js:4`); session restored via `POST /api/auth/refresh` (`AuthContext.jsx:21-43`); `hasPermission` checks `user.permissions`. |
| Layout Context | `context/LayoutContext.jsx` | Pass | Manages `sidebarCollapsed` and `mobileMenuOpen`; auto-closes mobile drawer at `>= 1024px`. |
| Route Guards | `ProtectedRoute.jsx`, `PermissionRoute.jsx` | Pass | Unauthenticated users redirect to `/login` with `state.from`; unauthorized users redirect to `/access-denied`. |
| Navigation & Sidebar | `utils/navigation.js`, `layouts/Sidebar.jsx`, `layouts/Header.jsx` | Pass (with minor note) | Strictly 8 approved main sidebar menus; Admin area (`/admin/users`, `/admin/roles`) linked from Header when `users:manage` or `roles:manage` is granted. |
| Storage & Mock Data | `frontend/src/**/*` | Pass | Zero `localStorage`, `sessionStorage`, `TODO`/`FIXME`, or mock/hardcoded dataset fallbacks found. |
| Responsive Tables | `components/tables/ResponsiveTable.jsx` | Pass | Renders `<table>` on `md+` and stacked key-value cards on `<768px`. |

---

## 2. Route & Page Inventory (`AppRoutes.jsx`)

All routes in `AppRoutes.jsx` were inspected:
- Public: `/login` (`LoginPage`)
- Authenticated Shell (`ProtectedRoute` + `AppLayout`):
  - `/` (`DashboardPage` — `dashboard:view`)
  - `/hr` (`HrManagementPage` — `hr:view`)
  - `/staff-records`, `/staff-records/new`, `/staff-records/:id`, `/staff-records/:id/edit` (`staff_records:view` / `staff_records:manage`)
  - `/recruitment`, `/recruitment/new`, `/recruitment/:id`, `/recruitment/:id/edit` (`recruitment:view` / `recruitment:manage`)
  - `/training` (`TrainingPage` — `training:view`)
  - `/policies`, `/policies/new`, `/policies/:id`, `/policies/:id/edit` (`anyOf: ['policies:view', 'policies:manage', 'policies:acknowledge']` / `policies:manage`)
  - `/compliance`, `/compliance/new`, `/compliance/:id`, `/compliance/:id/edit` (`compliance:view` / `compliance:manage`)
  - `/audits`, `/audits/new`, `/audits/:id`, `/audits/:id/edit` (`audits:view` / `audits:manage`)
  - `/action-plans`, `/action-plans/new`, `/action-plans/:id`, `/action-plans/:id/edit` (`action_plans:view` / `action_plans:manage`)
  - `/service-users`, `/service-users/new`, `/service-users/:id`, `/service-users/:id/edit` (`service_users:view` / `create` / `edit`)
  - `/care-plans`, `/care-plans/new`, `/care-plans/:id`, `/care-plans/:id/edit` (`care_plans:view` / `create` / `edit`)
  - `/risk-assessments`, `/risk-assessments/new`, `/risk-assessments/:id`, `/risk-assessments/:id/edit` (`risk_assessments:view` / `create` / `edit`)
  - `/daily-care-notes`, `/daily-care-notes/new`, `/daily-care-notes/:id` (`daily_care_notes:view` / `create`)
  - `/medication-records`, `/medication-records/new`, `/medication-records/:id` (`medication_records:view` / `manage`)
  - `/reports` (`ModulePlaceholderPage` — `compliance:view`, only remaining placeholder route)
  - `/admin/users` (`UsersPage` — `users:manage`), `/admin/roles` (`RolesPage` — `roles:manage`)
  - `/access-denied` (`AccessDeniedPage`), `*` -> `<Navigate to="/" replace />`

---

## 3. Identified Frontend Findings

### [FE-001] HIGH — `Button` component does not implement `asChild`, causing invalid nested `<button><a>` HTML and React DOM warnings across 50 call sites
- **Location:** `frontend/src/components/ui/button.jsx:30-41` and 50 call sites across 18 module pages (e.g., `HrManagementPage.jsx:124,146,154,266`, `StaffRecordsListPage.jsx:138,145,166`, `StaffDetailPage.jsx:260,267`, `StaffFormPage.jsx:197,393`, `RecruitmentListPage.jsx:133,140,161`, `VacancyDetailPage.jsx:316,323`, `VacancyFormPage.jsx:165,297`, `PoliciesListPage.jsx:149,156,177`, `PolicyDetailPage.jsx:219,226`, `PolicyFormPage.jsx:190,354`, `ComplianceListPage.jsx:151,158,179`, `ComplianceDetailPage.jsx:116,128`, `ComplianceFormPage.jsx:195,386`, `AuditsListPage.jsx:129,136,157`, `AuditDetailPage.jsx:173,181,409`, `AuditFormPage.jsx:163,299`, `ActionPlansListPage.jsx:160,167,188`, `ActionPlanDetailPage.jsx:93,101,220,235,252`, `ActionPlanFormPage.jsx:283,551`).
- **Root Cause:** `Button` spreads `...props` onto `<button>` without destructuring or handling `asChild`. Passing `<Button asChild><Link ... /></Button>` renders `<button aschild="true"><a href="...">...</a></button>`.
- **Impact:** React emits invalid DOM attribute warnings (`asChild`), produces invalid HTML (interactive `<a>` nested inside `<button>`), breaks screen-reader semantics/keyboard focus, and clicking the outer button padding outside the `<a>` does not trigger navigation. (Note: `<Link><Button>` in `ServiceUsersListPage.jsx`, `CarePlansListPage.jsx`, `Header.jsx`, etc. also nests `<button>` inside `<a>`.)
- **Recommended Fix:** Implement `asChild` in `button.jsx` (using `@radix-ui/react-slot` or `React.cloneElement` on the single child element, merging `className` and `ref`) and standardize all navigation buttons to `<Button asChild><Link ... /></Button>`.

### [FE-002] MEDIUM — `HrManagementPage` displays capped `take: 5` dashboard widget length as total Expiring Documents count
- **Location:** `frontend/src/modules/hr/HrManagementPage.jsx:131,218-227` (reading `dashboard?.widgets?.expiringDocuments?.items` from `backend/src/services/dashboardService.js:73`).
- **Root Cause:** `dashboardService.js:73` queries `prisma.staffDocument.findMany({ ..., take: 5 })` for the dashboard preview table, and `HrManagementPage.jsx:223` renders `expiringDocs.length` in the "Expiring Documents" KPI card.
- **Impact:** If more than 5 staff documents are expiring/expired, the KPI card inaccurately displays `5`.
- **Recommended Fix:** Either return a dedicated `expiringDocumentsCount` in `dashboardService.js` or clearly label the card as showing up to 5 recent/urgent items.

### [FE-003] MEDIUM — `MedicationDetailPage` MAR Correction form omits client-side `required` on `outcomeReason` for non-administered outcomes
- **Location:** `frontend/src/modules/medications/MedicationDetailPage.jsx:394-400` vs `backend/src/validators/medicationValidators.js:131-141`.
- **Root Cause:** While the "Record MAR Administration" form (`MedicationDetailPage.jsx:251-261`) conditionally shows and requires `outcomeReason` for `REFUSED`, `OMITTED`, `UNAVAILABLE`, and `OTHER`, the "Append MAR Correction" form (`MedicationDetailPage.jsx:394-400`) leaves `outcomeReason` optional even when those outcomes are selected.
- **Impact:** Submitting a correction with `REFUSED`/`OMITTED`/`UNAVAILABLE`/`OTHER` and an empty reason fails with a 400 validation error from the backend.
- **Recommended Fix:** Mark `outcomeReason` as `required` in the correction form when `['REFUSED', 'OMITTED', 'UNAVAILABLE', 'OTHER'].includes(correctionForm.outcome)`.

### [FE-004] LOW — `DailyCareNoteFormPage` and `MedicationDetailPage` initialize `datetime-local` inputs with UTC `.toISOString().slice(0, 16)`
- **Location:** `frontend/src/modules/dailyCareNotes/DailyCareNoteFormPage.jsx:24`, `frontend/src/modules/medications/MedicationDetailPage.jsx:42`.
- **Root Cause:** `new Date().toISOString().slice(0, 16)` formats UTC time, whereas `<input type="datetime-local">` interprets its `value` as local wall-clock time.
- **Impact:** In non-UTC timezones (e.g., BST `UTC+1`), the pre-filled timestamp is shifted by the local timezone offset.
- **Recommended Fix:** Format the default `datetime-local` value using local year/month/day/hours/minutes.

### [FE-005] LOW — `RiskAssessmentDetailPage` Control Action form lacks a fallback empty option when `owners` is empty or `user.id` is absent
- **Location:** `frontend/src/modules/riskAssessments/RiskAssessmentDetailPage.jsx:73,283-294`.
- **Root Cause:** `actionOwnerId` defaults to `user?.id || ownerList[0]?.id || ''`, and `<Select id="act-owner">` has no `<option value="">Select owner...</option>` placeholder.
- **Recommended Fix:** Add `<option value="" disabled>Select owner...</option>` and disable submit if `!actionOwnerId`.

### [FE-006] LOW — `RolesPage` permission checkboxes remain interactive in Demo Mode
- **Location:** `frontend/src/modules/admin/RolesPage.jsx:168-173`.
- **Root Cause:** The "Save Permissions" button is disabled when `isDemoMode` is true (`line 154`), but individual `<input type="checkbox">` elements are not disabled.
- **Recommended Fix:** Add `disabled={isDemoMode || saving}` to the permission checkboxes.

### [FE-007] LOW — Form dropdowns & KPI aggregations capped at `limit: 50`
- **Location:** `CarePlanFormPage.jsx:58`, `RiskAssessmentFormPage.jsx:58`, `DailyCareNoteFormPage.jsx:44,48`, `MedicationFormPage.jsx:41`, `RecruitmentListPage.jsx:55`, `VacancyFormPage.jsx:50`, `PolicyFormPage.jsx:55`, `PolicyDetailPage.jsx:67`, `ComplianceFormPage.jsx:63,65`, `AuditFormPage.jsx:54,56`, `ActionPlanFormPage.jsx:84,86-91`, `TrainingPage.jsx:132`.
- **Root Cause:** Backend list endpoints enforce `limit` max `50`; frontend dropdowns and `RecruitmentListPage` applicant totals fetch only page 1 with `limit: 50`.
- **Impact:** Organizations with >50 active service users, staff, vacancies, etc. will see truncated dropdowns or undercounted `stats.applicants` on `RecruitmentListPage.jsx:64-73`.
- **Recommended Fix:** Add lightweight `/options` endpoints or paginate/search asynchronously for large datasets.

### [FE-008] LOW — `Sidebar.jsx` `isGroupActive` only checks exact `location.pathname === c.path`
- **Location:** `frontend/src/layouts/Sidebar.jsx:55`.
- **Root Cause:** `item.children.some((c) => location.pathname === c.path)` does not match nested detail/edit routes (e.g., `/care-plans/:id`).
- **Recommended Fix:** Use `location.pathname === c.path || location.pathname.startsWith(`${c.path}/`)`.

### [FE-009] LOW — `ModulePlaceholderPage.jsx` still displays Phase 1 copy for `/reports` and `UsersPage`/`RolesPage` lack Edit User / Create Role UI
- **Location:** `frontend/src/modules/placeholder/ModulePlaceholderPage.jsx:18,29-32`, `frontend/src/modules/admin/UsersPage.jsx`, `frontend/src/modules/admin/RolesPage.jsx`.
- **Details:**
  - `/reports` renders `ModulePlaceholderPage` with "Phase 1 Placeholder" / "Phase 1 establishes the application shell..." text.
  - `UsersPage.jsx` supports creating and toggling `isActive`, but has no UI to edit `firstName`, `lastName`, or `roleId` (even though `PATCH /api/users/:id` supports them).
  - `adminService.js` exports `createRole`, `authService.js` exports `fetchCurrentUser`, and `healthService.js` exports `fetchHealthStatus`, none of which are wired to any UI component.
