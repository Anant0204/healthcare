import React from 'react';
import { NavLink } from 'react-router-dom';
import { PanelLeftClose, PanelLeftOpen, X, Activity } from 'lucide-react';
import { NAVIGATION_GROUPS } from '@/utils/navigation';
import { useLayout } from '@/hooks/useLayout';
import { useAuth } from '@/hooks/useAuth';
import { cn } from '@/utils/cn';
import { Button } from '@/components/ui/button';

function SidebarContent({ collapsed, onNavigate }) {
  const { hasPermission } = useAuth();

  const visibleGroups = NAVIGATION_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => hasPermission(item.permission)),
  })).filter((group) => group.items.length > 0);

  return (
    <div className="flex h-full flex-col bg-navy-900 text-white">
      {/* Brand */}
      <div
        className={cn(
          'flex h-16 items-center border-b border-navy-800 px-4 shrink-0',
          collapsed ? 'justify-center' : 'justify-between'
        )}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-600 text-white shadow-sm">
            <Activity className="h-5 w-5" aria-hidden="true" />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <p className="truncate text-sm font-bold tracking-tight text-white">
                Beaumont Ridge
              </p>
              <p className="truncate text-[11px] text-navy-200">Complex Care System</p>
            </div>
          )}
        </div>
      </div>

      {/* Permission-Filtered Navigation */}
      <nav aria-label="Primary Navigation" className="flex-1 overflow-y-auto px-2.5 py-4 space-y-5">
        {visibleGroups.map((group) => (
          <div key={group.label} className="space-y-1">
            {!collapsed && (
              <p className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-navy-300">
                {group.label}
              </p>
            )}
            <ul className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.id}>
                    <NavLink
                      to={item.path}
                      end={item.path === '/'}
                      onClick={onNavigate}
                      title={collapsed ? item.name : undefined}
                      className={({ isActive }) =>
                        cn(
                          'flex items-center gap-3 rounded-lg px-2.5 py-2.5 text-sm font-medium transition-colors min-h-[40px]',
                          collapsed && 'justify-center px-2',
                          isActive
                            ? 'bg-teal-600 text-white shadow-xs'
                            : 'text-navy-100 hover:bg-navy-800 hover:text-white'
                        )
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      {!collapsed && <span className="truncate">{item.name}</span>}
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Footer note */}
      {!collapsed && (
        <div className="border-t border-navy-800 p-3 text-xs text-navy-300 shrink-0">
          <p className="font-medium text-navy-100">Phase 2 Active</p>
          <p>Auth, RBAC &amp; Dashboard</p>
        </div>
      )}
    </div>
  );
}

export function Sidebar() {
  const { sidebarCollapsed, toggleSidebar, mobileMenuOpen, closeMobileMenu } = useLayout();

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden lg:flex lg:flex-col lg:shrink-0 border-r border-navy-800 transition-all duration-200 relative',
          sidebarCollapsed ? 'lg:w-[72px]' : 'lg:w-64'
        )}
      >
        <SidebarContent collapsed={sidebarCollapsed} />
        <button
          type="button"
          onClick={toggleSidebar}
          aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="absolute -right-3.5 top-20 z-20 flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-white text-navy-800 shadow-sm hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
        >
          {sidebarCollapsed ? (
            <PanelLeftOpen className="h-3.5 w-3.5" />
          ) : (
            <PanelLeftClose className="h-3.5 w-3.5" />
          )}
        </button>
      </aside>

      {/* Mobile / Tablet Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <div
            className="fixed inset-0 bg-navy-900/50 backdrop-blur-xs"
            onClick={closeMobileMenu}
            aria-hidden="true"
          />
          <aside className="fixed inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col bg-navy-900 shadow-xl">
            <div className="absolute right-3 top-3 z-10">
              <Button
                variant="ghost"
                size="icon"
                onClick={closeMobileMenu}
                aria-label="Close navigation menu"
                className="text-navy-100 hover:bg-navy-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </Button>
            </div>
            <SidebarContent collapsed={false} onNavigate={closeMobileMenu} />
          </aside>
        </div>
      )}
    </>
  );
}
