import { apiRequest } from './apiClient';

export async function listAttachments(entityType, entityId) {
  const params = new URLSearchParams({ entityType, entityId });
  const data = await apiRequest(`/attachments?${params.toString()}`);
  return data?.attachments || [];
}

export async function uploadAttachment(formData) {
  const data = await apiRequest(
    '/attachments',
    {
      method: 'POST',
      body: formData,
    },
    { timeoutMs: 120000 }
  );
  return data?.attachment;
}

export async function getAttachmentUrl(id) {
  return apiRequest(`/attachments/${id}/url`);
}

export async function deleteAttachment(id) {
  return apiRequest(`/attachments/${id}`, {
    method: 'DELETE',
  });
}
