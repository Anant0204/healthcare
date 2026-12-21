import React from 'react';
import { FileText, Image as ImageIcon, Paperclip, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { FormField } from '@/components/forms/FormField';
import { uploadAttachment } from '@/services/attachmentService';

const ACCEPT_MAP = {
  images: '.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp',
  documents: '.pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  all: '.jpg,.jpeg,.png,.webp,.pdf,.docx,image/jpeg,image/png,image/webp,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

export async function uploadPendingFiles({
  files,
  entityType,
  entityId,
  category = 'GENERAL',
  titlePrefix,
}) {
  if (!files?.length || !entityId) {
    return { ok: true, error: null };
  }

  for (const file of files) {
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('entityType', entityType);
      formData.append('entityId', entityId);
      formData.append('category', category);
      formData.append(
        'title',
        titlePrefix ? `${titlePrefix}` : file.name.replace(/\.[^/.]+$/, '') || 'Attachment'
      );
      await uploadAttachment(formData);
    } catch (err) {
      return {
        ok: false,
        error: err?.message || 'Upload failed.',
      };
    }
  }

  return { ok: true, error: null };
}

export function PendingFilePicker({
  id = 'pending-files',
  label = 'Attach file',
  accept = 'all',
  multiple = false,
  maxFiles = 5,
  files = [],
  onChange,
  disabled = false,
  required = false,
  error = '',
  helperText,
}) {
  const handleSelect = (e) => {
    const picked = Array.from(e.target.files || []);
    e.target.value = '';
    if (!picked.length) return;

    if (!multiple) {
      onChange([picked[0]]);
      return;
    }

    const merged = [...files, ...picked].slice(0, maxFiles);
    onChange(merged);
  };

  const removeAt = (idx) => {
    onChange(files.filter((_, i) => i !== idx));
  };

  return (
    <FormField id={id} label={label} required={required} error={error}>
      <div className="space-y-2">
        <Input
          id={id}
          type="file"
          accept={ACCEPT_MAP[accept] || ACCEPT_MAP.all}
          multiple={multiple}
          onChange={handleSelect}
          disabled={disabled || (multiple && files.length >= maxFiles)}
        />
        {helperText && <p className="text-xs text-slate-500">{helperText}</p>}

        {files.length > 0 && (
          <div className="space-y-1.5">
            {files.map((file, idx) => (
              <div
                key={`${file.name}-${file.size}-${idx}`}
                className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  {file.type?.startsWith('image/') ? (
                    <ImageIcon className="h-3.5 w-3.5 text-teal-700 shrink-0" aria-hidden="true" />
                  ) : file.type === 'application/pdf' ? (
                    <FileText className="h-3.5 w-3.5 text-navy-700 shrink-0" aria-hidden="true" />
                  ) : (
                    <Paperclip className="h-3.5 w-3.5 text-slate-600 shrink-0" aria-hidden="true" />
                  )}
                  <span className="truncate font-medium text-navy-900">{file.name}</span>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-6 w-6 p-0 text-slate-500 hover:text-red-600"
                  onClick={() => removeAt(idx)}
                  disabled={disabled}
                  aria-label={`Remove ${file.name}`}
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>
    </FormField>
  );
}
