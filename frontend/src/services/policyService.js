import { apiDelete, apiGet, apiPatch, apiPost } from './apiClient';

export async function fetchPolicies({
  page = 1,
  limit = 10,
  status = '',
  category = '',
  excludeCategory = '',
  search = '',
} = {}) {
  const params = new URLSearchParams();
  params.set('page', String(page));
  params.set('limit', String(limit));
  if (status) params.set('status', status);
  if (category.trim()) params.set('category', category.trim());
  if (excludeCategory.trim()) params.set('excludeCategory', excludeCategory.trim());
  if (search.trim()) params.set('search', search.trim());

  const res = await apiGet(`/policies?${params.toString()}`);
  return res.data;
}

export async function fetchPolicyById(id) {
  const res = await apiGet(`/policies/${id}`);
  return res.data.policy;
}

export async function createPolicy(payload) {
  const res = await apiPost('/policies', payload);
  return res.data.policy;
}

export async function updatePolicy(id, payload) {
  const res = await apiPatch(`/policies/${id}`, payload);
  return res.data.policy;
}

export async function updatePolicyStatus(id, status) {
  const res = await apiPatch(`/policies/${id}/status`, { status });
  return res.data.policy;
}

export async function acknowledgePolicy(id, payload) {
  const res = await apiPost(`/policies/${id}/acknowledgements`, payload);
  return res.data.acknowledgement;
}

export async function deletePolicy(id) {
  const res = await apiDelete(`/policies/${id}`);
  return res.data;
}


export async function fetchPolicyReadStatus(id) {
  const res = await apiGet(`/policies/${id}/read-status`);
  return res.data;
}
