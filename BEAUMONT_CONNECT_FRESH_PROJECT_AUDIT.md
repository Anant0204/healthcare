# Beaumont Connect — Fresh Project Audit & Dashboard Discovery

**Audit Date:** 2026-12-15  
**Scope:** Strictly read-only, evidence-based audit of the current codebase (`main` @ `818b910`).  
**Browser Verification Note:** Visual browser inspection was not performed during this audit; all findings below are verified directly from the current source files, Prisma schema, migrations, routes, controllers, services, and git history.

---

## 1. Current Project Architecture

### Frontend Stack & Entry Points
- **Framework:** React 19 (`^19.0.0`) + Vite + JavaScript + Tailwind CSS + `lucide-react` + `socket.io-client` (`^4.8.4`)
- **Entry Points:**
  - `frontend/index.html` (title: `Beaumont Ridge | Care Group`, favicon: `/beaumont-logo.svg`)
  - `frontend/src/main.jsx` -> `frontend/src/App.jsx` -> `frontend/src/routes/AppRoutes.jsx`
- **Auth & API Client:**
  - `frontend/src/context/AuthContext.jsx` (in-memory JWT access token + HttpOnly cookie `/api/auth/refresh` on mount)
  - `frontend/src/services/apiClient.js` (fetch wrapper with `navigator.locks('auth-refresh')` cross-tab refresh serialization)
  - `frontend/src/components/auth/ProtectedRoute.jsx` & `PermissionRoute.jsx`
- **Layout Shell:**
  - `frontend/src/layouts/AppLayout.jsx` (fixed sidebar + top header + demo banner + `<Outlet />`)
  - `frontend/src/layouts/Sidebar.jsx` & `frontend/src/layouts/Header.jsx`

### Backend Stack & Entry Points
- **Framework:** Node.js + Express (`^4.21.2`) + Prisma (`^6.5.0`) + PostgreSQL + Zod (`^3.24.2`) + Socket.io (`^4.8.4`)
- **Entry Points:**
  - `backend/src/server.js` (starts HTTP server and attaches `attachForumSocket(server, app)`)
  - `backend/src/app.js` (Helmet, centralized CORS `corsOptions` in `backend/src/config/cors.js`, cookie-parser, JSON parser, global IP rate limiter skipping authenticated `/forum` traffic, mounts `/api` via `backend/src/routes/index.js`, centralized `errorHandler`)
- **Database:**
  - `backend/prisma/schema.prisma` (**34 models**, **10 migration folders** up to `20261215120000_staff_forum`)
  - `backend/prisma/seed.js` (40 granular permission keys across 4 provisional roles)

### Authentication & Login Flow
- **Endpoints (`backend/src/routes/authRoutes.js`):**
  - `POST /api/auth/login` (email + bcrypt password -> 15m JWT access token + rotating `br_refresh_token` HttpOnly `SameSite=None` cookie in production)
  - `POST /api/auth/demo-login` (authenticates seeded demo accounts when `DEMO_LOGIN_ENABLED=true`)
  - `POST /api/auth/refresh` (single-use rotating refresh token with `familyId` reuse detection)
  - `POST /api/auth/logout`, `GET /api/auth/me`, `POST /api/auth/change-password`
- **Demo Protection:** `rejectDemoWrites` middleware in `backend/src/middleware/auth.js` blocks write operations when `DEMO_READ_ONLY=true`.

---

## 2. Current Role & Permission Structure

Defined in `backend/prisma/seed.js` (`PERMISSIONS_CATALOG` = 40 permissions, `PROVISIONAL_ROLES` = 4 roles):

