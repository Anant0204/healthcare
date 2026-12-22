import { apiDelete, apiGet, apiPatch, apiPost } from './apiClient';

export async function fetchSupervisions({
  page = 1,
  limit = 20,
  staffProfileId = '',
  sessionType = '',
  status = '',
  overdue = false,
} = {}) {
  const params = new URLSearchParams();
  params.set('page', String(page));
  params.set('limit', String(limit));
  if (staffProfileId) params.set('staffProfileId', staffProfileId);
  if (sessionType) params.set('sessionType', sessionType);
  if (status) params.set('status', status);
  if (overdue) params.set('overdue', 'true');

  const res = await apiGet(`/supervisions?${params.toString()}`);
  return res.data;
}

export async function fetchMySupervisions() {
  const res = await apiGet('/supervisions/my');
  return res.data;
}

export async function fetchSupervisionById(id) {
  const res = await apiGet(`/supervisions/${id}`);
  return res.data.supervision;
}

export async function createSupervision(payload) {
  const res = await apiPost('/supervisions', payload);
  return res.data.supervision;
}

export async function updateSupervision(id, payload) {
  const res = await apiPatch(`/supervisions/${id}`, payload);
  return res.data.supervision;
}

export async function submitSupervision(id) {
  const res = await apiPost(`/supervisions/${id}/submit`, {});
  return res.data.supervision;
}

export async function acknowledgeSupervision(id, payload) {
  const res = await apiPost(`/supervisions/${id}/acknowledge`, payload);
  return res.data.supervision;
}

export async function deleteSupervision(id) {
  const res = await apiDelete(`/supervisions/${id}`);
  return res.data;
}
