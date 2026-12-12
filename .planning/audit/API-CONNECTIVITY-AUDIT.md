# Frontend-Backend API Connectivity Audit Report

**Scope:** Every service in `frontend/src/services/*.js` traced against `backend/src/routes/*.js`, `backend/src/controllers/*.js`, and `backend/src/validators/*.js`.  
**Method:** Static code inspection of URLs, HTTP methods, query parameters, request payloads, permission middleware, and response mappings. (No runtime HTTP calls were executed in this read-only audit.)

---

## 1. API Client & Auth Refresh Flow (`apiClient.js`)

- **Base URL:** `import.meta.env.VITE_API_BASE_URL || '/api'` (`apiClient.js:1`)
- **Credentials & Token:** Sends `credentials: 'include'` (`apiClient.js:85`) for HttpOnly refresh cookie and attaches `Authorization: Bearer <inMemoryAccessToken>` (`apiClient.js:78-80`).
- **401 Token Refresh:** On `401` with `data?.error?.code === 'TOKEN_EXPIRED'` and `!skipAuthRefresh`, calls `POST /api/auth/refresh` (`apiClient.js:50-54`) and retries the original request once (`apiClient.js:90-104`).
- **Minor Observation:** Non-`TOKEN_EXPIRED` `401` responses (e.g. `UNAUTHORIZED` / `INVALID_TOKEN` if a user is deleted mid-session) reject the promise without invoking `onUnauthorizedCallback()` (`apiClient.js:90-114`).

---

## 2. Endpoint-by-Endpoint Connectivity Matrix

### Auth (`authService.js` <-> `authRoutes.js` / `authValidators.js`)
| Frontend Call | Method & Path | Backend Route | Payload / Query / Response Match |
|---|---|---|---|
| `login({ email, password })` | `POST /auth/login` | `authRoutes.js:9` | Match (`res.data.accessToken`, `res.data.user`) |
| `loginDemo(role)` | `POST /auth/demo-login` | `authRoutes.js:10` | Match (`{ role }` -> `ADMIN`, `CARE_MANAGER`, `NURSE`, `CARE_WORKER`) |
| `refreshSession()` | `POST /auth/refresh` | `authRoutes.js:11` | Match |
| `logout()` | `POST /auth/logout` | `authRoutes.js:12` | Match |
| `fetchCurrentUser()` | `GET /auth/me` | `authRoutes.js:13` | Match (unused in UI) |

### Admin: Users & Roles (`adminService.js` <-> `userRoutes.js`, `roleRoutes.js`)
| Frontend Call | Method & Path | Backend Route | Match |
|---|---|---|---|
| `fetchUsers()` | `GET /users` | `userRoutes.js:15` | Match (`res.data.users`) |
| `createUser(payload)` | `POST /users` | `userRoutes.js:16` | Match (`createUserSchema`, `res.data.user`) |
| `updateUser(id, payload)` | `PATCH /users/:id` | `userRoutes.js:17-21` | Match (`updateUserSchema`, `res.data.user`) |
| `fetchRoles()` | `GET /roles` | `roleRoutes.js:20` | Match (`res.data.roles`) |
| `fetchPermissions()` | `GET /roles/permissions` | `roleRoutes.js:21` | Match (`res.data.permissions`) |
| `createRole(payload)` | `POST /roles` | `roleRoutes.js:22` | Match (unused in UI) |
| `updateRolePermissions(roleId, payload)` | `PUT /roles/:id/permissions` | `roleRoutes.js:23-27` | Match (`{ permissionKeys }`, `res.data.role`) |

### Dashboard & Health (`dashboardService.js`, `healthService.js`)
| Frontend Call | Method & Path | Backend Route | Match |
|---|---|---|---|
| `fetchDashboardSummary()` | `GET /dashboard/summary` | `dashboardRoutes.js:9` | Match (`dashboardService.js:114-215` matches all fields read by `DashboardPage.jsx`) |
| `fetchHealthStatus()` | `GET /health` | `healthRoutes.js:6` | Match (unused in UI) |