| Role | Access Scope Summary | Key Restrictions |
|---|---|---|
| `ADMIN` | All 40 permissions (`dashboard:view`, all HR/Staff/Recruitment/Training, all Service Users/Assignments/Clinical, all Compliance/Policies/Audits/Action Plans, `users:manage`, `roles:manage`) | None (full platform + `/admin/users`) |
| `CARE_MANAGER` | 38 permissions (all operational, HR, clinical, and governance modules) | No `users:manage`, no `roles:manage` |
| `NURSE` | 17 permissions (`dashboard:view`, `service_users:view`, `care_plans:view/create/edit/review`, `risk_assessments:view/create/edit`, `daily_care_notes:view/create/amend`, `medication_records:view/manage/administer/correct`, `policies:acknowledge`) | No HR/Staff/Recruitment/Training, no Compliance/Audits/Action Plans/Reports, cannot archive care plans/risk assessments |
| `CARE_WORKER` | 6 permissions (`dashboard:view`, `care_plans:view`, `daily_care_notes:view/create/amend`, `policies:acknowledge`) | No `service_users:view` directory access; Care Plans & Daily Notes scoped by `ServiceUserAssignment` (`backend/src/utils/assignmentAccess.js`); no Risk Assessments, no MAR, no HR, no Compliance/Reports |

*Note:* **Staff Forum (`/forum`, `/api/forum/*`)** is open to every authenticated staff member (`authenticate` without `requirePermissions`), so all 4 roles have access.

---

## 3. Actual Dashboard Inspection

**Component:** `frontend/src/modules/dashboard/DashboardPage.jsx`  
**Backend API:** `GET /api/dashboard/summary` -> `backend/src/controllers/dashboardController.js` -> `backend/src/services/dashboardService.js`

All 4 operational roles share the same `DashboardPage.jsx` component. Cards render conditionally based on `user.permissions` and backend widget availability:

| Role | Visible KPI & Overview Cards | Visible Operational Tables / Breakdowns | Shared vs Restricted |
|---|---|---|---|
| **ADMIN** | `Total Active Staff`, `Active Clients`, `Pending Tasks`, `Compliance Records`, `Open Vacancies`, `Active Policies`, `System Users`, `Active Accounts`, `Configured Roles` | `Compliance Status Breakdown`, `Audit Status & Open Findings`, `Upcoming & Expiring Training`, `Expiring Staff Documents`, `Recent Activities` (recent logins), `Medication Alerts (MAR)` | Full visibility across all widgets |
| **CARE_MANAGER** | `Total Active Staff`, `Active Clients`, `Pending Tasks`, `Compliance Records`, `Open Vacancies`, `Active Policies` | `Compliance Status Breakdown`, `Audit Status & Open Findings`, `Upcoming & Expiring Training`, `Expiring Staff Documents`, `Medication Alerts (MAR)` | Hidden: `System Users`, `Active Accounts`, `Configured Roles`, `Recent Activities` |
| **NURSE** | `Active Clients`, `Active Policies` | `Medication Alerts (MAR)` | Hidden: Staff/HR, Pending Tasks, Compliance, Audits, Training, Expiring Docs, Admin cards |
| **CARE_WORKER** | `Active Clients` (count of **assigned** active service users), `Pending Tasks` (`riskControlActions` count via `care_plans:view`), `Active Policies` | None | Strictly assignment-scoped `Active Clients`; no HR, no MAR alerts, no Compliance/Audits, no quick-tap care action tiles |
| **DEMO Mode** | Inherits the selected role's exact dashboard cards | Same as assigned role + top amber `DEMO MODE` badge/banner (`AppLayout.jsx`) | Write actions disabled when `DEMO_READ_ONLY=true` |

**Current Gap:** `DashboardPage.jsx` is strictly a read-only **KPI/aggregation summary**. None of the dashboard cards link into action workflows, and there is no tile-based quick-launch dashboard for Care Staff.

---

## 4. Complete Existing Module Inventory

