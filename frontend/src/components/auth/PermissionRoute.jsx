import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';

export function PermissionRoute({ permission, anyOf, children }) {
  const { hasPermission } = useAuth();

  if (permission && !hasPermission(permission)) {
    return <Navigate to="/access-denied" replace />;
  }

  if (Array.isArray(anyOf) && anyOf.length > 0 && !anyOf.some((p) => hasPermission(p))) {
    return <Navigate to="/access-denied" replace />;
  }

  return children;
}
