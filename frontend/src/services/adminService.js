import { apiGet, apiPatch, apiPost, apiPut } from './apiClient';

export async function fetchUsers() {
  const res = await apiGet('/users');
  return res.data.users;
}

export async function createUser(payload) {
  const res = await apiPost('/users', payload);
  return res.data.user;
}

export async function updateUser(id, payload) {
  const res = await apiPatch(`/users/${id}`, payload);
  return res.data.user;
}

export async function resetUserPassword(id, password) {
  await apiPost(`/users/${id}/reset-password`, { password });
}

export async function fetchRoles() {
  const res = await apiGet('/roles');
  return res.data.roles;
}

export async function fetchPermissions() {
  const res = await apiGet('/roles/permissions');
  return res.data.permissions;
}

export async function createRole(payload) {
  const res = await apiPost('/roles', payload);
  return res.data.role;
}

export async function updateRolePermissions(roleId, payload) {
  const res = await apiPut(`/roles/${roleId}/permissions`, payload);
  return res.data.role;
}