| Module | Existing Frontend Page(s) | Backend API Base | Prisma Model(s) | Current Functionality | Status |
|---|---|---|---|---|---|
| **Management Dashboard** | `DashboardPage.jsx` | `/api/dashboard/summary` | Aggregates across 9+ models | Role-scoped KPI cards, breakdowns, alerts | **Working** |
| **HR Management** | `HrManagementPage.jsx` | Uses `/api/staff`, `/api/recruitment/vacancies`, `/api/training/*` | `StaffProfile`, `StaffDocument`, `RecruitmentVacancy`, `TrainingRecord` | Workforce overview Hub linking to Staff, Recruitment, Training | **Working** |
| **Staff Records** | `StaffRecordsListPage.jsx`, `StaffFormPage.jsx`, `StaffDetailPage.jsx` | `/api/staff` | `StaffProfile`, `StaffDocument` | List, search, create, edit, link `User`, document metadata CRUD, safe delete | **Working** |
| **Recruitment** | `RecruitmentListPage.jsx`, `VacancyFormPage.jsx`, `VacancyDetailPage.jsx` | `/api/recruitment` | `RecruitmentVacancy`, `RecruitmentApplicant` | Vacancy CRUD, applicant pipeline, atomic `HIRED` -> `StaffProfile` creation, safe delete | **Working** |
| **Training** | `TrainingPage.jsx` | `/api/training` | `TrainingCourse`, `TrainingRecord` | Course & staff training record CRUD, status/expiry tracking, safe delete | **Working** |
| **Service Users** | `ServiceUsersListPage.jsx`, `ServiceUserFormPage.jsx`, `ServiceUserDetailPage.jsx`, `ServiceUserAssignmentsCard.jsx` | `/api/service-users`, `/api/assignments` | `ServiceUser`, `ServiceUserAssignment` | Directory, search/filter, create/edit/archive/restore, support-worker assignment/revocation | **Working** |
| **Care Plans & Reviews** | `CarePlansListPage.jsx`, `CarePlanFormPage.jsx`, `CarePlanDetailPage.jsx`, `CarePlanReviewForm.jsx` | `/api/care-plans` | `CarePlan`, `CarePlanVersion`, `CarePlanReview` | Versioned care plans, concurrency checks, review recording, status transitions | **Working** |
| **Risk Assessments** | `RiskAssessmentsListPage.jsx`, `RiskAssessmentFormPage.jsx`, `RiskAssessmentDetailPage.jsx` | `/api/risk-assessments` | `RiskAssessmentTemplate`, `RiskAssessment`, `RiskAssessmentVersion`, `RiskControlAction` | Templates, versioned assessments, control actions, status transitions | **Working** |
| **Daily Care Notes** | `DailyCareNotesListPage.jsx`, `DailyCareNoteFormPage.jsx`, `DailyCareNoteDetailPage.jsx` | `/api/daily-care-notes` | `DailyCareNote`, `DailyCareNoteAmendment` | List/search/filter (`concernsOnly`), create note (free-text `category`, `shiftType`, `hasConcern`, `escalationRequired`, `handoverHighlight`), append-only amendments | **Working** |
| **Medication (MAR)** | `MedicationsListPage.jsx`, `MedicationFormPage.jsx`, `MedicationDetailPage.jsx` | `/api/medications` | `MedicationRecord`, `MedicationAdministration`, `MedicationAdministrationCorrection` | Prescriptions, MAR administration with immutable snapshot, PRN/refusal/escalation, append-only corrections | **Working** |
| **Compliance** | `ComplianceListPage.jsx`, `ComplianceFormPage.jsx`, `ComplianceDetailPage.jsx` | `/api/compliance` | `ComplianceRecord` | Org/Staff/ServiceUser compliance records, status tracking, safe delete | **Working** |
| **Policies** | `PoliciesListPage.jsx`, `PolicyFormPage.jsx`, `PolicyDetailPage.jsx` | `/api/policies` | `PolicyDocument`, `PolicyVersion`, `PolicyAcknowledgement` | Versioned policies, `externalDocumentUrl`, status workflow, self-service & admin acknowledgements, safe delete | **Working** |
| **Audits** | `AuditsListPage.jsx`, `AuditFormPage.jsx`, `AuditDetailPage.jsx` | `/api/audits` | `AuditRecord`, `AuditFinding` | Audit planning, sequential findings, status transitions | **Working** |
| **Action Plans** | `ActionPlansListPage.jsx`, `ActionPlanFormPage.jsx`, `ActionPlanDetailPage.jsx` | `/api/action-plans` | `ActionPlan` | Corrective actions linked to Audit/Compliance/Risk/General, safe delete | **Working** |
| **Reports** | `ReportsPage.jsx` | `/api/reports` | Queries across all clinical/HR/governance models | 25 report definitions across 5 categories, CSV export, Print/PDF | **Working** |
| **Staff Forum** | `ForumTopicsPage.jsx`, `ForumTopicPage.jsx`, `ForumNotices.jsx`, `useForumSocket.js` | `/api/forum` + Socket.io | `ForumTopic`, `ForumMessage` | All-staff topic forum, live Socket.io updates, soft delete, per-user rate limit | **Working** |
| **Admin: Users** | `UsersPage.jsx`, `ResetPasswordDialog.jsx` | `/api/users` | `User`, `Role` | Create user (6+ char password), activate/deactivate (disconnects forum socket), admin password reset | **Working** |
| **Admin: Roles** | `RolesPage.jsx` (exists on disk) | `/api/roles` | `Role`, `Permission`, `RolePermission` | Backend APIs complete; **frontend route `/admin/roles` missing in `AppRoutes.jsx`** | **Incomplete (Unrouted)** |
| **Branding & Logo** | `BeaumontLogo.jsx`, `beaumont-logo.svg`, `Header.jsx`, `Sidebar.jsx`, `LoginPage.jsx`, `index.html` | N/A | N/A | Updated to **Beaumont Ridge Care Group** + new SVG logo; **not yet renamed to "Beaumont Connect"** | **Partial** |

