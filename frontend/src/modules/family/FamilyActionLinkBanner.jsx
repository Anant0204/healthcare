import React, { useState } from 'react';
import { Check, Copy, X } from 'lucide-react';
import { Button } from '@/components/ui/button';

export const FAMILY_RELATIONSHIP_OPTIONS = [
  { value: 'NEXT_OF_KIN', label: 'Next of kin' },
  { value: 'SPOUSE_PARTNER', label: 'Spouse or partner' },
  { value: 'PARENT', label: 'Parent' },
  { value: 'CHILD', label: 'Son or daughter' },
  { value: 'SIBLING', label: 'Brother or sister' },
  { value: 'LEGAL_GUARDIAN', label: 'Legal guardian' },
  { value: 'LPA_ATTORNEY', label: 'Power of attorney' },
  { value: 'COURT_DEPUTY', label: 'Court deputy' },
  { value: 'OTHER_AUTHORISED', label: 'Authorised family contact' },
];

export function formatFamilyRelationship(code) {
  const match = FAMILY_RELATIONSHIP_OPTIONS.find((opt) => opt.value === code);
  if (match) return match.label;
  if (!code) return 'Family contact';
  const lower = String(code).replace(/_/g, ' ').toLowerCase();
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

export function FamilyActionLinkBanner({ linkInfo, onDismiss }) {
  const [copied, setCopied] = useState(false);

  if (!linkInfo?.url) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(linkInfo.url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback: user can still copy from the selectable monospace box
    }
  };

  return (
    <div className="rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <strong>
          {linkInfo.label || 'Invitation Link'} (expires in 72 hours
          {linkInfo.expiresAt ? ` · ${new Date(linkInfo.expiresAt).toLocaleString()}` : ''}):
        </strong>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={handleCopy}
            className="min-h-[44px] gap-1.5"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-teal-700" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? 'Copied' : 'Copy link'}</span>
          </Button>
          {onDismiss && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              aria-label="Dismiss link banner"
              onClick={onDismiss}
              className="min-h-[44px] min-w-[44px] px-2"
            >
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>
      <p className="select-all break-all rounded border border-amber-200 bg-white/90 p-2.5 font-mono text-[11px]">
        {linkInfo.url}
      </p>
    </div>
  );
}
