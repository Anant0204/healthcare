import React from 'react';
import { Label } from '@/components/ui/label';
import { cn } from '@/utils/cn';

export function FormField({ id, label, hint, error, required, children, className }) {
  return (
    <div className={cn('space-y-1.5', className)}>
      {label && (
        <Label htmlFor={id} className="block">
          {label}
          {required && <span className="ml-1 text-red-600">*</span>}
        </Label>
      )}
      {children}
      {hint && !error && <p className="text-xs text-slate-500">{hint}</p>}
      {error && <p className="text-xs font-medium text-red-600">{error}</p>}
    </div>
  );
}