---

## 5. Existing Navigation & Route Mapping

Defined in `frontend/src/utils/navigation.js` (**9 main sidebar menus**):
1. **Dashboard** -> `/` (`dashboard:view`)
2. **Staff & HR** -> `/hr` (`hr:view`), `/staff-records` (`staff_records:view`), `/recruitment` (`recruitment:view`), `/training` (`training:view`)
3. **Staff Forum** -> `/forum` (`allStaff: true`, `/forum/:id`)
4. **Service Users** -> `/service-users` (`service_users:view`, `/service-users/new`, `/:id`, `/:id/edit`)
5. **Care Plans & Risk** -> `/care-plans` (`care_plans:view`), `/risk-assessments` (`risk_assessments:view`)
6. **Daily Care Notes** -> `/daily-care-notes` (`daily_care_notes:view`, `/new`, `/:id`)
7. **Medication (MAR)** -> `/medication-records` (`medication_records:view`, `/new`, `/:id`)
8. **Compliance & Governance** -> `/compliance` (`compliance:view`), `/policies` (`policies:view | policies:manage | policies:acknowledge`), `/audits` (`audits:view`), `/action-plans` (`action_plans:view`)
9. **Reports** -> `/reports` (`compliance:view` in `AppRoutes.jsx` / `navigation.js`)

Non-sidebar routes: `/login`, `/account/password`, `/admin/users` (`users:manage`), `/access-denied`.

---

## 6. Exact Mapping of Client's 18 Requested Staff Dashboard Tiles

