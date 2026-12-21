import { apiRequest } from './apiClient';

// The API wraps every payload as { success, data: { ... } }.

export async function listAttachments(entityType, entityId) {
  const params = new URLSearchParams({ entityType, entityId });
  const res = await apiRequest(`/attachments?${params.toString()}`);
  return res?.data?.attachments || [];
}

export async function uploadAttachment(formData) {
  const res = await apiRequest(
    '/attachments',
    {
      method: 'POST',
      body: formData,
    },
    { timeoutMs: 120000 }
  );
  return res?.data?.attachment;
}

// Returns { url, expiresAt }: a short-lived signed link.
export async function getAttachmentUrl(id) {
  const res = await apiRequest(`/attachments/${id}/url`);
  return res?.data || {};
}

export async function deleteAttachment(id) {
  const res = await apiRequest(`/attachments/${id}`, {
    method: 'DELETE',
  });
  return res?.data?.attachment;
}

export async function getProfilePhotos(entityType, ids) {
  if (!ids?.length) return {};
  const params = new URLSearchParams({
    entityType,
    ids: ids.slice(0, 50).join(','),
  });
  const res = await apiRequest(`/attachments/profile-photos?${params.toString()}`);
  return res?.data?.photos || {};
}
