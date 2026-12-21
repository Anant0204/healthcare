import { apiGet, getAccessToken } from './apiClient';

function buildParams(filters = {}) {
  const params = new URLSearchParams();
  if (filters.page) params.set('page', String(filters.page));
  if (filters.limit) params.set('limit', String(filters.limit));
  if (filters.search?.trim()) params.set('search', filters.search.trim());
  if (filters.dateFrom) params.set('dateFrom', filters.dateFrom);
  if (filters.dateTo) params.set('dateTo', filters.dateTo);
  if (filters.status) params.set('status', filters.status);
  if (filters.category?.trim()) params.set('category', filters.category.trim());
  if (filters.staffId) params.set('staffId', filters.staffId);
  if (filters.serviceUserId) params.set('serviceUserId', filters.serviceUserId);
  if (filters.isPrn !== '' && filters.isPrn !== undefined && filters.isPrn !== null) {
    params.set('isPrn', String(filters.isPrn));
  }
  return params;
}

export async function fetchReportCatalog() {
  const res = await apiGet('/reports');
  return res.data.reports || [];
}

export async function fetchGeneratedReport(reportKey, filters = {}) {
  const params = buildParams(filters);
  const res = await apiGet(`/reports/run/${reportKey}?${params.toString()}`);
  return res.data;
}

export async function fetchFluidIntakeReport({ serviceUserId, from, to }) {
  const params = new URLSearchParams();
  if (serviceUserId) params.set('serviceUserId', serviceUserId);
  if (from) params.set('from', from);
  if (to) params.set('to', to);
  const res = await apiGet(`/reports/fluid-intake?${params.toString()}`);
  return res.data;
}

export async function downloadReportCsv(reportKey, filters = {}) {
  const params = buildParams(filters);
  const baseUrl = import.meta.env.VITE_API_BASE_URL || '/api';
  const token = getAccessToken();

  const res = await fetch(`${baseUrl}/reports/export/${reportKey}?${params.toString()}`, {
    method: 'GET',
    credentials: 'include',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });

  if (!res.ok) {
    const errPayload = await res.json().catch(() => null);
    throw new Error(errPayload?.error?.message || 'Unable to export report.');
  }

  const blob = await res.blob();
  const disposition = res.headers.get('Content-Disposition') || '';
  const match = disposition.match(/filename="([^"]+)"/);
  const filename = match ? match[1] : `${reportKey}.csv`;

  const url = window.URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.URL.revokeObjectURL(url);
}

