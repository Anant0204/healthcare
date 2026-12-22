import { apiDelete, apiGet, apiPatch, apiPost } from './apiClient';

export async function fetchRiskAssessments({
  page = 1,
  limit = 10,
  serviceUserId = '',
  status = '',
  riskLevel = '',
  reviewDueOnly = false,
  search = '',
} = {}) {
  const params = new URLSearchParams();
  params.set('page', String(page));
  params.set('limit', String(limit));
  if (serviceUserId) params.set('serviceUserId', serviceUserId);
  if (status) params.set('status', status);
  if (riskLevel) params.set('riskLevel', riskLevel);
  if (reviewDueOnly) params.set('reviewDueOnly', 'true');
  if (search.trim()) params.set('search', search.trim());

  const res = await apiGet(`/risk-assessments?${params.toString()}`);
  return res.data;
}

export async function fetchRiskOwners() {
  const res = await apiGet('/risk-assessments/owners');
  return res.data.owners;
}

export async function fetchRiskAssessmentById(id) {
  const res = await apiGet(`/risk-assessments/${id}`);
  return res.data.riskAssessment;
}

export async function createRiskAssessment(payload) {
  const res = await apiPost('/risk-assessments', payload);
  return res.data.riskAssessment;
}

export async function updateRiskAssessment(id, payload) {
  const res = await apiPatch(`/risk-assessments/${id}`, payload);
  return res.data.riskAssessment;
}

export async function addRiskControlAction(id, payload) {
  const res = await apiPost(`/risk-assessments/${id}/actions`, payload);
  return res.data.riskAssessment;
}

export async function updateRiskControlActionStatus(id, actionId, status) {
  const res = await apiPatch(`/risk-assessments/${id}/actions/${actionId}`, { status });
  return res.data.riskAssessment;
}

export async function updateRiskAssessmentStatus(id, status) {
  const res = await apiPatch(`/risk-assessments/${id}/status`, { status });
  return res.data.riskAssessment;
}

export async function deleteRiskAssessment(id) {
  const res = await apiDelete(`/risk-assessments/${id}`);
  return res.data;
}
