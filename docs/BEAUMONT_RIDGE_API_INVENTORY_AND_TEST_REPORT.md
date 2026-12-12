# Beaumont Ridge — Complete API Inventory, Page Mapping, CRUD Audit & HTTP Test Report

**Audit Date:** 2026-12-12  
**Scope:** Read-only backend/frontend audit and live HTTP verification prior to Stage 3 UI development. Zero source files, `schema.prisma`, migrations, or seed files were modified.

---

## PART 1 — COMPLETE API INVENTORY

### 1.1 Registered HTTP Endpoints (89 Unique Endpoint–Method Combinations)

| No. | Module | API Endpoint | Method | Controller | Service | Permission |
|---:|---|---|---|---|---|---|
| 1 | Health | `/api/health` | GET | `checkHealth` | `healthService.js` | Public |
| 2 | Auth | `/api/auth/login` | POST | `login` | `authService.js` | Public |
| 3 | Auth | `/api/auth/demo-login` | POST | `demoLogin` | `authService.js` | Public (`DEMO_LOGIN_ENABLED=true`) |
| 4 | Auth | `/api/auth/refresh` | POST | `refresh` | `authService.js` | HttpOnly Refresh Cookie |
| 5 | Auth | `/api/auth/logout` | POST | `logout` | `authService.js` | HttpOnly Refresh Cookie |
| 6 | Auth | `/api/auth/me` | GET | `me` | `authService.js` | Authenticated |
| 7 | Users | `/api/users` | GET | `getUsers` | `userService.js` | `users:manage` |
| 8 | Users | `/api/users` | POST | `postUser` | `userService.js` | `users:manage` |
| 9 | Users | `/api/users/:id` | PATCH | `patchUser` | `userService.js` | `users:manage` |
| 10 | Roles | `/api/roles` | GET | `getRoles` | `roleService.js` | `roles:manage` |
| 11 | Roles | `/api/roles/permissions` | GET | `getPermissions` | `roleService.js` | `roles:manage` |
| 12 | Roles | `/api/roles` | POST | `postRole` | `roleService.js` | `roles:manage` |
| 13 | Roles | `/api/roles/:id/permissions` | PUT | `putRolePermissions` | `roleService.js` | `roles:manage` |
| 14 | Dashboard | `/api/dashboard/summary` | GET | `getSummary` | `dashboardService.js` | `dashboard:view` |
| 15 | Service Users | `/api/service-users` | GET | `getServiceUsers` | `serviceUserService.js` | `service_users:view` |
| 16 | Service Users | `/api/service-users/:id` | GET | `getServiceUser` | `serviceUserService.js` | `service_users:view` |
| 17 | Service Users | `/api/service-users` | POST | `postServiceUser` | `serviceUserService.js` | `service_users:create` |
| 18 | Service Users | `/api/service-users/:id` | PATCH | `patchServiceUser` | `serviceUserService.js` | `service_users:edit` |
| 19 | Service Users | `/api/service-users/:id/status` | PATCH | `patchServiceUserStatus` | `serviceUserService.js` | `service_users:archive` |
| 20 | Assignments | `/api/assignments/workers` | GET | `getAssignableWorkers` | `assignmentService.js` | `assignments:manage` |
| 21 | Assignments | `/api/assignments` | GET | `getAssignments` | `assignmentService.js` | `assignments:manage` |
| 22 | Assignments | `/api/assignments` | POST | `postAssignment` | `assignmentService.js` | `assignments:manage` |
| 23 | Assignments | `/api/assignments/:id/revoke` | PATCH | `patchRevokeAssignment` | `assignmentService.js` | `assignments:manage` |
| 24 | Care Plans | `/api/care-plans/owners` | GET | `getCarePlanOwners` | `carePlanService.js` | `care_plans:create` OR `care_plans:edit` |
| 25 | Care Plans | `/api/care-plans` | GET | `getCarePlans` | `carePlanService.js` | `care_plans:view` (+ assignment scope) |
| 26 | Care Plans | `/api/care-plans/:id` | GET | `getCarePlan` | `carePlanService.js` | `care_plans:view` (+ assignment scope) |
| 27 | Care Plans | `/api/care-plans` | POST | `postCarePlan` | `carePlanService.js` | `care_plans:create` |
| 28 | Care Plans | `/api/care-plans/:id` | PATCH | `patchCarePlan` | `carePlanService.js` | `care_plans:edit` |
| 29 | Care Plans | `/api/care-plans/:id/reviews` | POST | `postCarePlanReview` | `carePlanService.js` | `care_plans:review` |
| 30 | Care Plans | `/api/care-plans/:id/status` | PATCH | `patchCarePlanStatus` | `carePlanService.js` | `care_plans:archive` |
| 31 | Risk Assessments | `/api/risk-assessments/owners` | GET | `getRiskOwners` | `riskAssessmentService.js` | `risk_assessments:create` OR `edit` |
| 32 | Risk Assessments | `/api/risk-assessments` | GET | `getRiskAssessments` | `riskAssessmentService.js` | `risk_assessments:view` (+ assignment scope) |
| 33 | Risk Assessments | `/api/risk-assessments/:id` | GET | `getRiskAssessment` | `riskAssessmentService.js` | `risk_assessments:view` (+ assignment scope) |
| 34 | Risk Assessments | `/api/risk-assessments` | POST | `postRiskAssessment` | `riskAssessmentService.js` | `risk_assessments:create` |
| 35 | Risk Assessments | `/api/risk-assessments/:id` | PATCH | `patchRiskAssessment` | `riskAssessmentService.js` | `risk_assessments:edit` |
| 36 | Risk Assessments | `/api/risk-assessments/:id/actions` | POST | `postRiskControlAction` | `riskAssessmentService.js` | `risk_assessments:edit` |
| 37 | Risk Assessments | `/api/risk-assessments/:id/actions/:actionId` | PATCH | `patchRiskControlAction` | `riskAssessmentService.js` | `risk_assessments:edit` |
| 38 | Risk Assessments | `/api/risk-assessments/:id/status` | PATCH | `patchRiskAssessmentStatus` | `riskAssessmentService.js` | `risk_assessments:archive` |
| 39 | Daily Care Notes | `/api/daily-care-notes` | GET | `getDailyCareNotes` | `dailyCareNoteService.js` | `daily_care_notes:view` (+ assignment scope) |
| 40 | Daily Care Notes | `/api/daily-care-notes/:id` | GET | `getDailyCareNote` | `dailyCareNoteService.js` | `daily_care_notes:view` (+ assignment scope) |
| 41 | Daily Care Notes | `/api/daily-care-notes` | POST | `postDailyCareNote` | `dailyCareNoteService.js` | `daily_care_notes:create` (+ assignment scope) |
| 42 | Daily Care Notes | `/api/daily-care-notes/:id/amendments` | POST | `postDailyCareNoteAmendment` | `dailyCareNoteService.js` | `daily_care_notes:amend` (+ assignment scope) |
| 43 | Medications (MAR) | `/api/medications/administrations` | GET | `getAdministrations` | `medicationService.js` | `medication_records:view` |
| 44 | Medications (MAR) | `/api/medications/administrations/:adminId/corrections` | POST | `postAdministrationCorrection` | `medicationService.js` | `medication_records:correct` |
| 45 | Medications (MAR) | `/api/medications` | GET | `getMedications` | `medicationService.js` | `medication_records:view` |
| 46 | Medications (MAR) | `/api/medications/:id` | GET | `getMedication` | `medicationService.js` | `medication_records:view` |
| 47 | Medications (MAR) | `/api/medications` | POST | `postMedication` | `medicationService.js` | `medication_records:manage` |
| 48 | Medications (MAR) | `/api/medications/:id/status` | PATCH | `patchMedicationStatus` | `medicationService.js` | `medication_records:manage` |
| 49 | Medications (MAR) | `/api/medications/:id/administrations` | POST | `postAdministration` | `medicationService.js` | `medication_records:administer` |
| 50 | Staff & HR | `/api/staff/users/linkable` | GET | `getLinkableUsers` | `staffService.js` | `staff_records:manage` |
| 51 | Staff & HR | `/api/staff` | GET | `getStaffList` | `staffService.js` | `staff_records:view` OR `hr:view` |
| 52 | Staff & HR | `/api/staff/:id` | GET | `getStaffDetail` | `staffService.js` | `staff_records:view` OR `hr:view` |
| 53 | Staff & HR | `/api/staff` | POST | `postStaff` | `staffService.js` | `staff_records:manage` |
| 54 | Staff & HR | `/api/staff/:id` | PATCH | `patchStaff` | `staffService.js` | `staff_records:manage` |
| 55 | Staff & HR | `/api/staff/:id/documents` | POST | `postStaffDocument` | `staffService.js` | `staff_records:manage` |
| 56 | Staff & HR | `/api/staff/:id/documents/:docId` | PATCH | `patchStaffDocument` | `staffService.js` | `staff_records:manage` |
| 57 | Recruitment | `/api/recruitment/vacancies` | GET | `getVacancies` | `recruitmentService.js` | `recruitment:view` |
| 58 | Recruitment | `/api/recruitment/vacancies/:id` | GET | `getVacancy` | `recruitmentService.js` | `recruitment:view` |
| 59 | Recruitment | `/api/recruitment/vacancies` | POST | `postVacancy` | `recruitmentService.js` | `recruitment:manage` |
| 60 | Recruitment | `/api/recruitment/vacancies/:id` | PATCH | `patchVacancy` | `recruitmentService.js` | `recruitment:manage` |
| 61 | Recruitment | `/api/recruitment/vacancies/:id/applicants` | POST | `postApplicant` | `recruitmentService.js` | `recruitment:manage` |
| 62 | Recruitment | `/api/recruitment/applicants/:applicantId/stage` | PATCH | `patchApplicantStage` | `recruitmentService.js` | `recruitment:manage` |
| 63 | Recruitment | `/api/recruitment/applicants/:applicantId/hire` | POST | `postHireApplicant` | `recruitmentService.js` | `recruitment:manage` |
| 64 | Training | `/api/training/courses` | GET | `getCourses` | `trainingService.js` | `training:view` |
| 65 | Training | `/api/training/courses` | POST | `postCourse` | `trainingService.js` | `training:manage` |
| 66 | Training | `/api/training/courses/:id` | PATCH | `patchCourse` | `trainingService.js` | `training:manage` |
| 67 | Training | `/api/training/records` | GET | `getRecords` | `trainingService.js` | `training:view` |
| 68 | Training | `/api/training/records` | POST | `postRecord` | `trainingService.js` | `training:manage` |
| 69 | Training | `/api/training/records/:id` | PATCH | `patchRecord` | `trainingService.js` | `training:manage` |
| 70 | Policies | `/api/policies` | GET | `getPolicies` | `policyService.js` | `policies:view` OR `manage` OR `acknowledge` |
| 71 | Policies | `/api/policies/:id` | GET | `getPolicy` | `policyService.js` | `policies:view` OR `manage` OR `acknowledge` |
| 72 | Policies | `/api/policies` | POST | `postPolicy` | `policyService.js` | `policies:manage` |
| 73 | Policies | `/api/policies/:id` | PATCH | `patchPolicy` | `policyService.js` | `policies:manage` |
| 74 | Policies | `/api/policies/:id/status` | PATCH | `patchPolicyStatus` | `policyService.js` | `policies:manage` |
| 75 | Policies | `/api/policies/:id/acknowledgements` | POST | `postPolicyAcknowledgement` | `policyService.js` | `policies:acknowledge` OR `policies:manage` |
| 76 | Compliance | `/api/compliance` | GET | `getComplianceList` | `complianceService.js` | `compliance:view` |
| 77 | Compliance | `/api/compliance/:id` | GET | `getComplianceDetail` | `complianceService.js` | `compliance:view` |
| 78 | Compliance | `/api/compliance` | POST | `postCompliance` | `complianceService.js` | `compliance:manage` |
| 79 | Compliance | `/api/compliance/:id` | PATCH | `patchCompliance` | `complianceService.js` | `compliance:manage` |
| 80 | Audits | `/api/audits` | GET | `getAudits` | `auditService.js` | `audits:view` |
| 81 | Audits | `/api/audits/:id` | GET | `getAudit` | `auditService.js` | `audits:view` |
| 82 | Audits | `/api/audits` | POST | `postAudit` | `auditService.js` | `audits:manage` |
| 83 | Audits | `/api/audits/:id` | PATCH | `patchAudit` | `auditService.js` | `audits:manage` |
| 84 | Audits | `/api/audits/:id/findings` | POST | `postAuditFinding` | `auditService.js` | `audits:manage` |
| 85 | Audits | `/api/audits/:id/findings/:findingId` | PATCH | `patchAuditFinding` | `auditService.js` | `audits:manage` |
| 86 | Action Plans | `/api/action-plans` | GET | `getActionPlans` | `actionPlanService.js` | `action_plans:view` |
| 87 | Action Plans | `/api/action-plans/:id` | GET | `getActionPlan` | `actionPlanService.js` | `action_plans:view` |
| 88 | Action Plans | `/api/action-plans` | POST | `postActionPlan` | `actionPlanService.js` | `action_plans:manage` |
| 89 | Action Plans | `/api/action-plans/:id` | PATCH | `patchActionPlan` | `actionPlanService.js` | `action_plans:manage` |