### Service Users & Assignments (`serviceUserService.js`, `assignmentService.js`)
| Frontend Call | Method & Path | Backend Route | Match |
|---|---|---|---|
| `fetchServiceUsers(params)` | `GET /service-users` | `serviceUserRoutes.js:23-28` | Match (`page`, `limit`, `search`, `status` -> `items`, `pagination`) |
| `fetchServiceUserById(id)` | `GET /service-users/:id` | `serviceUserRoutes.js:30-35` | Match (`res.data.serviceUser`) |
| `createServiceUser(payload)` | `POST /service-users` | `serviceUserRoutes.js:37-42` | Match (`createServiceUserSchema`) |
| `updateServiceUser(id, payload)` | `PATCH /service-users/:id` | `serviceUserRoutes.js:44-49` | Match (`updateServiceUserSchema`) |
| `updateServiceUserStatus(id, status)` | `PATCH /service-users/:id/status` | `serviceUserRoutes.js:51-56` | Match (`{ status }`) |
| `fetchAssignableWorkers()` | `GET /assignments/workers` | `assignmentRoutes.js:20` | Match (`res.data.workers`) |
| `fetchAssignmentsForServiceUser(suId)` | `GET /assignments?serviceUserId=` | `assignmentRoutes.js:22` | Match (`res.data.assignments`) |
| `createAssignment({ serviceUserId, userId })` | `POST /assignments` | `assignmentRoutes.js:24` | Match (`res.data.assignment`) |
| `revokeAssignment(id)` | `PATCH /assignments/:id/revoke` | `assignmentRoutes.js:26-30` | Match (`res.data.assignment`) |

### Care Plans & Risk Assessments (`carePlanService.js`, `riskAssessmentService.js`)
| Frontend Call | Method & Path | Backend Route | Match |
|---|---|---|---|
| `fetchCarePlans(params)` | `GET /care-plans` | `carePlanRoutes.js:38-43` | Match (`page`, `limit`, `serviceUserId`, `status`, `reviewDueOnly`, `search`) |
| `fetchCarePlanOwners()` | `GET /care-plans/owners` | `carePlanRoutes.js:26-36` | Match (`res.data.owners`) |
| `fetchCarePlanById(id)` | `GET /care-plans/:id` | `carePlanRoutes.js:45-50` | Match (`res.data.carePlan`) |
| `createCarePlan(payload)` | `POST /care-plans` | `carePlanRoutes.js:52-57` | Match (`createCarePlanSchema`) |
| `updateCarePlan(id, payload)` | `PATCH /care-plans/:id` | `carePlanRoutes.js:59-64` | Match (`expectedVersion`, `changeReason`, editable fields) |
| `addCarePlanReview(id, payload)` | `POST /care-plans/:id/reviews` | `carePlanRoutes.js:66-71` | Match (`outcome`, `notes`, `nextReviewDate`) |
| `updateCarePlanStatus(id, status)` | `PATCH /care-plans/:id/status` | `carePlanRoutes.js:73-78` | Match (`{ status }`) |
| `fetchRiskAssessments(params)` | `GET /risk-assessments` | `riskAssessmentRoutes.js:41-46` | Match |
| `fetchRiskOwners()` | `GET /risk-assessments/owners` | `riskAssessmentRoutes.js:29-39` | Match |
| `fetchRiskAssessmentById(id)` | `GET /risk-assessments/:id` | `riskAssessmentRoutes.js:48-53` | Match |
| `createRiskAssessment(payload)` | `POST /risk-assessments` | `riskAssessmentRoutes.js:55-60` | Match |
| `updateRiskAssessment(id, payload)` | `PATCH /risk-assessments/:id` | `riskAssessmentRoutes.js:62-67` | Match |
| `addRiskControlAction(id, payload)` | `POST /risk-assessments/:id/actions` | `riskAssessmentRoutes.js:69-74` | Match |
| `updateRiskControlActionStatus(id, actionId, status)` | `PATCH /risk-assessments/:id/actions/:actionId` | `riskAssessmentRoutes.js:76-81` | Match |
| `updateRiskAssessmentStatus(id, status)` | `PATCH /risk-assessments/:id/status` | `riskAssessmentRoutes.js:83-88` | Match |

