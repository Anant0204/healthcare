import { apiGet, apiPost, setAccessToken } from './apiClient';

export async function login({ email, password }) {
  const res = await apiPost('/auth/login', { email, password }, { skipAuthRefresh: true });
  setAccessToken(res.data.accessToken);
  return res.data;
}

export async function loginDemo(role) {
  const res = await apiPost('/auth/demo-login', { role }, { skipAuthRefresh: true });
  setAccessToken(res.data.accessToken);
  return res.data;
}

export async function refreshSession() {
  const res = await apiPost('/auth/refresh', undefined, { skipAuthRefresh: true });
  setAccessToken(res.data.accessToken);
  return res.data;
}

export async function logout() {
  try {
    await apiPost('/auth/logout', undefined, { skipAuthRefresh: true });
  } finally {
    setAccessToken(null);
  }
}

export async function fetchCurrentUser() {
  const res = await apiGet('/auth/me');
  return res.data.user;
}

export async function changePassword(payload) {
  await apiPost('/auth/change-password', payload);
}