| # | Requested Tile | Classification | Existing Route / Page | Existing API & DB Models | Reusable Functionality vs Missing Scope |
|---|---|---|---|---|---|
| 1 | **Food & Nutrition** | **PARTIAL** | `/daily-care-notes/new` (`DailyCareNoteFormPage.jsx`) | `POST /api/daily-care-notes`, `DailyCareNote` (`category`, `structuredDetails`) | **Reuse:** Free-text `category` accepts `"Food & Nutrition"` + `noteText`. **Missing:** Dedicated food/fluid intake charts, meal records, weight monitoring charts, dietary requirement profiles. |
| 2 | **Clinical Care** | **PARTIAL** | `/care-plans`, `/daily-care-notes`, `/risk-assessments` | `CarePlan`, `DailyCareNote`, `RiskAssessment` | **Reuse:** Care plans & clinical daily note entries. **Missing:** Dedicated physical health monitoring, changes in presentation tracker, clinical appointments, professional communications log. |
| 3 | **Health Recordings** | **MISSING** | None | `DailyCareNote.structuredDetails` (unused JSON) | **Missing:** Dedicated vitals/observations module (BP, temp, pulse, weight, NEWS2/charts). |
| 4 | **Personal Care** | **PARTIAL** | `/daily-care-notes/new` (`DailyCareNoteFormPage.jsx`) | `POST /api/daily-care-notes`, `DailyCareNote` (default category `"Personal Care"`) | **Reuse:** Already defaults `category` to `"Personal Care"`. **Missing:** Structured hygiene checklists, daily living activities, independence scoring. |
| 5 | **Activities & Social Engagement** | **PARTIAL** | `/daily-care-notes/new` | `DailyCareNote` | **Reuse:** Can log an activity note via `category`. **Missing:** Activity calendar, engagement tracking, group/social event log. |
| 6 | **Health Visits & Appointments** | **MISSING** | None | None | **Missing:** Appointments model, calendar, visit outcomes, reminders/notifications. |
| 7 | **Incident Reporting** | **PARTIAL** | `/daily-care-notes/new`, `/action-plans` | `DailyCareNote` (`hasConcern`, `escalationRequired`), `ActionPlan` | **Reuse:** Concern/escalation flags on daily notes + corrective action plans. **Missing:** Dedicated Incident/Accident/Near-Miss/Self-Harm reporting workflow, severity, body maps, RIDDOR/CQC follow-up. |
| 8 | **Daily Handover** | **PARTIAL** | `/daily-care-notes` | `DailyCareNote` (`shiftType`, `handoverHighlight`) | **Reuse:** `handoverHighlight` boolean + `shiftType` (`MORNING/AFTERNOON/EVENING/NIGHT`). **Missing:** Dedicated incoming/outgoing handover view, shift summary sign-off, outstanding tasks board. |
| 9 | **Care Plans** | **EXISTING** | `/care-plans` (`CarePlansListPage.jsx`, `CarePlanDetailPage.jsx`) | `/api/care-plans`, `CarePlan`, `CarePlanVersion`, `CarePlanReview` | **Complete:** List, create, edit, version history, reviews, status transitions (assignment-scoped for `CARE_WORKER`). |
| 10 | **Risk Assessments** | **EXISTING** | `/risk-assessments` (`RiskAssessmentsListPage.jsx`, `RiskAssessmentDetailPage.jsx`) | `/api/risk-assessments`, `RiskAssessment`, `RiskAssessmentTemplate`, `RiskAssessmentVersion`, `RiskControlAction` | **Complete:** Templates, assessments, control actions, versioning. *(Note: `CARE_WORKER` currently lacks `risk_assessments:view` in `seed.js`.)* |
| 11 | **Daily Notes** | **EXISTING** | `/daily-care-notes` (`DailyCareNotesListPage.jsx`, `DailyCareNoteFormPage.jsx`, `DailyCareNoteDetailPage.jsx`) | `/api/daily-care-notes`, `DailyCareNote`, `DailyCareNoteAmendment` | **Complete:** List, search, filter, create, append-only amendments. |
| 12 | **Medication / MAR** | **EXISTING** | `/medication-records` (`MedicationsListPage.jsx`, `MedicationDetailPage.jsx`) | `/api/medications`, `MedicationRecord`, `MedicationAdministration`, `MedicationAdministrationCorrection` | **Complete:** Prescriptions, MAR administration, PRN/refusals, corrections. *(Note: `CARE_WORKER` lacks `medication_records:view` in `seed.js`.)* |
| 13 | **Mental Health & Wellbeing** | **MISSING** | None (only `CarePlan.domain` / `DailyCareNote` text) | None | **Missing:** Dedicated mental health observations, mood/wellbeing scales, presentation monitoring. |
| 14 | **Behaviour Monitoring** | **MISSING** | None | None | **Missing:** ABC charts, triggers, antecedent/behaviour/consequence logs, frequency analytics. |
| 15 | **Safeguarding** | **MISSING** | None (only generic `RiskAssessment` / `ComplianceRecord`) | None | **Missing:** Dedicated safeguarding referral/concern log, local authority tracking, investigation workflow. |
| 16 | **Service User Information** | **EXISTING** *(for Admin/Manager/Nurse)* / **PARTIAL** *(for Care Worker)* | `/service-users` (`ServiceUsersListPage.jsx`, `ServiceUserDetailPage.jsx`) | `/api/service-users`, `ServiceUser`, `ServiceUserAssignment` | **Reuse:** Full directory & profile for Admin/Manager/Nurse. **Gap:** `CARE_WORKER` has no `service_users:view` permission and can only see assigned service user names inside Care Plans/Daily Notes. |
| 17 | **One-to-One Support** | **MISSING** | None | None | **Missing:** Dedicated 1:1 support session logs, hours tracking, goal progress. |
| 18 | **Tasks & Daily Checks** | **PARTIAL** | `/action-plans` (Admin/Manager) | `ActionPlan`, `RiskControlAction` | **Reuse:** Manager-level corrective `ActionPlan` exists. **Missing:** Shift-level daily care tasks/checklists (e.g., hourly checks, room/safety checks) for Care Workers. |

