import React, { useEffect } from 'react';
import { AlertCircle, Eye, Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { FormField } from '@/components/forms/FormField';

/**
 * Shared layout pieces for the care record pages:
 * list first, a top-right "Add" button, and the entry form in a panel
 * (side panel on desktop, full screen on phones).
 */

export function CareHeaderActions({ onAdd, addLabel = 'Add Entry', disabled = false, children }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {children}
      <Button type="button" onClick={onAdd} disabled={disabled} className="min-h-[44px]">
        <Plus className="h-4 w-4" />
        <span>{addLabel}</span>
      </Button>
    </div>
  );
}

export function CareServiceUserBar({ serviceUsers, selectedId, onSelect, allowAll = false, id = 'care-su-bar', children }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="w-full sm:w-72">
          <FormField id={id} label="Service User">
            <Select id={id} value={selectedId} onChange={(e) => onSelect(e.target.value)}>
              {allowAll && <option value="">All Authorised Service Users</option>}
              {!allowAll && !selectedId && <option value="">Select service user...</option>}
              {serviceUsers.map((su) => (
                <option key={su.id} value={su.id}>
                  {su.firstName} {su.lastName} ({su.referenceCode})
                </option>
              ))}
            </Select>
          </FormField>
        </div>
        {children}
      </div>
    </div>
  );
}

export function CareEntrySheet({ open, onClose, title = 'New Entry', error = '', children }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={title}>
      <button
        type="button"
        aria-label="Close"
        className="absolute inset-0 h-full w-full cursor-default bg-navy-900/40 backdrop-blur-xs"
        onClick={onClose}
      />
      <div className="relative flex h-full w-full max-w-3xl flex-col bg-slate-50 shadow-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
          <h2 className="text-base font-semibold text-navy-900 sm:text-lg">{title}</h2>
          <Button type="button" variant="outline" size="sm" onClick={onClose} className="min-h-[44px] min-w-[44px]" aria-label="Close form">
            <X className="h-4 w-4" />
          </Button>
        </div>
        <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
          {error && (
            <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}
          {children}
        </div>
      </div>
    </div>
  );
}

/* ---------- Read-only record view (all saved fields) ---------- */

export const viewFmt = {
  dateTime: (v) => (v ? new Date(v).toLocaleString() : null),
  date: (v) => (v ? new Date(v).toLocaleDateString() : null),
  person: (u) => (u ? `${u.firstName || ''} ${u.lastName || ''}`.trim() || null : null),
  yesNo: (v) => (v === true ? 'Yes' : v === false ? 'No' : null),
  label: (v) => (v ? String(v).replace(/_/g, ' ') : null),
  list: (v) => (Array.isArray(v) && v.length ? v.map((x) => String(x).replace(/_/g, ' ')).join(', ') : null),
};

/** Adds a "View" button column to a care records table. */
export function careViewColumn(onView) {
  return {
    key: '_view',
    header: 'View',
    render: (row) => (
      <Button type="button" size="sm" variant="outline" onClick={() => onView(row)} aria-label="View full record">
        <Eye className="h-4 w-4" aria-hidden="true" />
        <span>View</span>
      </Button>
    ),
  };
}

/**
 * Read-only panel showing every saved field of a care record.
 * `fields(record)` returns [{ label, value }]; empty values are skipped.
 */
export function CareRecordView({ record, onClose, title = 'Record Details', fields }) {
  const rows = record
    ? fields(record).filter((f) => f.value !== null && f.value !== undefined && f.value !== '')
    : [];
  return (
    <CareEntrySheet open={Boolean(record)} onClose={onClose} title={title}>
      <dl className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
        {rows.map((f) => (
          <div key={f.label} className="grid gap-1 px-4 py-3 sm:grid-cols-3 sm:gap-4">
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{f.label}</dt>
            <dd className="whitespace-pre-line break-words text-sm text-navy-900 sm:col-span-2">{f.value}</dd>
          </div>
        ))}
      </dl>
    </CareEntrySheet>
  );
}
