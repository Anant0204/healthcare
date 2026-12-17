import React, { createContext, useState, useCallback, useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';

export const LayoutContext = createContext(null);

export function LayoutProvider({ children }) {
  const { user, hasPermission } = useAuth();
  const isCareWorkerLayout = Boolean(
    user &&
      !hasPermission('hr:view') &&
      !hasPermission('compliance:view') &&
      !hasPermission('service_users:view') &&
      !hasPermission('users:manage')
  );

  const [sidebarCollapsed, setSidebarCollapsed] = useState(isCareWorkerLayout);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Default to collapsed desktop sidebar for care-worker-type users (tile dashboard is primary nav).
  useEffect(() => {
    setSidebarCollapsed(isCareWorkerLayout);
  }, [user?.id, isCareWorkerLayout]);

  const toggleSidebar = useCallback(() => {
    setSidebarCollapsed((prev) => !prev);
  }, []);

  const openMobileMenu = useCallback(() => {
    setMobileMenuOpen(true);
  }, []);

  const closeMobileMenu = useCallback(() => {
    setMobileMenuOpen(false);
  }, []);

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 1024) {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return (
    <LayoutContext.Provider
      value={{
        sidebarCollapsed,
        mobileMenuOpen,
        toggleSidebar,
        openMobileMenu,
        closeMobileMenu,
      }}
    >
      {children}
    </LayoutContext.Provider>
  );
}