### Daily Care Notes & Medications (`dailyCareNoteService.js`, `medicationService.js`)
| Frontend Call | Method & Path | Backend Route | Match |
|---|---|---|---|
| `fetchDailyCareNotes(params)` | `GET /daily-care-notes` | `dailyCareNoteRoutes.js:21-26` | Match |
| `fetchDailyCareNoteById(id)` | `GET /daily-care-notes/:id` | `dailyCareNoteRoutes.js:28-33` | Match (`res.data.note`) |
| `createDailyCareNote(payload)` | `POST /daily-care-notes` | `dailyCareNoteRoutes.js:35-40` | Match |
| `addDailyCareNoteAmendment(id, payload)` | `POST /daily-care-notes/:id/amendments` | `dailyCareNoteRoutes.js:42-47` | Match (`amendmentText`, `reason`) |
| `fetchMedications(params)` | `GET /medications` | `medicationRoutes.js:45-50` | Match |
| `fetchMedicationById(id)` | `GET /medications/:id` | `medicationRoutes.js:52-57` | Match (`res.data.medication`) |
| `createMedication(payload)` | `POST /medications` | `medicationRoutes.js:59-64` | Match |
| `updateMedicationStatus(id, status)` | `PATCH /medications/:id/status` | `medicationRoutes.js:66-71` | Match |
| `recordMedicationAdministration(id, payload)` | `POST /medications/:id/administrations` | `medicationRoutes.js:73-78` | Match |
| `addAdministrationCorrection(adminId, payload)` | `POST /medications/administrations/:adminId/corrections` | `medicationRoutes.js:35-43` | Match (note client-side `outcomeReason` requiredness gap `[FE-003]`) |

### Staff, Recruitment & Training (`staffService.js`, `recruitmentService.js`, `trainingService.js`)
| Frontend Call | Method & Path | Backend Route | Match |
|---|---|---|---|
| `fetchStaffList(params)` | `GET /staff` | `staffRoutes.js:36` | Match (`page`, `limit`, `search`, `employmentStatus`, `department`) |
| `fetchStaffById(id)` | `GET /staff/:id` | `staffRoutes.js:37` | Match |
| `fetchLinkableUsers()` | `GET /staff/users/linkable` | `staffRoutes.js:35` | Match |
| `createStaffProfile(payload)` | `POST /staff` | `staffRoutes.js:38` | Match |
| `updateStaffProfile(id, payload)` | `PATCH /staff/:id` | `staffRoutes.js:39-44` | Match |
| `createStaffDocument(staffId, payload)` | `POST /staff/:staffId/documents` | `staffRoutes.js:45-50` | Match |
| `updateStaffDocument(staffId, docId, payload)` | `PATCH /staff/:staffId/documents/:docId` | `staffRoutes.js:51-56` | Match |
| `fetchVacancies(params)` | `GET /recruitment/vacancies` | `recruitmentRoutes.js:28` | Match |
| `fetchVacancyById(id)` | `GET /recruitment/vacancies/:id` | `recruitmentRoutes.js:29` | Match |
| `createVacancy(payload)` | `POST /recruitment/vacancies` | `recruitmentRoutes.js:30` | Match |
| `updateVacancy(id, payload)` | `PATCH /recruitment/vacancies/:id` | `recruitmentRoutes.js:31-36` | Match |
| `registerApplicant(vacancyId, payload)` | `POST /recruitment/vacancies/:vacancyId/applicants` | `recruitmentRoutes.js:37-42` | Match |
| `updateApplicantStage(applicantId, payload)` | `PATCH /recruitment/applicants/:applicantId/stage` | `recruitmentRoutes.js:43-48` | Match |
| `hireApplicant(applicantId, payload)` | `POST /recruitment/applicants/:applicantId/hire` | `recruitmentRoutes.js:49-54` | Match (`res.data.staff`) |
| `fetchTrainingCourses(params)` | `GET /training/courses` | `trainingRoutes.js:27` | Match |
| `createTrainingCourse(payload)` | `POST /training/courses` | `trainingRoutes.js:28` | Match |
| `updateTrainingCourse(id, payload)` | `PATCH /training/courses/:id` | `trainingRoutes.js:29-34` | Match |
| `fetchTrainingRecords(params)` | `GET /training/records` | `trainingRoutes.js:36` | Match |
| `createTrainingRecord(payload)` | `POST /training/records` | `trainingRoutes.js:37` | Match |
| `updateTrainingRecord(id, payload)` | `PATCH /training/records/:id` | `trainingRoutes.js:38-43` | Match |

