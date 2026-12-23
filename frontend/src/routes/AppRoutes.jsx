import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { AppLayout } from '@/layouts/AppLayout';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { PermissionRoute } from '@/components/auth/PermissionRoute';
import { PLACEHOLDER_MODULE_ROUTES } from '@/utils/navigation';

const lazyNamed = (importer, exportName) =>
  lazy(() => importer().then((mod) => ({ default: mod[exportName] })));

const LoginPage = lazyNamed(() => import('@/modules/auth/LoginPage'), 'LoginPage');
const AccessDeniedPage = lazyNamed(() => import('@/modules/auth/AccessDeniedPage'), 'AccessDeniedPage');
const ChangePasswordPage = lazyNamed(
  () => import('@/modules/auth/ChangePasswordPage'),
  'ChangePasswordPage'
);
const DashboardPage = lazyNamed(() => import('@/modules/dashboard/DashboardPage'), 'DashboardPage');
const ModulePlaceholderPage = lazyNamed(
  () => import('@/modules/placeholder/ModulePlaceholderPage'),
  'ModulePlaceholderPage'
);
const UsersPage = lazyNamed(() => import('@/modules/admin/UsersPage'), 'UsersPage');
const ServiceUsersListPage = lazyNamed(
  () => import('@/modules/serviceUsers/ServiceUsersListPage'),
  'ServiceUsersListPage'
);
const ServiceUserFormPage = lazyNamed(
  () => import('@/modules/serviceUsers/ServiceUserFormPage'),
  'ServiceUserFormPage'
);
const ServiceUserDetailPage = lazyNamed(
  () => import('@/modules/serviceUsers/ServiceUserDetailPage'),
  'ServiceUserDetailPage'
);
const CarePlansListPage = lazyNamed(
  () => import('@/modules/carePlans/CarePlansListPage'),
  'CarePlansListPage'
);
const CarePlanFormPage = lazyNamed(
  () => import('@/modules/carePlans/CarePlanFormPage'),
  'CarePlanFormPage'
);
const CarePlanDetailPage = lazyNamed(
  () => import('@/modules/carePlans/CarePlanDetailPage'),
  'CarePlanDetailPage'
);
const RiskAssessmentsListPage = lazyNamed(
  () => import('@/modules/riskAssessments/RiskAssessmentsListPage'),
  'RiskAssessmentsListPage'
);
const RiskAssessmentFormPage = lazyNamed(
  () => import('@/modules/riskAssessments/RiskAssessmentFormPage'),
  'RiskAssessmentFormPage'
);
const RiskAssessmentDetailPage = lazyNamed(
  () => import('@/modules/riskAssessments/RiskAssessmentDetailPage'),
  'RiskAssessmentDetailPage'
);
const DailyCareNotesListPage = lazyNamed(
  () => import('@/modules/dailyCareNotes/DailyCareNotesListPage'),
  'DailyCareNotesListPage'
);
const DailyCareNoteFormPage = lazyNamed(
  () => import('@/modules/dailyCareNotes/DailyCareNoteFormPage'),
  'DailyCareNoteFormPage'
);
const DailyCareNoteDetailPage = lazyNamed(
  () => import('@/modules/dailyCareNotes/DailyCareNoteDetailPage'),
  'DailyCareNoteDetailPage'
);
const MedicationsListPage = lazyNamed(
  () => import('@/modules/medications/MedicationsListPage'),
  'MedicationsListPage'
);
const MedicationFormPage = lazyNamed(
  () => import('@/modules/medications/MedicationFormPage'),
  'MedicationFormPage'
);
const MedicationDetailPage = lazyNamed(
  () => import('@/modules/medications/MedicationDetailPage'),
  'MedicationDetailPage'
);
const ReportsPage = lazyNamed(
  () => import('@/modules/reports/ReportsPage'),
  'ReportsPage'
);
const HrManagementPage = lazyNamed(() => import('@/modules/hr/HrManagementPage'), 'HrManagementPage');
const StaffRecordsListPage = lazyNamed(
  () => import('@/modules/staff/StaffRecordsListPage'),
  'StaffRecordsListPage'
);
const StaffFormPage = lazyNamed(() => import('@/modules/staff/StaffFormPage'), 'StaffFormPage');
const StaffDetailPage = lazyNamed(() => import('@/modules/staff/StaffDetailPage'), 'StaffDetailPage');
const SupervisionsListPage = lazyNamed(
  () => import('@/modules/supervision/SupervisionsListPage'),
  'SupervisionsListPage'
);
const SupervisionDetailPage = lazyNamed(
  () => import('@/modules/supervision/SupervisionDetailPage'),
  'SupervisionDetailPage'
);
const MySupervisionsPage = lazyNamed(
  () => import('@/modules/supervision/MySupervisionsPage'),
  'MySupervisionsPage'
);
const KeyWorkerReportsPage = lazyNamed(
  () => import('@/modules/keyWorkerReports/KeyWorkerReportsPage'),
  'KeyWorkerReportsPage'
);
const KeyWorkerReportDetailPage = lazyNamed(
  () => import('@/modules/keyWorkerReports/KeyWorkerReportDetailPage'),
  'KeyWorkerReportDetailPage'
);
const FinancePage = lazyNamed(() => import('@/modules/finance/FinancePage'), 'FinancePage');
const RecruitmentListPage = lazyNamed(
  () => import('@/modules/recruitment/RecruitmentListPage'),
  'RecruitmentListPage'
);
const VacancyFormPage = lazyNamed(
  () => import('@/modules/recruitment/VacancyFormPage'),
  'VacancyFormPage'
);
const VacancyDetailPage = lazyNamed(
  () => import('@/modules/recruitment/VacancyDetailPage'),
  'VacancyDetailPage'
);
const TrainingPage = lazyNamed(() => import('@/modules/training/TrainingPage'), 'TrainingPage');
const PoliciesListPage = lazyNamed(
  () => import('@/modules/policies/PoliciesListPage'),
  'PoliciesListPage'
);
const PolicyFormPage = lazyNamed(() => import('@/modules/policies/PolicyFormPage'), 'PolicyFormPage');
const PolicyDetailPage = lazyNamed(
  () => import('@/modules/policies/PolicyDetailPage'),
  'PolicyDetailPage'
);
const ComplianceListPage = lazyNamed(
  () => import('@/modules/compliance/ComplianceListPage'),
  'ComplianceListPage'
);
const ComplianceFormPage = lazyNamed(
  () => import('@/modules/compliance/ComplianceFormPage'),
  'ComplianceFormPage'
);
const ComplianceDetailPage = lazyNamed(
  () => import('@/modules/compliance/ComplianceDetailPage'),
  'ComplianceDetailPage'
);
const AuditsListPage = lazyNamed(() => import('@/modules/audits/AuditsListPage'), 'AuditsListPage');
const AuditFormPage = lazyNamed(() => import('@/modules/audits/AuditFormPage'), 'AuditFormPage');
const AuditDetailPage = lazyNamed(() => import('@/modules/audits/AuditDetailPage'), 'AuditDetailPage');
const AuditTemplateFormPage = lazyNamed(
  () => import('@/modules/audits/AuditTemplateFormPage'),
  'AuditTemplateFormPage'
);
const AuditConductPage = lazyNamed(() => import('@/modules/audits/AuditConductPage'), 'AuditConductPage');
const AuditReportPage = lazyNamed(() => import('@/modules/audits/AuditReportPage'), 'AuditReportPage');
const ActionPlansListPage = lazyNamed(
  () => import('@/modules/actionPlans/ActionPlansListPage'),
  'ActionPlansListPage'
);
const MaintenancePage = lazyNamed(
  () => import('@/modules/maintenance/MaintenancePage'),
  'MaintenancePage'
);
const ActionPlanFormPage = lazyNamed(
  () => import('@/modules/actionPlans/ActionPlanFormPage'),
  'ActionPlanFormPage'
);
const ActionPlanDetailPage = lazyNamed(
  () => import('@/modules/actionPlans/ActionPlanDetailPage'),
  'ActionPlanDetailPage'
);
const ForumTopicsPage = lazyNamed(() => import('@/modules/forum/ForumTopicsPage'), 'ForumTopicsPage');
const ForumTopicPage = lazyNamed(() => import('@/modules/forum/ForumTopicPage'), 'ForumTopicPage');
const FoodNutritionPage = lazyNamed(() => import('@/modules/care/FoodNutritionPage'), 'FoodNutritionPage');
const ClinicalObservationsPage = lazyNamed(() => import('@/modules/care/ClinicalObservationsPage'), 'ClinicalObservationsPage');
const PersonalCarePage = lazyNamed(() => import('@/modules/care/PersonalCarePage'), 'PersonalCarePage');
const ActivitiesPage = lazyNamed(() => import('@/modules/care/ActivitiesPage'), 'ActivitiesPage');
const AppointmentsPage = lazyNamed(() => import('@/modules/care/AppointmentsPage'), 'AppointmentsPage');
const IncidentsPage = lazyNamed(() => import('@/modules/care/IncidentsPage'), 'IncidentsPage');
const HandoverPage = lazyNamed(() => import('@/modules/care/HandoverPage'), 'HandoverPage');
const BehaviourPage = lazyNamed(() => import('@/modules/care/BehaviourPage'), 'BehaviourPage');
const OneToOnePage = lazyNamed(() => import('@/modules/care/OneToOnePage'), 'OneToOnePage');
const DailyChecksPage = lazyNamed(() => import('@/modules/care/DailyChecksPage'), 'DailyChecksPage');
const CareHubPage = lazyNamed(() => import('@/modules/care/CareHubPage'), 'CareHubPage');
const FamilyLoginPage = lazyNamed(() => import('@/modules/family/FamilyLoginPage'), 'FamilyLoginPage');
const FamilyResetPasswordPage = lazyNamed(() => import('@/modules/family/FamilyResetPasswordPage'), 'FamilyResetPasswordPage');
const FamilyPortalPage = lazyNamed(() => import('@/modules/family/FamilyPortalPage'), 'FamilyPortalPage');
const FamilyHubPage = lazyNamed(() => import('@/modules/family/FamilyHubPage'), 'FamilyHubPage');

