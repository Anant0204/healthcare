import React from 'react';
import { Outlet } from 'react-router-dom';
import { Eye } from 'lucide-react';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { useAuth } from '@/hooks/useAuth';

export function AppLayout() {
  const { isDemoMode } = useAuth();

  return (
    <div className="flex h-screen w-full overflow-hidden bg-slate-50/50 text-navy-900 print:block print:h-auto print:overflow-visible print:bg-white">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col overflow-y-auto overflow-x-hidden print:block print:overflow-visible">
        <Header />
        {isDemoMode && (
          <div
            role="status"
            className="flex items-center gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2 print:hidden text-xs sm:text-sm text-amber-900 sm:px-6"
          >
            <Eye className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            <p className="min-w-0 break-words">
              <span className="font-semibold">DEMO MODE (Read-Only):</span>{' '}
              You are exploring Beaumont Connect with a restricted demonstration account. Administrative changes are disabled and no real patient, staff, or medication records are exposed.
            </p>
          </div>
        )}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto print:max-w-none print:p-0">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

