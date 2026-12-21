import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  getAttachmentUrl,
  listAttachments,
  uploadAttachment,
} from '@/services/attachmentService';

const SIZE_CLASSES = {
  sm: 'h-10 w-10 text-xs',
  md: 'h-14 w-14 text-sm',
  lg: 'h-16 w-16 text-base',
};

function getInitials(name) {
  if (!name) return '?';
  const parts = String(name).trim().split(/\s+/);
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
}

export function ProfilePhoto({
  entityType,
  entityId,
  name,
  size = 'lg',
  canEdit = false,
}) {
  const [photoUrl, setPhotoUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [storageDisabled, setStorageDisabled] = useState(false);
  const [error, setError] = useState('');
  const inputRef = useRef(null);

  const loadPhoto = useCallback(async () => {
    if (!entityId) return;
    try {
      const items = await listAttachments(entityType, entityId);
      const newest = items.find((item) => item.category === 'PROFILE_PHOTO');
      if (newest) {
        const res = await getAttachmentUrl(newest.id);
        setPhotoUrl(res?.url || '');
      } else {
        setPhotoUrl('');
      }
    } catch (err) {
      if (err?.code === 'STORAGE_NOT_CONFIGURED') {
        setStorageDisabled(true);
      }
    }
  }, [entityType, entityId]);

  useEffect(() => {
    loadPhoto();
  }, [loadPhoto]);

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploading(true);
    setError('');
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('entityType', entityType);
      formData.append('entityId', entityId);
      formData.append('category', 'PROFILE_PHOTO');
      formData.append('title', `${name || 'Profile'} Photo`);
      await uploadAttachment(formData);
      await loadPhoto();
    } catch (err) {
      if (err?.code === 'STORAGE_NOT_CONFIGURED') {
        setStorageDisabled(true);
      } else {
        setError(err?.message || 'Unable to upload photo.');
      }
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="flex items-center gap-3">
      {photoUrl ? (
        <img
          src={photoUrl}
          alt={name || 'Profile photo'}
          className={`${SIZE_CLASSES[size] || SIZE_CLASSES.lg} rounded-full border border-slate-200 object-cover shrink-0`}
        />
      ) : (
        <div
          className={`${SIZE_CLASSES[size] || SIZE_CLASSES.lg} flex items-center justify-center rounded-full bg-navy-900 font-semibold text-white shrink-0`}
          aria-label={name || 'Profile initials'}
        >
          {getInitials(name)}
        </div>
      )}

      {canEdit && !storageDisabled && (
        <div className="space-y-1">
          <input
            ref={inputRef}
            type="file"
            accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={handleFileChange}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
          >
            {uploading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Camera className="h-3.5 w-3.5" />
            )}
            <span>{uploading ? 'Uploading...' : 'Change photo'}</span>
          </Button>
          {error && <p className="text-xs text-red-600">{error}</p>}
        </div>
      )}
    </div>
  );
}
