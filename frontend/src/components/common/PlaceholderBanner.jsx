import React from 'react';
import { Info } from 'lucide-react';
import { cn } from '@/utils/cn';

export function PlaceholderBanner({ title, message, className }) {
  return (
    <div
      role="status"
      className={cn(
        'flex items-start gap-3 rounded-xl border border-teal-200 bg-teal-50/70 p-4 text-teal-900',
        className
      )}
    >
      <Info className="h-5 w-5 shrink-0 text-teal-700 mt-0.5" aria-hidden="true" />
      <div className="min-w-0 space-y-1">
        <p className="text-sm font-semibold">{title}</p>
        <p className="text-xs sm:text-sm text-teal-800 break-words">{message}</p>
      </div>
    </div>
  );
}