export function AppRoutes() {
  const implementedIds = new Set([
    'hr',
    'staff-records',
    'recruitment',
    'training',
    'policies',
    'compliance',
    'audits',
    'action-plans',
    'maintenance',
    'service-users',
    'care-plans',
    'risk-assessments',
    'daily-care-notes',
    'medication-records',
    'reports',
    'staff-forum',
    'family-hub',
    'care',
    'supervisions',
    'my-supervisions',
    'key-worker-reports',
    'finance',
  ]);
  const placeholderRoutes = PLACEHOLDER_MODULE_ROUTES.filter(
    (mod) => !implementedIds.has(mod.id)
  );

  return (
    <Suspense
      fallback={
        <div className="flex min-h-[40vh] items-center justify-center text-sm text-slate-500">
          Loading module...
        </div>
      }
    >
      <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/family/login" element={<Navigate to="/login" replace />} />
      <Route path="/family/accept-invite" element={<FamilyLoginPage />} />
      <Route path="/family/reset-password" element={<FamilyResetPasswordPage />} />
      <Route path="/family" element={<FamilyPortalPage />} />
      <Route path="/family/:section" element={<FamilyPortalPage />} />

      <Route
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route
          path="/"
          element={
            <PermissionRoute permission="dashboard:view">
              <DashboardPage />
            </PermissionRoute>
          }
        />

        <Route
          path="/hr"
          element={
            <PermissionRoute permission="hr:view">
              <HrManagementPage />
            </PermissionRoute>
          }
        />

        <Route
          path="/staff-records"
          element={
            <PermissionRoute permission="staff_records:view">
              <StaffRecordsListPage />
            </PermissionRoute>
          }
        />
        <Route
          path="/staff-records/new"
          element={
            <PermissionRoute permission="staff_records:manage">
              <StaffFormPage />
            </PermissionRoute>
          }
        />
        <Route
          path="/staff-records/:id"
          element={
            <PermissionRoute permission="staff_records:view">
              <StaffDetailPage />
            </PermissionRoute>
          }
        />
        <Route
          path="/staff-records/:id/edit"
          element={
            <PermissionRoute permission="staff_records:manage">
              <StaffFormPage />
            </PermissionRoute>
          }
        />
        <Route
          path="/staff-records/:id/supervisions"
          element={
            <PermissionRoute permission="staff_records:manage">
              <SupervisionsListPage />
            </PermissionRoute>
          }
        />
        <Route
          path="/supervisions"
          element={
            <PermissionRoute permission="staff_records:manage">
              <SupervisionsListPage />
            </PermissionRoute>
          }
        />
        <Route path="/supervisions/:id" element={<SupervisionDetailPage />} />
        <Route path="/my-supervisions" element={<MySupervisionsPage />} />
        <Route
          path="/key-worker-reports"
          element={
            <PermissionRoute permission="daily_care_notes:view">
              <KeyWorkerReportsPage />
            </PermissionRoute>
          }
        />
        <Route
          path="/key-worker-reports/:id"
          element={
            <PermissionRoute permission="daily_care_notes:view">
              <KeyWorkerReportDetailPage />
            </PermissionRoute>
          }
        />
        <Route
          path="/finance"
          element={
            <PermissionRoute permission="compliance:view">
              <FinancePage />
            </PermissionRoute>
          }
        />

        <Route
          path="/recruitment"
          element={
            <PermissionRoute permission="recruitment:view">
              <RecruitmentListPage />
            </PermissionRoute>
          }
        />
        <Route
          path="/recruitment/new"
          element={
            <PermissionRoute permission="recruitment:manage">
              <VacancyFormPage />
            </PermissionRoute>
          }
        />
        <Route
          path="/recruitment/:id"
          element={
            <PermissionRoute permission="recruitment:view">
              <VacancyDetailPage />
            </PermissionRoute>
          }
        />
        <Route
          path="/recruitment/:id/edit"
          element={
            <PermissionRoute permission="recruitment:manage">
              <VacancyFormPage />
            </PermissionRoute>
          }
        />

        <Route
          path="/training"
          element={
            <PermissionRoute permission="training:view">
              <TrainingPage />
            </PermissionRoute>
          }
        />

        <Route
          path="/policies"
          element={
            <PermissionRoute anyOf={['policies:view', 'policies:manage', 'policies:acknowledge']}>
              <PoliciesListPage />
            </PermissionRoute>
          }
        />
        <Route
          path="/policies/new"
          element={
            <PermissionRoute permission="policies:manage">
              <PolicyFormPage />
            </PermissionRoute>
          }
        />
        <Route
          path="/policies/:id"
          element={
            <PermissionRoute anyOf={['policies:view', 'policies:manage', 'policies:acknowledge']}>
              <PolicyDetailPage />
            </PermissionRoute>
          }
        />
        <Route
          path="/policies/:id/edit"
          element={
            <PermissionRoute permission="policies:manage">
              <PolicyFormPage />
            </PermissionRoute>
          }
        />

        <Route
          path="/compliance"
          element={
            <PermissionRoute permission="compliance:view">
              <ComplianceListPage />
            </PermissionRoute>
          }
        />
        <Route
          path="/compliance/complaints"
          element={
            <PermissionRoute permission="compliance:view">
              <ComplianceListPage
                fixedCategory="Complaints"
                title="Complaints"
                description="Track and resolve service user, family, and operational complaints."
                addLabel="Add Complaint"
              />
            </PermissionRoute>
          }
        />
        <Route
          path="/compliance/compliments"
          element={
            <PermissionRoute permission="compliance:view">
              <ComplianceListPage
                fixedCategory="Compliments"
                title="Compliments"
                description="Record compliments from service users, families, and visitors."
                addLabel="Add Compliment"
              />
            </PermissionRoute>
          }
        />
        <Route
          path="/compliance/meeting-minutes"
          element={
            <PermissionRoute permission="compliance:view">
              <ComplianceListPage
                fixedCategory="Meeting Minutes"
                title="Meeting Minutes"
                description="Record governance, clinical, and team meeting minutes."
                addLabel="Add Meeting Minutes"
              />
            </PermissionRoute>
          }
        />
        <Route
          path="/compliance/framework"
          element={
            <PermissionRoute permission="compliance:view">
              <ComplianceListPage
                fixedCategory="Organisational Framework"
                title="Organisational Framework"
                description="Manage governance structures, statutory frameworks, and oversight."
                addLabel="Add Framework Record"
              />
            </PermissionRoute>
          }
        />
        <Route
          path="/compliance/new"
          element={
            <PermissionRoute permission="compliance:manage">
              <ComplianceFormPage />
            </PermissionRoute>
          }
        />
        <Route
          path="/compliance/:id"
          element={
            <PermissionRoute permission="compliance:view">
              <ComplianceDetailPage />
            </PermissionRoute>
          }
        />
        <Route
          path="/compliance/:id/edit"
          element={
            <PermissionRoute permission="compliance:manage">
              <ComplianceFormPage />
            </PermissionRoute>
          }
        />

        <Route
          path="/audits"
          element={
            <PermissionRoute permission="audits:view">
              <AuditsListPage />
            </PermissionRoute>
          }
        />
        <Route
          path="/audits/templates/new"
          element={
            <PermissionRoute permission="audits:manage">
              <AuditTemplateFormPage />
            </PermissionRoute>
          }
        />
        <Route
          path="/audits/templates/:templateId"
          element={
            <PermissionRoute permission="audits:manage">
              <AuditTemplateFormPage />
            </PermissionRoute>
          }
        />
        <Route
          path="/audits/new"
          element={
            <PermissionRoute permission="audits:manage">
              <AuditFormPage />
            </PermissionRoute>
          }
        />
        <Route
          path="/audits/:id/conduct"
          element={
            <PermissionRoute permission="audits:view">
              <AuditConductPage />
            </PermissionRoute>
          }
        />
        <Route
          path="/audits/:id/report"
          element={
            <PermissionRoute permission="audits:view">
              <AuditReportPage />
            </PermissionRoute>
          }
        />
        <Route
          path="/audits/:id"
          element={
            <PermissionRoute permission="audits:view">
              <AuditDetailPage />
            </PermissionRoute>
          }
        />
        <Route
          path="/audits/:id/edit"
          element={
            <PermissionRoute permission="audits:manage">
              <AuditFormPage />
            </PermissionRoute>
          }
        />

        <Route
          path="/action-plans"
          element={
            <PermissionRoute permission="action_plans:view">
              <ActionPlansListPage />
            </PermissionRoute>
          }
        />
        <Route
          path="/action-plans/new"
          element={
            <PermissionRoute permission="action_plans:manage">
              <ActionPlanFormPage />
            </PermissionRoute>
          }
        />
        <Route
          path="/action-plans/:id"
          element={
            <PermissionRoute permission="action_plans:view">
              <ActionPlanDetailPage />
            </PermissionRoute>
          }
        />
        <Route
          path="/action-plans/:id/edit"
          element={
            <PermissionRoute permission="action_plans:manage">
              <ActionPlanFormPage />
            </PermissionRoute>
          }
        />
        <Route
          path="/maintenance"
          element={
            <PermissionRoute permission="compliance:view">
              <MaintenancePage />
            </PermissionRoute>
          }
        />

        <Route
          path="/service-users"
          element={
            <PermissionRoute permission="service_users:view">
              <ServiceUsersListPage />
            </PermissionRoute>
          }
        />
        <Route
          path="/family-hub"
          element={
            <PermissionRoute permission="service_users:view">
              <FamilyHubPage />
            </PermissionRoute>
          }
        />

        <Route
          path="/service-users/new"
          element={
            <PermissionRoute permission="service_users:create">
              <ServiceUserFormPage />
            </PermissionRoute>
          }
        />

        <Route
          path="/service-users/:id"
          element={
            <PermissionRoute permission="service_users:view">
              <ServiceUserDetailPage />
            </PermissionRoute>
          }
        />

        <Route
          path="/service-users/:id/edit"
          element={
            <PermissionRoute permission="service_users:edit">
              <ServiceUserFormPage />
            </PermissionRoute>
          }
        />

        <Route
          path="/care-plans"
          element={
            <PermissionRoute permission="care_plans:view">
              <CarePlansListPage />
            </PermissionRoute>
          }
        />

        <Route
          path="/care-plans/new"
          element={
            <PermissionRoute permission="care_plans:create">
              <CarePlanFormPage />
            </PermissionRoute>
          }
        />

        <Route
          path="/care-plans/:id"
          element={
            <PermissionRoute permission="care_plans:view">
              <CarePlanDetailPage />
            </PermissionRoute>
          }
        />

        <Route
          path="/care-plans/:id/edit"
          element={
            <PermissionRoute permission="care_plans:edit">
              <CarePlanFormPage />
            </PermissionRoute>
          }
        />

        <Route
          path="/risk-assessments"
          element={
            <PermissionRoute permission="risk_assessments:view">
              <RiskAssessmentsListPage />
            </PermissionRoute>
          }
        />
        <Route
          path="/risk-assessments/new"
          element={
            <PermissionRoute permission="risk_assessments:create">
              <RiskAssessmentFormPage />
            </PermissionRoute>
          }
        />
        <Route
          path="/risk-assessments/:id"
          element={
            <PermissionRoute permission="risk_assessments:view">
              <RiskAssessmentDetailPage />
            </PermissionRoute>
          }
        />
        <Route
          path="/risk-assessments/:id/edit"
          element={
            <PermissionRoute permission="risk_assessments:edit">
              <RiskAssessmentFormPage />
            </PermissionRoute>
          }
        />

        <Route
          path="/daily-care-notes"
          element={
            <PermissionRoute permission="daily_care_notes:view">
              <DailyCareNotesListPage />
            </PermissionRoute>
          }
        />
        <Route
          path="/daily-care-notes/new"
          element={
            <PermissionRoute permission="daily_care_notes:create">
              <DailyCareNoteFormPage />
            </PermissionRoute>
          }
        />
        <Route
          path="/daily-care-notes/:id"
          element={
            <PermissionRoute permission="daily_care_notes:view">
              <DailyCareNoteDetailPage />
            </PermissionRoute>
          }
        />

        <Route
          path="/medication-records"
          element={
            <PermissionRoute permission="medication_records:view">
              <MedicationsListPage />
            </PermissionRoute>
          }
        />
        <Route
          path="/medication-records/new"
          element={
            <PermissionRoute permission="medication_records:manage">
              <MedicationFormPage />
            </PermissionRoute>
          }
        />
        <Route
          path="/medication-records/:id"
          element={
            <PermissionRoute permission="medication_records:view">
              <MedicationDetailPage />
            </PermissionRoute>
          }
        />

        <Route
          path="/reports"
          element={
            <PermissionRoute permission="compliance:view">
              <ReportsPage />
            </PermissionRoute>
          }
        />

        {/* Open to every signed-in staff member */}
        <Route path="/forum" element={<ForumTopicsPage />} />
        <Route path="/forum/:id" element={<ForumTopicPage />} />
        <Route path="/account/password" element={<ChangePasswordPage />} />

        {/* Dedicated Care & Support Tile Modules */}
        {[
          { path: '/care', el: <CareHubPage /> },
          { path: '/care/food-nutrition', el: <FoodNutritionPage /> },
          { path: '/care/clinical-care', el: <ClinicalObservationsPage mode="clinical" /> },
          { path: '/care/health-recordings', el: <ClinicalObservationsPage mode="recordings" /> },
          { path: '/care/mental-health', el: <ClinicalObservationsPage mode="mental-health" /> },
          { path: '/care/personal-care', el: <PersonalCarePage /> },
          { path: '/care/activities', el: <ActivitiesPage /> },
          { path: '/care/appointments', el: <AppointmentsPage /> },
          { path: '/care/incidents', el: <IncidentsPage mode="incidents" /> },
          { path: '/care/safeguarding', el: <IncidentsPage mode="safeguarding" /> },
          { path: '/care/handover', el: <HandoverPage /> },
          { path: '/care/behaviour', el: <BehaviourPage /> },
          { path: '/care/one-to-one', el: <OneToOnePage /> },
          { path: '/care/daily-checks', el: <DailyChecksPage /> },
        ].map(({ path, el }) => (
          <Route
            key={path}
            path={path}
            element={
              <PermissionRoute
                anyOf={[
                  'daily_care_notes:view',
                  'care_plans:view',
                  'risk_assessments:view',
                  'medication_records:view',
                  'service_users:view',
                ]}
              >
                {el}
              </PermissionRoute>
            }
          />
        ))}

        {placeholderRoutes.map((mod) => (
          <Route
            key={mod.id}
            path={mod.path}
            element={
              <PermissionRoute permission={mod.permission}>
                <ModulePlaceholderPage module={mod} />
              </PermissionRoute>
            }
          />
        ))}

        <Route
          path="/admin/users"
          element={
            <PermissionRoute permission="users:manage">
              <UsersPage />
            </PermissionRoute>
          }
        />

        <Route path="/access-denied" element={<AccessDeniedPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
      </Routes>
    </Suspense>
  );
}
