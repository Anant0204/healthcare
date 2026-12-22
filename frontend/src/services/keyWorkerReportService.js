import { apiDelete, apiGet, apiPatch, apiPost } from './apiClient';

export async function fetchKeyWorkerReports({
  page = 1,
  limit = 20,
  serviceUserId = '',
  status = '',
  periodStart = '',
  periodEnd = '',
} = {}) {
  const params = new URLSearchParams();
  params.set('page', String(page));
  params.set('limit', String(limit));
  if (serviceUserId) params.set('serviceUserId', serviceUserId);
  if (status) params.set('status', status);
  if (periodStart) params.set('periodStart', periodStart);
  if (periodEnd) params.set('periodEnd', periodEnd);

  const res = await apiGet(`/key-worker-reports?${params.toString()}`);
  return res.data;
}

export async function fetchKeyWorkerReportById(id) {
  const res = await apiGet(`/key-worker-reports/${id}`);
  return res.data.report;
}

export async function createKeyWorkerReport(payload) {
  const res = await apiPost('/key-worker-reports', payload);
  return res.data.report;
}

export async function updateKeyWorkerReport(id, payload) {
  const res = await apiPatch(`/key-worker-reports/${id}`, payload);
  return res.data.report;
}

export async function submitKeyWorkerReport(id) {
  const res = await apiPost(`/key-worker-reports/${id}/submit`, {});
  return res.data.report;
}

export async function reviewKeyWorkerReport(id, payload) {
  const res = await apiPost(`/key-worker-reports/${id}/review`, payload);
  return res.data.report;
}

export async function deleteKeyWorkerReport(id) {
  const res = await apiDelete(`/key-worker-reports/${id}`);
  return res.data;
}
