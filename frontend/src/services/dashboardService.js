import { apiGet } from './apiClient';

export async function fetchDashboardSummary() {
  const res = await apiGet('/dashboard/summary');
  return res.data;
}

