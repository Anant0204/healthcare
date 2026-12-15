import React from 'react';
import { AlertCircle, ShieldAlert } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

export function PrivacyNotice() {
  return (
    <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs sm:text-sm text-amber-900">
      <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-amber-700" aria-hidden="true" />
      <p>
        All staff can read this forum. Do not post service user names, health information or other
        confidential details here.
      </p>
    </div>
  );
}

export function ErrorNotice({ children }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
    >
      <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
      <span className="break-words">{children}</span>
    </div>
  );
}

export function LiveBadge({ connected }) {
  return (
    <Badge variant={connected ? 'teal' : 'neutral'} role="status">
      {connected ? 'Live' : 'Connecting...'}
    </Badge>
  );
}
