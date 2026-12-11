import React, { createContext, useCallback, useEffect, useMemo, useState } from 'react';
import * as authService from '@/services/authService';
import { setAccessToken, setOnUnauthorized } from '@/services/apiClient';

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  const clearSession = useCallback(() => {
    setAccessToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    setOnUnauthorized(clearSession);
    return () => setOnUnauthorized(null);
  }, [clearSession]);

  useEffect(() => {
    let active = true;
    async function restoreSession() {
      try {
        const data = await authService.refreshSession();
        if (active) {
          setUser(data.user);
        }
      } catch {
        if (active) {
          clearSession();
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }
    restoreSession();
    return () => {
      active = false;
    };
  }, [clearSession]);

  const login = useCallback(async ({ email, password }) => {
    const data = await authService.login({ email, password });
    setUser(data.user);
    return data.user;
  }, []);

  const loginDemo = useCallback(async (role) => {
    const data = await authService.loginDemo(role);
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const hasPermission = useCallback(
    (permissionKey) => {
      if (!permissionKey) return true;
      if (!user || !Array.isArray(user.permissions)) return false;
      return user.permissions.includes(permissionKey);
    },
    [user]
  );

  const isDemoMode = Boolean(user?.isDemo);

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isDemoMode,
      isLoading,
      login,
      loginDemo,
      logout,
      hasPermission,
    }),
    [user, isDemoMode, isLoading, login, loginDemo, logout, hasPermission]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

