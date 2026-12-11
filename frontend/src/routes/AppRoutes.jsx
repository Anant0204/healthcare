import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { AppLayout } from '@/layouts/AppLayout';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { PermissionRoute } from '@/components/auth/PermissionRoute';
import { LoginPage } from '@/modules/auth/LoginPage';
import { AccessDeniedPage } from '@/modules/auth/AccessDeniedPage';
import { DashboardPage } from '@/modules/dashboard/DashboardPage';
import { ModulePlaceholderPage } from '@/modules/placeholder/ModulePlaceholderPage';
import { UsersPage } from '@/modules/admin/UsersPage';
import { RolesPage } from '@/modules/admin/RolesPage';
import { ServiceUsersListPage } from '@/modules/serviceUsers/ServiceUsersListPage';
import { ServiceUserFormPage } from '@/modules/serviceUsers/ServiceUserFormPage';
import { ServiceUserDetailPage } from '@/modules/serviceUsers/ServiceUserDetailPage';
import { CarePlansListPage } from '@/modules/carePlans/CarePlansListPage';
import { CarePlanFormPage } from '@/modules/carePlans/CarePlanFormPage';
import { CarePlanDetailPage } from '@/modules/carePlans/CarePlanDetailPage';
import { RiskAssessmentsListPage } from '@/modules/riskAssessments/RiskAssessmentsListPage';
import { RiskAssessmentFormPage } from '@/modules/riskAssessments/RiskAssessmentFormPage';
import { RiskAssessmentDetailPage } from '@/modules/riskAssessments/RiskAssessmentDetailPage';
import { DailyCareNotesListPage } from '@/modules/dailyCareNotes/DailyCareNotesListPage';
import { DailyCareNoteFormPage } from '@/modules/dailyCareNotes/DailyCareNoteFormPage';
import { DailyCareNoteDetailPage } from '@/modules/dailyCareNotes/DailyCareNoteDetailPage';
import { MedicationsListPage } from '@/modules/medications/MedicationsListPage';
import { MedicationFormPage } from '@/modules/medications/MedicationFormPage';
import { MedicationDetailPage } from '@/modules/medications/MedicationDetailPage';
import { PLACEHOLDER_MODULE_ROUTES } from '@/utils/navigation';

export function AppRoutes() {
  const implementedIds = new Set([
    'service-users',
    'care-plans',
    'risk-assessments',
    'daily-care-notes',
    'medication-records',
  ]);
  const placeholderRoutes = PLACEHOLDER_MODULE_ROUTES.filter(
    (mod) => !implementedIds.has(mod.id)
  );

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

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
          path="/service-users"
          element={
            <PermissionRoute permission="service_users:view">
              <ServiceUsersListPage />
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

        <Route
          path="/admin/roles"
          element={
            <PermissionRoute permission="roles:manage">
              <RolesPage />
            </PermissionRoute>
          }
        />

        <Route path="/access-denied" element={<AccessDeniedPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