### Policies, Compliance, Audits & Action Plans (`policyService.js`, `complianceService.js`, `auditService.js`, `actionPlanService.js`)
| Frontend Call | Method & Path | Backend Route | Match |
|---|---|---|---|
| `fetchPolicies(params)` | `GET /policies` | `policyRoutes.js:41` | Match |
| `fetchPolicyById(id)` | `GET /policies/:id` | `policyRoutes.js:42` | Match |
| `createPolicy(payload)` | `POST /policies` | `policyRoutes.js:43` | Match |
| `updatePolicy(id, payload)` | `PATCH /policies/:id` | `policyRoutes.js:44-49` | Match |
| `updatePolicyStatus(id, status)` | `PATCH /policies/:id/status` | `policyRoutes.js:50-55` | Match |
| `acknowledgePolicy(id, payload)` | `POST /policies/:id/acknowledgements` | `policyRoutes.js:56-61` | Match |
| `fetchComplianceRecords(params)` | `GET /compliance` | `complianceRoutes.js:21` | Match |
| `fetchComplianceById(id)` | `GET /compliance/:id` | `complianceRoutes.js:22` | Match |
| `createComplianceRecord(payload)` | `POST /compliance` | `complianceRoutes.js:23` | Match |
| `updateComplianceRecord(id, payload)` | `PATCH /compliance/:id` | `complianceRoutes.js:24-29` | Match |
| `fetchAudits(params)` | `GET /audits` | `auditRoutes.js:26` | Match |
| `fetchAuditById(id)` | `GET /audits/:id` | `auditRoutes.js:27` | Match |
| `createAudit(payload)` | `POST /audits` | `auditRoutes.js:28` | Match |
| `updateAudit(id, payload)` | `PATCH /audits/:id` | `auditRoutes.js:29-34` | Match |
| `addAuditFinding(auditId, payload)` | `POST /audits/:auditId/findings` | `auditRoutes.js:35-40` | Match |
| `updateAuditFinding(auditId, findingId, payload)` | `PATCH /audits/:auditId/findings/:findingId` | `auditRoutes.js:41-46` | Match |
| `fetchActionPlans(params)` | `GET /action-plans` | `actionPlanRoutes.js:21` | Match |
| `fetchActionPlanById(id)` | `GET /action-plans/:id` | `actionPlanRoutes.js:22` | Match |
| `createActionPlan(payload)` | `POST /action-plans` | `actionPlanRoutes.js:23` | Match |
| `updateActionPlan(id, payload)` | `PATCH /action-plans/:id` | `actionPlanRoutes.js:24-29` | Match |

---

## 3. Identified API Connectivity Findings

### [API-001] LOW — Chatty multi-request KPI fetching on List & HR pages
- **Location:** `HrManagementPage.jsx:50-66` (6 parallel requests), `PoliciesListPage.jsx:54-71` (5 parallel requests), `ComplianceListPage.jsx:54-67` (6 parallel requests), `AuditsListPage.jsx:51-57` (5 parallel requests), `ActionPlansListPage.jsx:70-83` (5 parallel requests), `RecruitmentListPage.jsx:53-58` (4 parallel requests), `TrainingPage.jsx:110-133` (7 parallel requests).
- **Root Cause:** List pages issue separate `limit=1` paginated queries per status solely to read `pagination.total` for KPI summary cards.
- **Impact:** Unnecessary API and database query fan-out on every page/filter change.
- **Recommended Fix:** Return status counts in a `meta` / `summary` field or dedicated `/stats` endpoint.

### [API-002] LOW — Non-`TOKEN_EXPIRED` `401` responses do not trigger `onUnauthorizedCallback`
- **Location:** `frontend/src/services/apiClient.js:90-114`.
- **Root Cause:** `apiRequest` only calls `onUnauthorizedCallback()` when `data?.error?.code === 'TOKEN_EXPIRED'` and `performRefresh()` fails. If a logged-in user receives `401` with `UNAUTHORIZED` or `INVALID_TOKEN` (or `403` `ACCOUNT_DISABLED`), `AuthContext` retains stale `user` state until page reload.
- **Recommended Fix:** Clear session via `onUnauthorizedCallback()` when an authenticated request (where `inMemoryAccessToken` was set and `!skipAuthRefresh`) fails with `401` `UNAUTHORIZED` / `INVALID_TOKEN`.

### [API-003] INFO — Unused Frontend Service Exports
- `adminService.js:28` (`createRole`), `authService.js:29` (`fetchCurrentUser`), and `healthService.js:3` (`fetchHealthStatus`) are implemented and match backend routes, but are not called anywhere in `frontend/src`.
