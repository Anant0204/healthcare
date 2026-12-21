import { apiGet, apiPost } from './apiClient';

export async function fetchFinanceEntries(serviceUserId = '') {
  const params = new URLSearchParams();
  if (serviceUserId) params.set('serviceUserId', serviceUserId);
  const qs = params.toString();
  const res = await apiGet(`/finance${qs ? `?${qs}` : ''}`);
  return res.data;
}

export async function createFinanceEntry(payload) {
  const res = await apiPost('/finance', payload);
  return res.data.entry;
}
