import { apiDelete, apiGet, apiPatch, apiPost } from './apiClient';

export async function fetchStaffList({
  page = 1,
  limit = 10,
  search = '',
  employmentStatus = '',
  department = '',
} = {}) {
  const params = new URLSearchParams();
  params.set('page', String(page));
  params.set('limit', String(limit));
  if (search.trim()) params.set('search', search.trim());
  if (employmentStatus) params.set('employmentStatus', employmentStatus);
  if (department.trim()) params.set('department', department.trim());

  const res = await apiGet(`/staff?${params.toString()}`);
  return res.data;
}

export async function fetchStaffById(id) {
  const res = await apiGet(`/staff/${id}`);
  return res.data.staff;
}

export async function fetchLinkableUsers() {
  const res = await apiGet('/staff/users/linkable');
  return res.data.users;
}

export async function createStaffProfile(payload) {
  const res = await apiPost('/staff', payload);
  return res.data.staff;
}

export async function updateStaffProfile(id, payload) {
  const res = await apiPatch(`/staff/${id}`, payload);
  return res.data.staff;
}

export async function createStaffDocument(staffId, payload) {
  const res = await apiPost(`/staff/${staffId}/documents`, payload);
  return res.data.document;
}

export async function updateStaffDocument(staffId, docId, payload) {
  const res = await apiPatch(`/staff/${staffId}/documents/${docId}`, payload);
  return res.data.document;
}

export async function deleteStaffDocument(staffId, docId) {
  const res = await apiDelete(`/staff/${staffId}/documents/${docId}`);
  return res.data;
}

export async function deleteStaffProfile(id) {
  const res = await apiDelete(`/staff/${id}`);
  return res.data;
}