**Summary of 18 Tiles:**
- **EXISTING:** 5 (`Care Plans`, `Risk Assessments`, `Daily Notes`, `Medication / MAR`, `Service User Information` — with role permission caveats for `CARE_WORKER`)
- **PARTIAL:** 7 (`Food & Nutrition`, `Clinical Care`, `Personal Care`, `Activities & Social Engagement`, `Incident Reporting`, `Daily Handover`, `Tasks & Daily Checks`)
- **MISSING:** 6 (`Health Recordings`, `Health Visits & Appointments`, `Mental Health & Wellbeing`, `Behaviour Monitoring`, `Safeguarding`, `One-to-One Support`)

---

## 7. Newly Added & Modified Features (Recent Git History)

Verified from `git log -n 10`:
1. **Commit `818b910` (2026-12-15):** Lowered minimum password length from 12 to 6 characters (`backend/src/validators/common.js`, `frontend/src/utils/password.js`) and surfaced Zod `err.details` validation errors in `UsersPage.jsx` and `ResetPasswordDialog.jsx`.
2. **Commit `30b8c08` (2026-12-15):** Account security & password management (`ChangePasswordPage.jsx`, `ResetPasswordDialog.jsx`, `POST /api/auth/change-password`, `POST /api/users/:id/reset-password`, `accountSecurity.test.js`, `staffService.js` improvements).
3. **Commit `dd3c542` (2026-12-15):** **Staff Forum** (`ForumTopic`, `ForumMessage`, migration `20261215120000_staff_forum`, REST `/api/forum/*`, Socket.io `forumSocket.js`, per-user rate limit `forumRateLimit.js`, `ForumTopicsPage.jsx`, `ForumTopicPage.jsx`, `useForumSocket.js`, `navigator.locks` refresh lock in `apiClient.js`, updated `beaumont-logo.svg` & `BeaumontLogo.jsx`).
4. **Commit `19085ca` (2026-12-14):** Production CORS allowlist (`backend/src/config/cors.js`) + `SameSite=None` refresh cookie (`backend/src/utils/cookies.js`).
5. **Commits `315745b` / earlier:** Safe delete endpoints across Staff, Recruitment, Training, Compliance, Policies, Action Plans + `ConfirmDialog.jsx`.

---

## 8. Git Status & Uncommitted Changes

- **Branch:** `main` (`818b910`, synced with `origin/main`)
- **Working Tree:** Clean (no modified or untracked files at time of audit).

---

## 9. Family Portal Discovery (Phase 6)

