import { apiDelete, apiGet, apiPatch, apiPost } from './apiClient';

export async function fetchComplianceRecords({
  page = 1,
  limit = 10,
  scope = '',
  status = '',
  staffId = '',
  serviceUserId = '',
  category = '',
  meetingGroup = '',
  other = false,
  search = '',
} = {}) {
  const params = new URLSearchParams();
  params.set('page', String(page));
  params.set('limit', String(limit));
  if (scope) params.set('scope', scope);
  if (status) params.set('status', status);
  if (staffId) params.set('staffId', staffId);
  if (serviceUserId) params.set('serviceUserId', serviceUserId);
  if (category) params.set('category', category);
  if (meetingGroup) params.set('meetingGroup', meetingGroup);
  if (other) params.set('other', 'true');
  if (search.trim()) params.set('search', search.trim());

  const res = await apiGet(`/compliance?${params.toString()}`);
  return res.data;
}

export async function fetchComplianceById(id) {
  const res = await apiGet(`/compliance/${id}`);
  return res.data.complianceRecord;
}

export async function createComplianceRecord(payload) {
  const res = await apiPost('/compliance', payload);
  return res.data.complianceRecord;
}

export async function updateComplianceRecord(id, payload) {
  const res = await apiPatch(`/compliance/${id}`, payload);
  return res.data.complianceRecord;
}

export async function deleteComplianceRecord(id) {
  const res = await apiDelete(`/compliance/${id}`);
  return res.data;
}

