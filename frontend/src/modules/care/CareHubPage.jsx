import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { PageHeader } from '@/components/common/PageHeader';
import { getVisibleDashboardTiles } from '@/utils/dashboardTiles';

/**
 * Care hub: the same care tiles as the dashboard, reachable from the single
 * "Care" sidebar link instead of a long list of sidebar items.
 */
export function CareHubPage() {
  const { hasPermission } = useAuth();
  const tiles = getVisibleDashboardTiles(hasPermission);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Care"
        description="Choose a section to view records or add a new entry."
      />
      {tiles.length === 0 ? (
        <p className="text-sm text-slate-500">No care sections are available for your role.</p>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {tiles.map((tile) => {
            const Icon = tile.icon;
            return (
              <Link
                key={tile.id}
                to={tile.path}
                className="group flex min-h-[120px] flex-col items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-center shadow-xs transition-all hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
              >
                <div
                  className={`flex h-14 w-14 items-center justify-center rounded-full shadow-sm ring-4 ring-transparent transition-all ${tile.circleClass} ${tile.ringClass}`}
                >
                  <Icon className="h-7 w-7" aria-hidden="true" />
                </div>
                <span className="text-xs font-semibold leading-snug text-navy-900 sm:text-sm">{tile.label}</span>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
