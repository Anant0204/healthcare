import { apiDelete, apiGet, apiPatch, apiPost } from './apiClient';

export async function fetchServiceUsers({ page = 1, limit = 10, search = '', status = '' } = {}) {
  const params = new URLSearchParams();
  params.set('page', String(page));
  params.set('limit', String(limit));
  if (search.trim()) params.set('search', search.trim());
  if (status) params.set('status', status);

  const res = await apiGet(`/service-users?${params.toString()}`);
  return res.data;
}

export async function fetchServiceUserById(id) {
  const res = await apiGet(`/service-users/${id}`);
  return res.data.serviceUser;
}

export async function createServiceUser(payload) {
  const res = await apiPost('/service-users', payload);
  return res.data.serviceUser;
}

export async function updateServiceUser(id, payload) {
  const res = await apiPatch(`/service-users/${id}`, payload);
  return res.data.serviceUser;
}

export async function updateServiceUserStatus(id, status) {
  const res = await apiPatch(`/service-users/${id}/status`, { status });
  return res.data.serviceUser;
}

export async function fetchServiceUserOverview(id) {
  const res = await apiGet(`/service-users/${id}/overview`);
  return res.data;
}

export async function fetchServiceUserDiagnoses(id) {
  const res = await apiGet(`/service-users/${id}/diagnoses`);
  return res.data.items;
}

export async function createServiceUserDiagnosis(id, payload) {
  const res = await apiPost(`/service-users/${id}/diagnoses`, payload);
  return res.data.diagnosis;
}

export async function updateServiceUserDiagnosis(id, diagnosisId, payload) {
  const res = await apiPatch(`/service-users/${id}/diagnoses/${diagnosisId}`, payload);
  return res.data.diagnosis;
}

export async function archiveServiceUserDiagnosis(id, diagnosisId) {
  const res = await apiDelete(`/service-users/${id}/diagnoses/${diagnosisId}`);
  return res.data.diagnosis;
}

