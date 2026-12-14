# Frontend Audit Report (Post-Wave 1 Verification)

**Audit Scope:** `c:\Users\ASUS\Desktop\healthcare\frontend\src` (strict read-only static code inspection)  
**Date:** 2026-12-14  
**Verification Method:** Static inspection of frontend routes, layouts, services, contexts, UI primitives, utilities, and module pages. (Runtime build/browser execution was not performed under strict read-only audit rules.)

---

## 1. Verification of Previously Reported Bugs

| Bug / Audit ID | Area | Status | Evidence (`file:line`) | Notes |
| --- | --- | --- | --- | --- |
| **BUG-010** | `Button` `asChild` support | **RESOLVED** | `frontend/src/components/ui/button.jsx:31-40` | `asChild` and `type = 'button'` are destructured; when `asChild && React.isValidElement(children)`, `React.cloneElement` merges `props`, `ref`, and `cn(buttonClasses, children.props.className)` onto the child element without leaking `type="button"`. |
| **BUG-022** | `HrManagementPage` `expiringDocuments.value` | **RESOLVED** | `frontend/src/modules/hr/HrManagementPage.jsx:131-133,225`; `backend/src/services/dashboardService.js:113-123,244-259` | Backend returns `widgets.expiringDocuments.value` from `prisma.staffDocument.count(...)`. Frontend reads `dashboard?.widgets?.expiringDocuments?.value ?? expiringDocs.length`. |
| **BUG-023** | `MedicationDetailPage` correction `outcomeReason` | **RESOLVED** | `frontend/src/modules/medications/MedicationDetailPage.jsx:394-405` | `required` on both `<FormField>` and `<Input>` is gated by `['REFUSED', 'OMITTED', 'UNAVAILABLE', 'OTHER'].includes(correctionForm.outcome)`. |
| **BUG-024** | `AppRoutes` `React.lazy` + `vite.config.js` `manualChunks` | **RESOLVED (Static)** | `frontend/src/routes/AppRoutes.jsx:8-135,158-164`; `frontend/vite.config.js:16-23` | All page modules use `lazyNamed(...)` wrapping `React.lazy(...)` inside `<Suspense>`. `vite.config.js` configures `react-vendor` and `ui-vendor` `manualChunks`. |
| **AUDIT-010** (`FE-01`) | Local `datetime-local` defaults (`toLocalDateTimeInput`) | **RESOLVED** | `frontend/src/utils/dateTime.js:4-7`; `frontend/src/modules/dailyCareNotes/DailyCareNoteFormPage.jsx:15,25`; `frontend/src/modules/medications/MedicationDetailPage.jsx:19,43` | `toLocalDateTimeInput(date = new Date())` formats local `getFullYear()`, `getMonth() + 1`, `getDate()`, `getHours()`, `getMinutes()` into `YYYY-MM-DDTHH:mm`, and is used for both `activityAt` and `administeredAt` defaults. |
| **AUDIT-011** (`FE-02`) | `RiskAssessmentDetailPage` `act-owner` placeholder & default | **RESOLVED** | `frontend/src/modules/riskAssessments/RiskAssessmentDetailPage.jsx:73-76,285-301,311` | `defaultOwnerId` checks `ownerList.some((o) => o.id === user?.id) ? user.id : ownerList[0]?.id || ''`, `<Select id="act-owner">` includes `<option value="" disabled>Select owner...</option>`, and the submit button is disabled when `!actionOwnerId`. |
| **AUDIT-013** (`FE-06`) | `apiClient` session cleanup on non-`TOKEN_EXPIRED` `401` | **RESOLVED** | `frontend/src/services/apiClient.js:78-81,91-111` | `hadAccessToken = Boolean(inMemoryAccessToken)` is captured before the request; on `401 && !skipAuthRefresh` when `code !== 'TOKEN_EXPIRED'` and `hadAccessToken` is true, `setAccessToken(null)` and `onUnauthorizedCallback()` are invoked. |

---

## 2. Currently Active Frontend Findings

### FE-03 (Low): `RolesPage` permission checkboxes remain interactive in Demo Mode
- **File:** `frontend/src/modules/admin/RolesPage.jsx:154,168-173`
- **Root Cause:** The Save button is disabled via `disabled={isDemoMode || saving || !activeRole}` (line 154), but the `<input type="checkbox">` elements (lines 168-173) omit `disabled={isDemoMode || saving}`.
- **Expected vs Actual:** In Demo Mode, checkboxes should be read-only/disabled to match all other forms and prevent misleading UI state changes.
- **Recommended Fix:** Add `disabled={isDemoMode || saving}` to the permission `<input type="checkbox">`.