- **Existing Family Support:** **None (0%).**
  - Searches across `backend/prisma/schema.prisma`, `backend/src/`, and `frontend/src/` confirm zero family roles, zero family/next-of-kin login, zero consent/capacity tables, and zero family messaging or document-sharing endpoints.
  - Note: `RefreshToken.familyId` in `schema.prisma:131` is strictly a JWT refresh-token rotation security identifier, unrelated to service-user families.
  - `ServiceUser` only stores `emergencyContactName`, `emergencyContactPhone`, and `emergencyContactRelation` as plain text fields.
- **Required for Family Portal:**
  - New `FAMILY` role (or separate Family User / NextOfKinAuth model) + `ServiceUserFamilyLink` with **per-module granular consent flags** (`shareCareUpdates`, `shareAppointments`, `shareCarePlans`, `shareActivities`, `shareDocuments`, `consentVerifiedById`, `legalAuthorityType`, `capacityStatus`).
  - Dedicated simple Family UI (`/family/*` portal) with Dashboard, Care Updates, Appointments, Authorised Care Plans, Activities, Secure Staff Messaging, Approved Documents (requires real file storage like S3/R2), Feedback/Concerns, Notifications, and Contact Preferences.

---

## 10. Bugs, Incomplete Integrations & Risks Discovered

1. **Unrouted Admin Page:** `frontend/src/modules/admin/RolesPage.jsx` and `backend/src/routes/roleRoutes.js` exist, but `/admin/roles` is **not registered** in `frontend/src/routes/AppRoutes.jsx` (no link in `Header.jsx` either).
2. **Branding Mismatch:** Client requested **"Beaumont Connect"**, while `Header.jsx`, `Sidebar.jsx`, `LoginPage.jsx`, `index.html`, and `frontend/.env` currently display **"Beaumont Ridge"** / **"Beaumont Ridge Care Group"**.
3. **No Real File Upload / Document Storage:** `Policies` only supports `externalDocumentUrl` links and `StaffDocument` only stores text metadata. Real document sharing for Staff or Family Portal will require object storage (S3 / Cloudflare R2).
4. **CORS Configuration Precedence:** `backend/src/config/cors.js` merges `CENTRALIZED_ALLOWED_ORIGINS` and `env.CORS_ORIGIN`, so adding new deployment origins requires either updating `cors.js` or setting `CORS_ORIGIN`.
5. **Pre-existing Test Failures:** Previous test logs (`auth.test.js` lines 341 & 462) had 2 pre-existing failing tests in `Phase 2 Authentication, RBAC & Dashboard API` (unrelated to Forum).

---

## 11. Recommended Next Development Steps

1. **Step 1 — Visual Tile Dashboard Prototype (Low Risk, High Impact, No DB Changes):**
   - Build a **role-aware Tile Dashboard** in `DashboardPage.jsx` (and/or dedicated `StaffTileDashboard.jsx`) using Beaumont Connect's existing design system (`Navy + Teal` + colorful circular icon badges).
   - Connect the **5 EXISTING** tiles (`Care Plans`, `Risk Assessments`, `Daily Notes`, `Medication / MAR`, `Service User Information`) and **Staff Forum** directly to existing working routes, and connect quick-entry tiles (`Food & Nutrition`, `Personal Care`, `Daily Handover`, `Incident Reporting`, `Activities & Social`) to `/daily-care-notes/new?category=...` as a working interactive prototype for client sign-off.
   - Clearly label **MISSING** clinical sub-modules (`Health Recordings`, `Appointments`, `Behaviour Monitoring`, `Mental Health`, `Safeguarding`, `One-to-One Support`) as prototype/upcoming sections until client approves the expanded Phase 10+ scope.
2. **Step 2 — Quick Cleanup:**
   - Update branding text to **Beaumont Connect** (keeping the new logo if confirmed by client) and wire `/admin/roles` in `AppRoutes.jsx`.
3. **Step 3 — Scope & Commercial Sign-Off:**
   - Finalize separate milestone/estimate for: (a) the **6+ new clinical sub-modules** and (b) the **dedicated Family Portal + Consent Engine + File Storage**.

