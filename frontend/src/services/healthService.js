import { apiGet } from './apiClient';

export async function fetchHealthStatus() {
  return apiGet('/health');
}

