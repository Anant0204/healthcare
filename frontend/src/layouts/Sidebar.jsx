import React, { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { PanelLeftClose, PanelLeftOpen, X, ChevronDown, ChevronRight, UserCog, Shield } from 'lucide-react';
import { BeaumontLogo } from '@/components/common/BeaumontLogo';
import { getVisibleSidebarMenus } from '@/utils/navigation';
import { useLayout } from '@/hooks/useLayout';
import { useAuth } from '@/hooks/useAuth';
import { cn } from '@/utils/cn';
import { Button } from '@/components/ui/button';

function SidebarContent({ collapsed, onNavigate }) {
  const { hasPermission } = useAuth();
  const location = useLocation();
  const [openGroups, setOpenGroups] = useState({
    'staff-hr': true,
    'care-plans-risk': true,
    'compliance-governance': true,
  });

  const toggleGroup = (id) => {
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const visibleMenus = getVisibleSidebarMenus(hasPermission);
  const canManageUsers = hasPermission('users:manage');
  const canManageRoles = hasPermission('roles:manage');
  const showAdminSection = canManageUsers || canManageRoles;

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
          <BeaumontLogo size={36} variant="dark" className="shrink-0" />
          {!collapsed && (
            <div className="min-w-0 leading-tight">
              <p className="truncate text-sm font-bold tracking-wide text-white uppercase">
                Beaumont Ridge
              </p>
              <p className="truncate text-[10px] tracking-[0.16em] text-sky-300 uppercase">
                Complex Care
              </p>
            </div>
          )}
        </div>
      </div>

      {/* 8 Main Sidebar Menus */}
      <nav aria-label="Primary Navigation" className="flex-1 overflow-y-auto px-2.5 py-4 space-y-1">
        {visibleMenus.map((item) => {
          const Icon = item.icon;

          if (item.children) {
            const isGroupActive = item.children.some((c) => location.pathname === c.path);
            const isExpanded = !collapsed && (openGroups[item.id] || isGroupActive);

            return (
              <div key={item.id} className="space-y-1">
                {collapsed ? (
                  <NavLink
                    to={item.children[0].path}
                    onClick={onNavigate}
                    title={item.name}
                    className={cn(
                      'flex items-center justify-center rounded-lg px-2 py-2.5 text-sm font-medium transition-colors min-h-[40px]',
                      isGroupActive
                        ? 'bg-teal-600 text-white shadow-xs'
                        : 'text-navy-100 hover:bg-navy-800 hover:text-white'
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </NavLink>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => toggleGroup(item.id)}
                      aria-expanded={isExpanded}
                      className={cn(
                        'flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2.5 text-sm font-medium transition-colors min-h-[40px]',
                        isGroupActive
                          ? 'bg-navy-800 text-white'
                          : 'text-navy-100 hover:bg-navy-800 hover:text-white'
                      )}
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span className="truncate">{item.name}</span>
                      </span>
                      {isExpanded ? (
                        <ChevronDown className="h-4 w-4 shrink-0 text-navy-300" aria-hidden="true" />
                      ) : (
                        <ChevronRight className="h-4 w-4 shrink-0 text-navy-300" aria-hidden="true" />
                      )}
                    </button>

                    {isExpanded && (
                      <ul className="ml-4 space-y-0.5 border-l border-navy-800 pl-2.5">
                        {item.children.map((child) => (
                          <li key={child.id}>
                            <NavLink
                              to={child.path}
                              onClick={onNavigate}
                              className={({ isActive }) =>
                                cn(
                                  'flex items-center rounded-md px-2.5 py-2 text-xs font-medium transition-colors min-h-[36px]',
                                  isActive
                                    ? 'bg-teal-600 text-white'
                                    : 'text-navy-200 hover:bg-navy-800 hover:text-white'
                                )
                              }
                            >
                              <span className="truncate">{child.name}</span>
                            </NavLink>
                          </li>
                        ))}
                      </ul>
                    )}
                  </>
                )}
              </div>
            );
          }

          return (
            <NavLink
              key={item.id}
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
          );
        })}

        {showAdminSection && (
          <div className="pt-4 mt-4 border-t border-navy-800 space-y-1">
            {!collapsed && (
              <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-navy-300">
                Administration
              </p>
            )}
            {canManageUsers && (
              <NavLink
                to="/admin/users"
                onClick={onNavigate}
                title={collapsed ? 'User Management' : undefined}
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
                <UserCog className="h-4 w-4 shrink-0" aria-hidden="true" />
                {!collapsed && <span className="truncate">User Management</span>}
              </NavLink>
            )}
            {canManageRoles && (
              <NavLink
                to="/admin/roles"
                onClick={onNavigate}
                title={collapsed ? 'Roles & Permissions' : undefined}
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
                <Shield className="h-4 w-4 shrink-0" aria-hidden="true" />
                {!collapsed && <span className="truncate">Roles &amp; Permissions</span>}
              </NavLink>
            )}
          </div>
        )}
      </nav>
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
          'hidden lg:flex lg:h-full lg:flex-col lg:shrink-0 border-r border-navy-800 transition-all duration-200 relative print:hidden',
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
