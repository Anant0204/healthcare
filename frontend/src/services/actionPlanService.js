import { apiDelete, apiGet, apiPatch, apiPost } from './apiClient';

export async function fetchActionPlans({
  page = 1,
  limit = 10,
  sourceModule = '',
  priority = '',
  status = '',
  ownerId = '',
  serviceUserId = '',
  search = '',
  sort = '',
} = {}) {
  const params = new URLSearchParams();
  params.set('page', String(page));
  params.set('limit', String(limit));
  if (sourceModule) params.set('sourceModule', sourceModule);
  if (priority) params.set('priority', priority);
  if (status) params.set('status', status);
  if (ownerId) params.set('ownerId', ownerId);
  if (serviceUserId) params.set('serviceUserId', serviceUserId);
  if (search.trim()) params.set('search', search.trim());
  if (sort) params.set('sort', sort);

  const res = await apiGet(`/action-plans?${params.toString()}`);
  return res.data;
}

export async function fetchActionPlanById(id) {
  const res = await apiGet(`/action-plans/${id}`);
  return res.data.actionPlan;
}

export async function createActionPlan(payload) {
  const res = await apiPost('/action-plans', payload);
  return res.data.actionPlan;
}

export async function updateActionPlan(id, payload) {
  const res = await apiPatch(`/action-plans/${id}`, payload);
  return res.data.actionPlan;
}

export async function deleteActionPlan(id) {
  const res = await apiDelete(`/action-plans/${id}`);
  return res.data;
}

