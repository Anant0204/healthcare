import React from 'react';
import { cn } from '@/utils/cn';

export function PageHeader({ title, description, badge, actions, className }) {
  return (
    <div
      className={cn(
        'flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 pb-4',
        className
      )}
    >
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-navy-900 break-words">
            {title}
          </h1>
          {badge}
        </div>
        {description && <p className="text-sm text-slate-600 break-words">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}

