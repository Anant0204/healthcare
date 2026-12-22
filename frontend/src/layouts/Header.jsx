import React from 'react';
import { Link } from 'react-router-dom';
import { KeyRound, Menu, LogOut, UserCircle, Shield } from 'lucide-react';
import { useLayout } from '@/hooks/useLayout';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

export function Header() {
  const { openMobileMenu } = useLayout();
  const { user, isDemoMode, hasPermission, logout } = useAuth();

  const fullName = user ? `${user.firstName} ${user.lastName}` : 'Staff Member';
  const roleName = user?.role?.name || 'User';

  const canManageUsers = hasPermission('users:manage');
  const adminTarget = canManageUsers ? '/admin/users' : null;

  return (
    <header className="print:hidden sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-slate-200 bg-white/95 backdrop-blur px-4 sm:px-6 shrink-0">
      <div className="flex items-center gap-3 min-w-0">
        <Button
          variant="outline"
          size="icon"
          onClick={openMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden shrink-0"
        >
          <Menu className="h-5 w-5" />
        </Button>

        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="truncate text-sm sm:text-base font-semibold text-navy-900">
              Beaumont Connect
            </span>
            {isDemoMode && (
              <Badge variant="warning" className="shrink-0">
                DEMO MODE
              </Badge>
            )}
          </div>
          <p className="hidden md:block truncate text-xs text-slate-500">
            Complex Care Operations, Workforce &amp; Clinical Governance
          </p>
        </div>
      </div>

      {/* Authorised Admin Area Link + Authenticated User Profile & Logout */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {adminTarget && (
          <Link to={adminTarget}>
            <Button variant="ghost" size="sm" className="gap-1.5 text-navy-800">
              <Shield className="h-4 w-4 text-teal-700" aria-hidden="true" />
              <span className="hidden md:inline">Admin</span>
            </Button>
          </Link>
        )}

        <div className="hidden sm:flex flex-col items-end">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-navy-900">{fullName}</span>
            <Badge variant="teal" className="text-[10px] px-2 py-0">
              {roleName}
            </Badge>
          </div>
          <p className="text-[11px] text-slate-500">{user?.email}</p>
        </div>

        <div
          className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-navy-700 sm:hidden"
          title={`${fullName} (${roleName})`}
        >
          <UserCircle className="h-5 w-5" aria-hidden="true" />
        </div>

        <Button variant="ghost" size="sm" className="gap-1.5 text-navy-800" asChild>
          <Link to="/account/password" aria-label="Change password" title="Change password">
            <KeyRound className="h-4 w-4" aria-hidden="true" />
            <span className="hidden xl:inline">Password</span>
          </Link>
        </Button>

        <Button
          variant="outline"
          size="sm"
          onClick={logout}
          aria-label="Sign out"
          className="gap-1.5"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          <span className="hidden sm:inline">Sign Out</span>
        </Button>
      </div>
    </header>
  );
}
