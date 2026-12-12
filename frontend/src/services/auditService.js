import { apiGet, apiPatch, apiPost } from './apiClient';

export async function fetchAudits({
  page = 1,
  limit = 10,
  status = '',
  auditorId = '',
  serviceUserId = '',
  search = '',
} = {}) {
  const params = new URLSearchParams();
  params.set('page', String(page));
  params.set('limit', String(limit));
  if (status) params.set('status', status);
  if (auditorId) params.set('auditorId', auditorId);
  if (serviceUserId) params.set('serviceUserId', serviceUserId);
  if (search.trim()) params.set('search', search.trim());

  const res = await apiGet(`/audits?${params.toString()}`);
  return res.data;
}

export async function fetchAuditById(id) {
  const res = await apiGet(`/audits/${id}`);
  return res.data.audit;
}

export async function createAudit(payload) {
  const res = await apiPost('/audits', payload);
  return res.data.audit;
}

export async function updateAudit(id, payload) {
  const res = await apiPatch(`/audits/${id}`, payload);
  return res.data.audit;
}

export async function addAuditFinding(auditId, payload) {
  const res = await apiPost(`/audits/${auditId}/findings`, payload);
  return res.data.finding;
}

export async function updateAuditFinding(auditId, findingId, payload) {
  const res = await apiPatch(`/audits/${auditId}/findings/${findingId}`, payload);
  return res.data.finding;
}