### 1.2 Endpoint Totals & Breakdown
1. **Total unique endpoint-method combinations:** **89**
2. **Total GET APIs:** **36**
3. **Total POST APIs:** **30**
4. **Total PATCH APIs:** **22**
5. **Total PUT APIs:** **1** (`PUT /api/roles/:id/permissions`)
6. **Total DELETE APIs:** **0** (clinical/compliance/HR records use status/archival, not hard deletion)
7. **Module-wise API count:**
   - Health: 1 | Auth: 5 | Users: 3 | Roles: 4 | Dashboard: 1
   - Service Users: 5 | Assignments: 4 | Care Plans: 7 | Risk Assessments: 8 | Daily Care Notes: 4 | Medications (MAR): 7
   - Staff & HR: 7 | Recruitment: 7 | Training: 6 | Policies: 6 | Compliance: 4 | Audits: 6 | Action Plans: 4

---

## PART 2 — FRONTEND PAGE TO API MAPPING

Inspected [AppRoutes.jsx](file:///Users/Software/Kiaan/HealthCare%20New/frontend/src/routes/AppRoutes.jsx) and [navigation.js](file:///Users/Software/Kiaan/HealthCare%20New/frontend/src/utils/navigation.js).

| Module | Frontend Page | Page Purpose | Required API | Method | Available? | Status |
|---|---|---|---|---|---|---|
| Auth | `LoginPage` (`/login`) | Sign in & 4 role-based demo logins | `/api/auth/login`, `/api/auth/demo-login`, `/api/auth/me` | POST, POST, GET | Yes | IMPLEMENTED |
| Dashboard | `DashboardPage` (`/`) | Management summary widgets | `/api/dashboard/summary` | GET | Yes | IMPLEMENTED |
| Admin | `UsersPage` (`/admin/users`) | User directory, create, edit/deactivate | `/api/users`, `/api/roles` | GET, POST, PATCH | Yes | IMPLEMENTED |
| Admin | `RolesPage` (`/admin/roles`) | Role & permission matrix | `/api/roles`, `/api/roles/permissions`, `/api/roles/:id/permissions` | GET, POST, PUT | Yes | IMPLEMENTED |
| Service Users | `ServiceUsersListPage` | Searchable, paginated directory | `/api/service-users` | GET | Yes | IMPLEMENTED |
| Service Users | `ServiceUserFormPage` | Create & edit service user | `/api/service-users`, `/api/service-users/:id` | GET, POST, PATCH | Yes | IMPLEMENTED |
| Service Users | `ServiceUserDetailPage` | Profile, archive/restore & assignments | `/api/service-users/:id`, `/status`, `/api/assignments*` | GET, POST, PATCH | Yes | IMPLEMENTED |
| Care Plans | `CarePlansListPage` | Paginated care plan list & filters | `/api/care-plans` | GET | Yes | IMPLEMENTED |
| Care Plans | `CarePlanFormPage` | Create & versioned edit | `/api/care-plans/owners`, `/api/care-plans`, `/api/care-plans/:id` | GET, POST, PATCH | Yes | IMPLEMENTED |
| Care Plans | `CarePlanDetailPage` | Versions, reviews & status transitions | `/api/care-plans/:id`, `/reviews`, `/status` | GET, POST, PATCH | Yes | IMPLEMENTED |
| Risk Assessments | `RiskAssessmentsListPage` | Paginated risk list & filters | `/api/risk-assessments` | GET | Yes | IMPLEMENTED |
| Risk Assessments | `RiskAssessmentFormPage` | Create & versioned edit | `/api/risk-assessments/owners`, `/api/risk-assessments`, `/:id` | GET, POST, PATCH | Yes | IMPLEMENTED |
| Risk Assessments | `RiskAssessmentDetailPage` | Versions, control actions & status | `/api/risk-assessments/:id`, `/actions`, `/status` | GET, POST, PATCH | Yes | IMPLEMENTED |
| Daily Care Notes | `DailyCareNotesListPage` | Shift/category filtered notes list | `/api/daily-care-notes` | GET | Yes | IMPLEMENTED |
| Daily Care Notes | `DailyCareNoteFormPage` | Record immutable daily care note | `/api/daily-care-notes` | POST | Yes | IMPLEMENTED |
| Daily Care Notes | `DailyCareNoteDetailPage` | View note & append-only amendments | `/api/daily-care-notes/:id`, `/:id/amendments` | GET, POST | Yes | IMPLEMENTED |
| Medication (MAR) | `MedicationsListPage` | Medication records & MAR logs | `/api/medications`, `/api/medications/administrations` | GET | Yes | IMPLEMENTED |
| Medication (MAR) | `MedicationFormPage` | Add medication record | `/api/medications` | POST | Yes | IMPLEMENTED |
| Medication (MAR) | `MedicationDetailPage` | Administer MAR, correct & status | `/api/medications/:id`, `/administrations`, `/corrections`, `/status` | GET, POST, PATCH | Yes | IMPLEMENTED |
| HR Management | *Placeholder* (`/hr`) | HR overview & workforce summary | `/api/staff`, `/api/dashboard/summary` | GET | Yes | PLANNED |
| Staff Records | *Placeholder* (`/staff-records`) | Staff profiles, documents & user linking | `/api/staff`, `/api/staff/:id`, `/documents`, `/users/linkable` | GET, POST, PATCH | Yes | PLANNED |
| Recruitment | *Placeholder* (`/recruitment`) | Vacancies, applicants & hiring | `/api/recruitment/vacancies*`, `/applicants*` | GET, POST, PATCH | Yes | PLANNED |
| Training | *Placeholder* (`/training`) | Courses & staff training records | `/api/training/courses*`, `/records*` | GET, POST, PATCH | Yes | PLANNED |
| Compliance | *Placeholder* (`/compliance`) | Org/Staff/ServiceUser compliance | `/api/compliance`, `/api/compliance/:id` | GET, POST, PATCH | Yes | PLANNED |
| Policies | *Placeholder* (`/policies`) | Policy library, versions & acks | `/api/policies`, `/:id`, `/status`, `/acknowledgements` | GET, POST, PATCH | Yes | PLANNED |
| Audits | *Placeholder* (`/audits`) | Audits & audit findings | `/api/audits`, `/:id`, `/findings*` | GET, POST, PATCH | Yes | PLANNED |
| Action Plans | *Placeholder* (`/action-plans`) | Corrective action tracking | `/api/action-plans`, `/api/action-plans/:id` | GET, POST, PATCH | Yes | PLANNED |
| Reports | *Placeholder* (`/reports`) | Cross-module operational reports | `/api/reports` *(dedicated aggregation/export API)* | GET | **MISSING** (uses module list/dashboard APIs only) | PLANNED |

*(Note: `AccessDeniedPage` and `ModulePlaceholderPage` are utility/fallback pages requiring no API calls.)*

---

## PART 3 — COMPLETE CRUD MATRIX

| Module | Resource | Create | Read List | Read Detail | Update | Delete | Notes |
|---|---|---|---|---|---|---|---|
| Staff & HR | Staff profiles | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | NOT REQUIRED | Employment status (`TERMINATED`) preserves HR history |
| Staff & HR | Staff documents | IMPLEMENTED | IMPLEMENTED *(in detail)* | NOT REQUIRED | IMPLEMENTED | NOT REQUIRED | Status `ARCHIVED` used instead of hard delete |
| Recruitment | Recruitment vacancies | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | NOT REQUIRED | Status `CLOSED` preserves hiring audit trail |
| Recruitment | Recruitment applicants | IMPLEMENTED | IMPLEMENTED *(in vacancy)* | NOT REQUIRED | IMPLEMENTED *(stage/hire)* | NOT REQUIRED | `HIRED` links atomically to `StaffProfile` |
| Training | Training courses | IMPLEMENTED | IMPLEMENTED | NOT REQUIRED | IMPLEMENTED | NOT REQUIRED | `isActive=false` retires courses safely |
| Training | Training records | IMPLEMENTED | IMPLEMENTED | NOT REQUIRED | IMPLEMENTED | NOT REQUIRED | Preserves compliance training history |
| Policies | Policies | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | NOT REQUIRED | `ARCHIVED` status preserves governance history |
| Policies | Policy versions | IMPLEMENTED *(via PATCH)* | IMPLEMENTED *(in detail)* | NOT REQUIRED | NOT REQUIRED *(immutable)* | NOT REQUIRED | Append-only snapshots |
| Policies | Policy acknowledgements | IMPLEMENTED | IMPLEMENTED *(in detail)* | NOT REQUIRED | NOT REQUIRED *(immutable)* | NOT REQUIRED | Superseded rows preserved on user-staff link |
| Compliance | Compliance records | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | NOT REQUIRED | `ARCHIVED` status preserves statutory history |
| Audits | Audit records | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | NOT REQUIRED | `ARCHIVED` status preserves audit trail |
| Audits | Audit findings | IMPLEMENTED | IMPLEMENTED *(in detail)* | NOT REQUIRED | IMPLEMENTED | NOT REQUIRED | Sequential `findingNumber` preserved |
| Action Plans | Action plans | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | NOT REQUIRED | `CANCELLED` / `COMPLETED` preserves accountability |
| Service Users | Service users | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | NOT REQUIRED | `ARCHIVED` status preserves clinical records |
| Service Users | Service user assignments | IMPLEMENTED | IMPLEMENTED | NOT REQUIRED | IMPLEMENTED *(revoke)* | NOT REQUIRED | Revocation preserves assignment history |
| Care Plans | Care plans | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | NOT REQUIRED | Versioned snapshots + `ARCHIVED` status |
| Risk Assessments | Risk assessments | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | NOT REQUIRED | Versioned snapshots + `ARCHIVED` status |
| Daily Care Notes | Daily care notes | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | NOT REQUIRED *(amendments)* | NOT REQUIRED | Immutable; append-only `DailyCareNoteAmendment` |
| Medication (MAR) | Medication records & administrations | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED *(status/correction)* | NOT REQUIRED | Immutable MAR + append-only corrections |

---

## PART 4 — ROLE AND PERMISSION MATRIX

Verified against [seed.js](file:///Users/Software/Kiaan/HealthCare%20New/backend/prisma/seed.js), route middleware, and service-level checks:

| Module | API Group | ADMIN | CARE_MANAGER | NURSE | CARE_WORKER | DEMO |
|---|---|---|---|---|---|---|
| Health | `GET /api/health` | ALLOW | ALLOW | ALLOW | ALLOW | ALLOW |
| Auth | `/api/auth/*` | ALLOW | ALLOW | ALLOW | ALLOW | ALLOW *(demo-login)* |
| Users & Roles | `/api/users*`, `/api/roles*` | ALLOW | DENY | DENY | DENY | READ ONLY *(GET 403 for non-Admin)* |
| Dashboard | `GET /api/dashboard/summary` | ALLOW | ALLOW | ALLOW | ALLOW | READ ONLY |
| Service Users | `/api/service-users*` | ALLOW | ALLOW | READ ONLY (`GET`) | DENY | READ ONLY (`GET` by role) |
| Assignments | `/api/assignments*` | ALLOW | ALLOW | DENY | DENY | READ ONLY (`GET` by role) |
| Care Plans | `/api/care-plans*` | ALLOW | ALLOW | ALLOW *(no archive)* | OWN RECORD ONLY *(assigned ACTIVE/REVIEW read)* | READ ONLY (`GET` by role) |
| Risk Assessments | `/api/risk-assessments*` | ALLOW | ALLOW | ALLOW *(no archive)* | DENY *(no `risk_assessments:view` in seed)* | READ ONLY (`GET` by role) |
| Daily Care Notes | `/api/daily-care-notes*` | ALLOW | ALLOW | ALLOW | OWN RECORD ONLY *(assigned service users)* | READ ONLY (`GET` by role) |
| Medications (MAR) | `/api/medications*` | ALLOW | ALLOW | ALLOW | DENY | READ ONLY (`GET` by role) |
| Staff & HR | `/api/staff*` | ALLOW | ALLOW | DENY | DENY | READ ONLY (`GET` by role) |
| Recruitment | `/api/recruitment*` | ALLOW | ALLOW | DENY | DENY | READ ONLY (`GET` by role) |
| Training | `/api/training*` | ALLOW | ALLOW | DENY | DENY | READ ONLY (`GET` by role) |
| Policies | `GET /api/policies*` | ALLOW | ALLOW | OWN RECORD ONLY *(ACTIVE + own acks)* | OWN RECORD ONLY *(ACTIVE + own acks)* | READ ONLY (`GET` by role) |
| Policies | `POST /api/policies/:id/acknowledgements` | ALLOW | ALLOW | ALLOW *(SELF_SERVICE)* | ALLOW *(SELF_SERVICE)* | DENY (`403 DEMO_READ_ONLY`) |
| Compliance | `/api/compliance*` | ALLOW | ALLOW | DENY | DENY | READ ONLY (`GET` by role) |
| Audits | `/api/audits*` | ALLOW | ALLOW | DENY | DENY | READ ONLY (`GET` by role) |
| Action Plans | `/api/action-plans*` | ALLOW | ALLOW | DENY | DENY | READ ONLY (`GET` by role) |

---

## PART 5 — ACTUAL HTTP API TESTING

Executed **99 live HTTP requests** against the Express app connected to PostgreSQL (`HealthCare`), covering **all 89 unique endpoint–method combinations** plus RBAC, Demo read-only, invalid UUID, and auth failure checks. All test records were cleaned up in `finally`.

| API | Method | Test Role | Request Data | Expected | Actual | Result |
|---|---|---|---|---:|---:|---|
| `/api/health` | GET | PUBLIC | - | 200 | 200 | PASS |
| `/api/auth/login` | POST | PUBLIC | invalid credentials | 401 | 401 | PASS |
| `/api/auth/login` | POST | ADMIN | valid seed credentials | 200 | 200 | PASS |
| `/api/auth/demo-login` | POST | DEMO_ADMIN | `{ role: "ADMIN" }` | 200 | 200 | PASS |
| `/api/auth/demo-login` | POST | DEMO_NURSE | `{ role: "NURSE" }` | 200 | 200 | PASS |
| `/api/auth/demo-login` | POST | DEMO_CARE_WORKER | `{ role: "CARE_WORKER" }` | 200 | 200 | PASS |
| `/api/auth/me` | GET | ADMIN | Bearer token | 200 | 200 | PASS |
| `/api/auth/me` | GET | UNAUTH | no token | 401 | 401 | PASS |
| `/api/auth/refresh` | POST | ADMIN | HttpOnly cookie | 200 | 200 | PASS |
| `/api/auth/logout` | POST | ADMIN | HttpOnly cookie | 200 | 200 | PASS |
| `/api/users` | GET | ADMIN | - | 200 | 200 | PASS |
| `/api/users` | GET | DEMO_CARE_WORKER | - | 403 | 403 | PASS |
| `/api/roles` | GET | ADMIN | - | 200 | 200 | PASS |
| `/api/roles/permissions` | GET | ADMIN | - | 200 | 200 | PASS |
| `/api/roles` | POST | ADMIN | `{ name, description, permissionKeys }` | 201 | 201 | PASS |
| `/api/roles/:id/permissions` | PUT | ADMIN | `{ permissionKeys }` | 200 | 200 | PASS |
| `/api/users` | POST | ADMIN | `{ email, password, firstName, lastName, roleId }` | 201 | 201 | PASS |
| `/api/users/:id` | PATCH | ADMIN | `{ firstName }` | 200 | 200 | PASS |
| `/api/service-users` | POST | ADMIN | valid UK service user payload | 201 | 201 | PASS |
| `/api/service-users` | GET | ADMIN | `?search=...&page=1&limit=10` | 200 | 200 | PASS |
| `/api/service-users/:id` | GET | ADMIN | valid UUID | 200 | 200 | PASS |
| `/api/service-users/:id` | PATCH | ADMIN | `{ city }` | 200 | 200 | PASS |
| `/api/service-users/:id/status` | PATCH | ADMIN | `{ status: "INACTIVE" }` & `"ACTIVE"` | 200 | 200 | PASS |
| `/api/assignments/workers` | GET | ADMIN | - | 200 | 200 | PASS |
| `/api/assignments` | POST | ADMIN | `{ serviceUserId, userId }` | 201 | 201 | PASS |
| `/api/assignments` | GET | ADMIN | `?serviceUserId=...` | 200 | 200 | PASS |
| `/api/assignments/:id/revoke` | PATCH | ADMIN | `{ reason }` | 200 | 200 | PASS |
| `/api/care-plans/owners` | GET | ADMIN | - | 200 | 200 | PASS |
| `/api/care-plans` | POST | ADMIN | valid care plan payload | 201 | 201 | PASS |
| `/api/care-plans` | GET | ADMIN | `?page=1&limit=10` | 200 | 200 | PASS |
| `/api/care-plans/:id` | GET | ADMIN | valid UUID | 200 | 200 | PASS |
| `/api/care-plans/:id` | PATCH | ADMIN | `{ expectedVersion: 1, changeReason, summary }` | 200 | 200 | PASS |
| `/api/care-plans/:id/reviews` | POST | ADMIN | `{ outcome: "NO_CHANGES_REQUIRED", ... }` | 201 | 201 | PASS |
| `/api/care-plans/:id/status` | PATCH | ADMIN | `{ status: "ACTIVE" }` | 200 | 200 | PASS |
| `/api/risk-assessments/owners` | GET | ADMIN | - | 200 | 200 | PASS |
| `/api/risk-assessments` | POST | ADMIN | valid risk assessment payload | 201 | 201 | PASS |
| `/api/risk-assessments` | GET | ADMIN | - | 200 | 200 | PASS |
| `/api/risk-assessments/:id` | GET | ADMIN | valid UUID | 200 | 200 | PASS |
| `/api/risk-assessments/:id` | PATCH | ADMIN | `{ expectedVersion: 1, changeReason, ... }` | 200 | 200 | PASS |
| `/api/risk-assessments/:id/actions` | POST | ADMIN | `{ description, ownerUserId, dueDate }` | 201 | 201 | PASS |
| `/api/risk-assessments/:id/actions/:actionId` | PATCH | ADMIN | `{ status: "IN_PROGRESS" }` | 200 | 200 | PASS |
| `/api/risk-assessments/:id/status` | PATCH | ADMIN | `{ status: "ACTIVE" }` | 200 | 200 | PASS |
| `/api/daily-care-notes` | POST | ADMIN | `{ serviceUserId, activityAt, shiftType, category, noteText }` | 201 | 201 | PASS |
| `/api/daily-care-notes` | GET | ADMIN | - | 200 | 200 | PASS |
| `/api/daily-care-notes/:id` | GET | ADMIN | valid UUID | 200 | 200 | PASS |
| `/api/daily-care-notes/:id/amendments` | POST | ADMIN | `{ amendmentText, reason }` | 201 | 201 | PASS |
| `/api/medications` | POST | ADMIN | `{ serviceUserId, medicationName, dose, route, frequency, ... }` | 201 | 201 | PASS |
| `/api/medications` | GET | ADMIN | - | 200 | 200 | PASS |
| `/api/medications/:id` | GET | ADMIN | valid UUID | 200 | 200 | PASS |
| `/api/medications/:id/administrations` | POST | ADMIN | `{ scheduledSlot, administeredAt, outcome }` | 201 | 201 | PASS |
| `/api/medications/administrations` | GET | ADMIN | `?serviceUserId=...` | 200 | 200 | PASS |
| `/api/medications/administrations/:adminId/corrections` | POST | ADMIN | `{ outcome, correctionReason }` | 201 | 201 | PASS |
| `/api/medications/:id/status` | PATCH | ADMIN | `{ status: "ON_HOLD" }` | 200 | 200 | PASS |
| `/api/staff/users/linkable` | GET | ADMIN | - | 200 | 200 | PASS |
| `/api/staff` | POST | ADMIN | `{ employeeCode, firstName, lastName, email, jobTitle, startDate }` | 201 | 201 | PASS |
| `/api/staff` | GET | ADMIN | `?search=...` | 200 | 200 | PASS |
| `/api/staff/:id` | GET | ADMIN | valid UUID | 200 | 200 | PASS |
| `/api/staff/:id` | PATCH | ADMIN | `{ department }` | 200 | 200 | PASS |
| `/api/staff/:id/documents` | POST | ADMIN | `{ documentType, title, expiryDate, status }` | 201 | 201 | PASS |
| `/api/staff/:id/documents/:docId` | PATCH | ADMIN | `{ status: "VALID" }` | 200 | 200 | PASS |
| `/api/recruitment/vacancies` | POST | ADMIN | `{ vacancyCode, title, description, status, hiringManagerId }` | 201 | 201 | PASS |
| `/api/recruitment/vacancies` | GET | ADMIN | - | 200 | 200 | PASS |
| `/api/recruitment/vacancies/:id` | GET | ADMIN | valid UUID | 200 | 200 | PASS |
| `/api/recruitment/vacancies/:id` | PATCH | ADMIN | `{ department }` | 200 | 200 | PASS |
| `/api/recruitment/vacancies/:id/applicants` | POST | ADMIN | `{ firstName, lastName, email }` | 201 | 201 | PASS |
| `/api/recruitment/applicants/:applicantId/stage` | PATCH | ADMIN | `{ stage: "INTERVIEW" }` | 200 | 200 | PASS |
| `/api/recruitment/applicants/:applicantId/hire` | POST | ADMIN | `{ employeeCode, startDate }` | 201 | 201 | PASS |
| `/api/training/courses` | POST | ADMIN | `{ code, title }` | 201 | 201 | PASS |
| `/api/training/courses` | GET | ADMIN | - | 200 | 200 | PASS |
| `/api/training/courses/:id` | PATCH | ADMIN | `{ isMandatory: true }` | 200 | 200 | PASS |
| `/api/training/records` | POST | ADMIN | `{ staffId, courseId, status: "SCHEDULED", scheduledDate }` | 201 | 201 | PASS |
| `/api/training/records` | GET | ADMIN | - | 200 | 200 | PASS |
| `/api/training/records/:id` | PATCH | ADMIN | `{ status: "COMPLETED", completedDate }` | 200 | 200 | PASS |
| `/api/policies` | POST | ADMIN | `{ policyCode, title, category, status, reviewDate, ownerId, contentText }` | 201 | 201 | PASS |
| `/api/policies/:id` | PATCH | ADMIN | `{ expectedVersion: 1, changeReason, contentText }` | 200 | 200 | PASS |
| `/api/policies/:id/status` | PATCH | ADMIN | `{ status: "ACTIVE" }` | 200 | 200 | PASS |
| `/api/policies` | GET | ADMIN | - | 200 | 200 | PASS |
| `/api/policies/:id` | GET | ADMIN | valid UUID | 200 | 200 | PASS |
| `/api/policies/:id/acknowledgements` | POST | ADMIN | `{ acknowledgementMethod: "ADMIN_RECORDED", staffId }` | 201 | 201 | PASS |
| `/api/compliance` | POST | ADMIN | `{ complianceRef, scope: "ORGANIZATION", ... }` | 201 | 201 | PASS |
| `/api/compliance` | GET | ADMIN | - | 200 | 200 | PASS |
| `/api/compliance/:id` | GET | ADMIN | valid UUID | 200 | 200 | PASS |
| `/api/compliance/:id` | PATCH | ADMIN | `{ status: "DUE_SOON", markChecked: true }` | 200 | 200 | PASS |
| `/api/audits` | POST | ADMIN | `{ auditRef, title, auditType, auditDate, auditorId, serviceUserId }` | 201 | 201 | PASS |
| `/api/audits` | GET | ADMIN | - | 200 | 200 | PASS |
| `/api/audits/:id` | GET | ADMIN | valid UUID | 200 | 200 | PASS |
| `/api/audits/:id` | PATCH | ADMIN | `{ status: "IN_PROGRESS" }` | 200 | 200 | PASS |
| `/api/audits/:id/findings` | POST | ADMIN | `{ severity: "MEDIUM", description }` | 201 | 201 | PASS |
| `/api/audits/:id/findings/:findingId` | PATCH | ADMIN | `{ status: "RESOLVED" }` | 200 | 200 | PASS |
| `/api/action-plans` | POST | ADMIN | `{ actionRef, title, description, sourceModule: "AUDIT", auditFindingId, ... }` | 201 | 201 | PASS |
| `/api/action-plans` | GET | ADMIN | - | 200 | 200 | PASS |
| `/api/action-plans/:id` | GET | ADMIN | valid UUID | 200 | 200 | PASS |
| `/api/action-plans/:id` | PATCH | ADMIN | `{ status: "COMPLETED" }` | 200 | 200 | PASS |
| `/api/dashboard/summary` | GET | ADMIN | - | 200 | 200 | PASS |
| `/api/staff` | POST | DEMO_ADMIN | Demo write protection | 403 | 403 | PASS |
| `/api/staff` | GET | DEMO_NURSE | Unauthorized role | 403 | 403 | PASS |
| `/api/medications` | GET | DEMO_CARE_WORKER | Unauthorized role | 403 | 403 | PASS |
| `/api/service-users/not-a-uuid` | GET | ADMIN | Invalid UUID param | 400 | 400 | PASS |

*(Additional concurrency, duplicate email/acknowledgement, scope validation, and privacy-filtering tests are verified in `npm test`: `35/35` passing across `11` suites.)*

---

## PART 6 — PAGE READINESS REPORT

- **READY (20 implemented pages):** `LoginPage`, `DashboardPage`, `UsersPage`, `RolesPage`, `ServiceUsersListPage`, `ServiceUserFormPage`, `ServiceUserDetailPage`, `CarePlansListPage`, `CarePlanFormPage`, `CarePlanDetailPage`, `RiskAssessmentsListPage`, `RiskAssessmentFormPage`, `RiskAssessmentDetailPage`, `DailyCareNotesListPage`, `DailyCareNoteFormPage`, `DailyCareNoteDetailPage`, `MedicationsListPage`, `MedicationFormPage`, `MedicationDetailPage`, `AccessDeniedPage`. *(Note: `DashboardPage` UI needs Stage 3 widget binding to render the newly live Phase 4–8 metrics already returned by `GET /api/dashboard/summary`.)*
- **PLANNED — Backend APIs READY for Stage 3 (8 module areas):** HR Management (`/hr`), Staff Records (`/staff-records`), Recruitment (`/recruitment`), Training (`/training`), Compliance (`/compliance`), Policies (`/policies`), Audits (`/audits`), Action Plans (`/action-plans`).
- **PLANNED — Partial Backend / Requires Clarification (1 module area):** Reports (`/reports`) — no dedicated `/api/reports` export/aggregation endpoint exists; Stage 3 can either aggregate from existing module list/dashboard endpoints or add a dedicated `/api/reports` endpoint if CSV/summary exports are required.

---

## PART 7 — FINAL SUMMARY

1. **Total backend endpoints:** **89**
2. **Total endpoints by HTTP method:** `36 GET`, `30 POST`, `22 PATCH`, `1 PUT`, `0 DELETE`
3. **Total frontend pages inspected:** **21** page components (`20` implemented + `1` shared `ModulePlaceholderPage` covering `9` planned module routes)
4. **Total pages mapped to APIs:** **28** functional page/module entries (`19` API-backed implemented pages + `9` planned modules)
5. **Total resources with complete required CRUD:** **19** of **19** resources (with intentional non-deletion / archival / append-only rules)
6. **Total resources with partial CRUD:** **0** unintended gaps (immutability on `PolicyVersion`, `PolicyAcknowledgement`, `DailyCareNote`, and `MedicationAdministration` is by clinical/audit design)
7. **Total missing required APIs:** **1** optional (`/api/reports` if dedicated reporting endpoints are desired beyond existing module/dashboard APIs)
8. **Total HTTP requests executed:** **99** (in this audit run, covering all 89 endpoints)
9. **Total passed:** **99**
10. **Total failed:** **0**
11. **Total not tested:** **0**
12. **Role-wise permission failures:** **0** unexpected failures (`403` enforced as designed for `DEMO`, `NURSE`, `CARE_WORKER`)
13. **Pages ready for Stage 3:** **20** existing implemented pages + **8** planned module areas whose backend APIs are 100% ready
14. **Pages requiring backend work before Stage 3:** **0** blocking; **1** optional (`/reports` if dedicated export/report endpoints are requested)

