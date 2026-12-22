import React from 'react';
import { cn } from '@/utils/cn';

/**
 * ResponsiveTable renders a standard data table on md+ screens and
 * stacked key-value cards on small screens (<768px) to prevent horizontal overflow.
 */
export function ResponsiveTable({ columns, data, emptyMessage = 'No records available.', className }) {
  if (!data || data.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className={cn('w-full', className)}>
      {/* Desktop / Tablet Table */}
      <div className="hidden md:block print:block w-full overflow-x-auto print:overflow-visible rounded-lg border border-slate-200">
        <table className="w-full border-collapse text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              {columns.map((col) => (
                <th
                  key={col.key}
                  className="px-4 py-3 font-semibold text-navy-800 whitespace-nowrap"
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 bg-white">
            {data.map((row, idx) => (
              <tr key={row.id || idx} className="hover:bg-slate-50/80 transition-colors">
                {columns.map((col) => (
                  <td key={col.key} className="px-4 py-3 text-slate-700">
                    {col.render ? col.render(row) : row[col.key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile Stacked Cards */}
      <div className="md:hidden print:hidden space-y-3">
        {data.map((row, idx) => (
          <div
            key={row.id || idx}
            className="rounded-lg border border-slate-200 bg-white p-3.5 space-y-2 shadow-xs"
          >
            {columns.map((col) => (
              <div key={col.key} className="flex items-start justify-between gap-3 text-xs sm:text-sm">
                <span className="font-medium text-slate-500 shrink-0">{col.header}</span>
                <span className="text-right text-navy-900 break-words min-w-0">
                  {col.render ? col.render(row) : row[col.key]}
                </span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