### FE-04 (Medium): Dropdowns & `RecruitmentListPage` applicant KPI capped at `limit: 50`
- **Files:**
  - `frontend/src/modules/actionPlans/ActionPlanFormPage.jsx:84,86,87,89,91`
  - `frontend/src/modules/audits/AuditFormPage.jsx:54,56`
  - `frontend/src/modules/carePlans/CarePlanFormPage.jsx:58`
  - `frontend/src/modules/compliance/ComplianceFormPage.jsx:63,65`
  - `frontend/src/modules/dailyCareNotes/DailyCareNoteFormPage.jsx:45,49`
  - `frontend/src/modules/medications/MedicationFormPage.jsx:41`
  - `frontend/src/modules/policies/PolicyDetailPage.jsx:67`
  - `frontend/src/modules/policies/PolicyFormPage.jsx:55`
  - `frontend/src/modules/recruitment/RecruitmentListPage.jsx:55,64-67`
  - `frontend/src/modules/recruitment/VacancyFormPage.jsx:50`
  - `frontend/src/modules/riskAssessments/RiskAssessmentFormPage.jsx:58`
  - `frontend/src/modules/training/TrainingPage.jsx:132`
- **Root Cause:** Form selectors fetch `page: 1, limit: 50` (the backend max page size) without search-as-you-type or pagination, and `RecruitmentListPage` computes `totalApplicants` by summing `_count.applicants` over only the first 50 vacancies.
- **Impact:** Once staff, service users, care plans, audits, compliance records, risk assessments, or vacancies exceed 50 records, items beyond #50 are unreachable in dropdowns and `RecruitmentListPage` undercounts applicants.
- **Recommended Fix:** Add searchable async comboboxes or dedicated lightweight lookup endpoints for selectors, and compute applicant totals server-side.

### FE-05 (Low): `Sidebar` `isGroupActive` uses exact path match instead of prefix match
- **File:** `frontend/src/layouts/Sidebar.jsx:55`
- **Root Cause:** `const isGroupActive = item.children.some((c) => location.pathname === c.path);`
- **Expected vs Actual:** On nested subroutes (e.g., `/staff-records/:id`, `/care-plans/new`, `/action-plans/:id/edit`), `isGroupActive` evaluates to `false`, so collapsed sidebar group icons and expanded group headers lose active styling.
- **Recommended Fix:** Match `location.pathname === c.path || location.pathname.startsWith(\`\${c.path}/\`)`.

### FE-07 (Low): Chatty list KPIs trigger 2–5 extra `limit: 1` API calls per load/filter
- **Files:**
  - `frontend/src/modules/actionPlans/ActionPlansListPage.jsx:79-82` (4 extra calls)
  - `frontend/src/modules/audits/AuditsListPage.jsx:53-56` (4 extra calls)
  - `frontend/src/modules/compliance/ComplianceListPage.jsx:62-66` (5 extra calls)
  - `frontend/src/modules/hr/HrManagementPage.jsx:55,58,61,64` (4 extra calls)
  - `frontend/src/modules/policies/PoliciesListPage.jsx:65-68` (4 extra calls)
  - `frontend/src/modules/recruitment/RecruitmentListPage.jsx:56-57` (2 extra calls)
  - `frontend/src/modules/training/TrainingPage.jsx:128-131` (4 extra calls)
- **Root Cause:** List pages fire parallel `limit: 1` requests per status to read `pagination.total` for KPI cards.
- **Recommended Fix:** Return status counts in a `summary` object on the list endpoint or via a dedicated summary endpoint.

### FE-08 (Medium): `/reports` remains a Phase 1 placeholder; `/notifications` and `/settings` are absent
- **Files:**
  - `frontend/src/utils/navigation.js:158-164`
  - `frontend/src/routes/AppRoutes.jsx:153-155,555-565`
  - `frontend/src/modules/placeholder/ModulePlaceholderPage.jsx:18,30-31`
  - `frontend/src/layouts/Header.jsx:51-88`
- **Root Cause:** `/reports` is not in `implementedIds` in `AppRoutes.jsx`, so it renders `ModulePlaceholderPage` ("Phase 1 Placeholder"). `/notifications` and `/settings` have no routes, pages, or header entry points.
- **Recommended Fix:** Implement `/reports` operational reporting views (or remove from primary nav if out of scope) and add `/notifications` & `/settings` if required by product scope.
