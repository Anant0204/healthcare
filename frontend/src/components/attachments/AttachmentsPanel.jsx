import React, { useCallback, useEffect, useState } from 'react';
import {
  ExternalLink,
  File,
  FileText,
  Image as ImageIcon,
  Loader2,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { FormField } from '@/components/forms/FormField';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import {
  deleteAttachment,
  getAttachmentUrl,
  listAttachments,
  uploadAttachment,
} from '@/services/attachmentService';

const ACCEPT_MAP = {
  images: '.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp',
  documents: '.pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  all: '.jpg,.jpeg,.png,.webp,.pdf,.docx,image/jpeg,image/png,image/webp,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

const DEFAULT_CATEGORIES = [
  { value: 'GENERAL', label: 'General' },
  { value: 'EVIDENCE', label: 'Evidence' },
  { value: 'PHOTO', label: 'Photo' },
  { value: 'CERTIFICATE', label: 'Certificate' },
  { value: 'POLICY_DOCUMENT', label: 'Policy Document' },
];

function formatBytes(bytes) {
  if (!bytes && bytes !== 0) return '--';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getFileIcon(mimeType) {
  if (mimeType?.startsWith('image/')) {
    return <ImageIcon className="h-4 w-4 text-teal-700 shrink-0" aria-hidden="true" />;
  }
  if (mimeType === 'application/pdf') {
    return <FileText className="h-4 w-4 text-navy-700 shrink-0" aria-hidden="true" />;
  }
  return <File className="h-4 w-4 text-slate-600 shrink-0" aria-hidden="true" />;
}

export function AttachmentsPanel({
  entityType,
  entityId,
  title = 'Documents',
  canEdit = false,
  accept = 'all',
  categories = DEFAULT_CATEGORIES,
  defaultCategory,
  onlyCategories,
  excludeCategories,
}) {
  const [items, setItems] = useState([]);
  const [thumbs, setThumbs] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [storageDisabled, setStorageDisabled] = useState(false);

  const [showForm, setShowForm] = useState(false);
  const [file, setFile] = useState(null);
  const [docTitle, setDocTitle] = useState('');
  const [category, setCategory] = useState(defaultCategory || categories[0]?.value || 'GENERAL');
  const [uploading, setUploading] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [openingId, setOpeningId] = useState('');

  const load = useCallback(async () => {
    if (!entityId) return;
    setLoading(true);
    setError('');
    try {
      const all = await listAttachments(entityType, entityId);
      const list = (all || []).filter(
        (item) =>
          (!onlyCategories || onlyCategories.includes(item.category)) &&
          (!excludeCategories || !excludeCategories.includes(item.category))
      );
      setItems(list);
      const imageItems = list.filter((item) => item.mimeType?.startsWith('image/'));
      if (imageItems.length > 0) {
        const entries = await Promise.all(
          imageItems.map(async (item) => {
            try {
              const res = await getAttachmentUrl(item.id);
              return [item.id, res?.url || ''];
            } catch {
              return [item.id, ''];
            }
          })
        );
        setThumbs(Object.fromEntries(entries));
      } else {
        setThumbs({});
      }
    } catch (err) {
      if (err?.code === 'STORAGE_NOT_CONFIGURED') {
        setStorageDisabled(true);
      } else {
        setError(err?.message || 'Unable to load attachments.');
      }
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entityType, entityId, onlyCategories?.join(','), excludeCategories?.join(',')]);

  useEffect(() => {
    load();
  }, [load]);

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file) {
      setError('Please select a file to upload.');
      return;
    }
    setUploading(true);
    setError('');
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('entityType', entityType);
      formData.append('entityId', entityId);
      formData.append('category', category);
      formData.append('title', (docTitle || file.name).trim());

      await uploadAttachment(formData);
      setFile(null);
      setDocTitle('');
      setShowForm(false);
      await load();
    } catch (err) {
      if (err?.code === 'STORAGE_NOT_CONFIGURED') {
        setStorageDisabled(true);
        setShowForm(false);
      } else {
        setError(err?.message || 'File upload failed.');
      }
    } finally {
      setUploading(false);
    }
  };

  const handleView = async (item) => {
    setOpeningId(item.id);
    setError('');
    // Open the tab now, while the click still counts as a user action;
    // Safari (iPhone/iPad) blocks window.open called after an await.
    const tab = window.open('', '_blank');
    try {
      const res = await getAttachmentUrl(item.id);
      if (!res?.url) throw new Error('Unable to open file.');
      if (tab) {
        tab.opener = null;
        tab.location.href = res.url;
      } else {
        window.open(res.url, '_blank', 'noopener,noreferrer');
      }
    } catch (err) {
      tab?.close();
      if (err?.code === 'STORAGE_NOT_CONFIGURED') {
        setStorageDisabled(true);
      } else {
        setError(err?.message || 'Unable to open file.');
      }
    } finally {
      setOpeningId('');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError('');
    try {
      await deleteAttachment(deleteTarget.id);
      setDeleteTarget(null);
      await load();
    } catch (err) {
      setDeleteTarget(null);
      setError(err?.message || 'Unable to delete attachment.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0">
        <div>
          <CardTitle>{title}</CardTitle>
          <CardDescription>
            {accept === 'images'
              ? 'JPG, PNG, or WEBP images (max 10 MB).'
              : accept === 'documents'
                ? 'PDF or DOCX documents (max 10 MB).'
                : 'JPG, PNG, WEBP, PDF, or DOCX files (max 10 MB).'}
          </CardDescription>
        </div>
        {canEdit && !storageDisabled && (
          <Button
            type="button"
            size="sm"
            className="min-h-[44px]"
            onClick={() => {
              setError('');
              setShowForm((prev) => !prev);
            }}
          >
            <Plus className="h-4 w-4" />
            <span>Upload</span>
          </Button>
        )}
      </CardHeader>

      <CardContent className="space-y-4">
        {storageDisabled && (
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600">
            File uploads are not set up yet.
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        {showForm && canEdit && !storageDisabled && (
          <form
            onSubmit={handleUpload}
            className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 space-y-3"
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <FormField id={`att-file-${entityType}-${entityId}`} label="File" required>
                <Input
                  id={`att-file-${entityType}-${entityId}`}
                  type="file"
                  accept={ACCEPT_MAP[accept] || ACCEPT_MAP.all}
                  onChange={(e) => {
                    const selected = e.target.files?.[0] || null;
                    setFile(selected);
                    if (selected && !docTitle) {
                      setDocTitle(selected.name.replace(/\.[^/.]+$/, ''));
                    }
                  }}
                  disabled={uploading}
                />
              </FormField>
              <FormField id={`att-title-${entityType}-${entityId}`} label="Title" required>
                <Input
                  id={`att-title-${entityType}-${entityId}`}
                  value={docTitle}
                  onChange={(e) => setDocTitle(e.target.value)}
                  placeholder="Enter file title"
                  disabled={uploading}
                  required
                />
              </FormField>
              <FormField id={`att-cat-${entityType}-${entityId}`} label="Category">
                <Select
                  id={`att-cat-${entityType}-${entityId}`}
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  disabled={uploading}
                >
                  {categories.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </Select>
              </FormField>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowForm(false)}
                disabled={uploading}
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={uploading}>
                {uploading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Uploading...</span>
                  </>
                ) : (
                  <>
                    <Upload className="h-4 w-4" />
                    <span>Upload File</span>
                  </>
                )}
              </Button>
            </div>
          </form>
        )}

        {loading ? (
          <div className="h-20 animate-pulse rounded-lg bg-slate-100" />
        ) : items.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/70 p-5 text-center text-sm text-slate-600">
            No files uploaded yet.
          </div>
        ) : (
          <div className="space-y-2.5">
            {items.map((item) => (
              <div
                key={item.id}
                className="flex flex-col gap-3 rounded-lg border border-slate-200 p-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-3 min-w-0">
                  {item.mimeType?.startsWith('image/') && thumbs[item.id] ? (
                    <img
                      src={thumbs[item.id]}
                      alt={item.title}
                      className="h-12 w-12 rounded-md border border-slate-200 object-cover shrink-0"
                    />
                  ) : (
                    <div className="flex h-10 w-10 items-center justify-center rounded-md bg-slate-100 shrink-0">
                      {getFileIcon(item.mimeType)}
                    </div>
                  )}
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-medium text-navy-900">{item.title}</p>
                      <Badge variant="neutral">{item.category.replaceAll('_', ' ')}</Badge>
                    </div>
                    <p className="text-xs text-slate-500 break-words">
                      {item.uploadedBy
                        ? `${item.uploadedBy.firstName} ${item.uploadedBy.lastName}`
                        : 'Staff'}{' '}
                      · {new Date(item.createdAt).toLocaleDateString()} · {formatBytes(item.sizeBytes)}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleView(item)}
                    disabled={openingId === item.id}
                  >
                    {openingId === item.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <ExternalLink className="h-3.5 w-3.5" />
                    )}
                    <span>View</span>
                  </Button>
                  {canEdit && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="text-red-600 hover:bg-red-50 hover:text-red-700"
                      onClick={() => setDeleteTarget(item)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Delete</span>
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove File"
        description={`Remove "${deleteTarget?.title || ''}" from this record?`}
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </Card>
  );
}
