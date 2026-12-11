import { apiGet, apiPatch, apiPost } from './apiClient';

export async function fetchAssignableWorkers() {
  const res = await apiGet('/assignments/workers');
  return res.data.workers;
}

export async function fetchAssignmentsForServiceUser(serviceUserId) {
  const res = await apiGet(`/assignments?serviceUserId=${encodeURIComponent(serviceUserId)}`);
  return res.data.assignments;
}

export async function createAssignment({ serviceUserId, userId }) {
  const res = await apiPost('/assignments', { serviceUserId, userId });
  return res.data.assignment;
}

export async function revokeAssignment(id) {
  const res = await apiPatch(`/assignments/${id}/revoke`);
  return res.data.assignment;
}

