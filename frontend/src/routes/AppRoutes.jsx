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
import { PLACEHOLDER_MODULE_ROUTES } from '@/utils/navigation';

export function AppRoutes() {
  const placeholderRoutes = PLACEHOLDER_MODULE_ROUTES.filter(
    (mod) => mod.id !== 'service-users'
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
