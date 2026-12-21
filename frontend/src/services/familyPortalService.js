import { apiGet, apiPatch, apiPost, apiPut, apiRequest } from './apiClient';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';
let familyAccessToken = null;

export function setFamilyAccessToken(token) {
  familyAccessToken = token || null;
}

// Family refresh tokens are single-use. Two refreshes at once (React StrictMode running an effect
// twice, a reload racing a 401 retry, or two tabs) look like token reuse and end the session, so all
// callers share one in-flight refresh and tabs take turns.
let familyRefreshPromise = null;
function sharedFamilyRefresh() {
  if (!familyRefreshPromise) {
    const run = async () => {
      const res = await fetch(`${API_BASE_URL}/family/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: { Accept: 'application/json' },
      });
      const payload = await res.json().catch(() => null);
      if (!res.ok || !payload?.data?.accessToken) {
        const err = new Error(payload?.error?.message || `Request failed (${res.status})`);
        err.status = res.status;
        err.code = payload?.error?.code;
        throw err;
      }
      setFamilyAccessToken(payload.data.accessToken);
      return payload.data;
    };
    familyRefreshPromise = (navigator.locks ? navigator.locks.request('family-auth-refresh', run) : run())
      .finally(() => {
        familyRefreshPromise = null;
      });
  }
  return familyRefreshPromise;
}

export async function familyRequest(path, options = {}) {
  const headers = {
    Accept: 'application/json',
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...(options.headers || {}),
  };
  if (familyAccessToken) {
    headers.Authorization = `Bearer ${familyAccessToken}`;
  }

  let response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
    credentials: 'include',
  });
  let data = await response.json().catch(() => null);

  if (response.status === 401 && data?.error?.code === 'TOKEN_EXPIRED') {
    const refreshData = await sharedFamilyRefresh().catch(() => null);
    if (refreshData?.accessToken) {
      headers.Authorization = `Bearer ${refreshData.accessToken}`;
      response = await fetch(`${API_BASE_URL}${path}`, { ...options, headers, credentials: 'include' });
      data = await response.json().catch(() => null);
    }
  }

  if (!response.ok) {
    const err = new Error(data?.error?.message || `Request failed (${response.status})`);
    err.status = response.status;
    err.code = data?.error?.code;
    throw err;
  }
  return data;
}

export async function familyLogin(body) {
  const res = await familyRequest('/family/auth/login', { method: 'POST', body: JSON.stringify(body) });
  setFamilyAccessToken(res.data.accessToken);
  return res.data;
}

export async function familyDemoLogin() {
  const res = await familyRequest('/family/auth/demo-login', { method: 'POST' });
  setFamilyAccessToken(res.data.accessToken);
  return res.data;
}

export async function familyAcceptInvite(body) {
  const res = await familyRequest('/family/auth/accept-invite', { method: 'POST', body: JSON.stringify(body) });
  setFamilyAccessToken(res.data.accessToken);
  return res.data;
}

export const familyResetPassword = (body) =>
  familyRequest('/family/auth/reset-password', { method: 'POST', body: JSON.stringify(body) });

export async function familyRefresh() {
  return sharedFamilyRefresh();
}

export async function familyLogout() {
  try {
    await familyRequest('/family/auth/logout', { method: 'POST' });
  } finally {
    setFamilyAccessToken(null);
  }
}

export const fetchFamilyDemoStatus = () => familyRequest('/family/demo-status');
export const fetchFamilyDashboard = async () => (await familyRequest('/family/dashboard')).data;
export const updateFamilyProfile = (body) => familyRequest('/family/profile', { method: 'PATCH', body: JSON.stringify(body) });
export const fetchFamilyNotifications = () => familyRequest('/family/notifications');
export const markFamilyNotificationRead = (id) => familyRequest(`/family/notifications/${id}/read`, { method: 'PATCH' });
export const fetchFamilyCareUpdates = (suId) => familyRequest(`/family/service-users/${suId}/care-updates`);
export const fetchFamilyCarePlans = (suId) => familyRequest(`/family/service-users/${suId}/care-plans`);
export const fetchFamilyAppointments = (suId) => familyRequest(`/family/service-users/${suId}/appointments`);
export const fetchFamilyActivities = (suId) => familyRequest(`/family/service-users/${suId}/activities`);
export const fetchFamilyDocuments = (suId) => familyRequest(`/family/service-users/${suId}/documents`);
export const fetchFamilyDocumentUrl = (suId, docId) =>
  familyRequest(`/family/service-users/${suId}/documents/${docId}/url`);
export const fetchFamilyConversations = (suId) => familyRequest(`/family/service-users/${suId}/conversations`);
export const createFamilyConversation = (suId, body) =>
  familyRequest(`/family/service-users/${suId}/conversations`, { method: 'POST', body: JSON.stringify(body) });
export const fetchFamilyMessages = (suId, convId) =>
  familyRequest(`/family/service-users/${suId}/conversations/${convId}/messages`);
export const sendFamilyMessage = (suId, convId, body) =>
  familyRequest(`/family/service-users/${suId}/conversations/${convId}/messages`, { method: 'POST', body: JSON.stringify(body) });
export const fetchFamilyFeedback = (suId) => familyRequest(`/family/service-users/${suId}/feedback`);
export const createFamilyFeedback = (suId, body) =>
  familyRequest(`/family/service-users/${suId}/feedback`, { method: 'POST', body: JSON.stringify(body) });
export const fetchFamilyConcerns = (suId) => familyRequest(`/family/service-users/${suId}/concerns`);
export const createFamilyConcern = (suId, body) =>
  familyRequest(`/family/service-users/${suId}/concerns`, { method: 'POST', body: JSON.stringify(body) });

// Staff-side Family Governance APIs (uses Staff apiClient)
export const staffFetchAllFamilyLinks = (params = {}) => {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && String(v).trim() !== '') sp.set(k, String(v).trim());
  });
  const qs = sp.toString();
  return apiGet(`/staff/family/links${qs ? `?${qs}` : ''}`);
};
export const staffFetchFamilyLinks = (suId) => apiGet(`/staff/family/service-users/${suId}/links`);
export const staffCreateFamilyLink = (suId, body) => apiPost(`/staff/family/service-users/${suId}/links`, body);
export const staffResendFamilyInvite = (linkId) => apiPost(`/staff/family/links/${linkId}/resend-invite`);
export const staffCreateFamilyResetLink = (linkId) => apiPost(`/staff/family/links/${linkId}/reset-link`);
export const staffRecordConsent = (linkId, body) => apiPost(`/staff/family/links/${linkId}/consent`, body);
export const staffUpdatePermissions = (linkId, permissions) => apiPut(`/staff/family/links/${linkId}/permissions`, { permissions });
export const staffCreateCareUpdate = (suId, body) => apiPost(`/staff/family/service-users/${suId}/care-updates`, body);
export const staffCreateCarePlanShare = (suId, body) => apiPost(`/staff/family/service-users/${suId}/care-plan-shares`, body);
export const staffFetchFamilyInbox = () => apiGet('/staff/family/conversations');
export const staffFetchConversation = (convId) => apiGet(`/staff/family/conversations/${convId}`);
export const staffReplyConversation = (convId, body) => apiPost(`/staff/family/conversations/${convId}/messages`, body);
export const staffFetchFamilyFeedback = () => apiGet('/staff/family/feedback');
export const staffRespondFamilyFeedback = (id, body) => apiPatch(`/staff/family/feedback/${id}`, body);
export const staffListFamilyDocuments = (suId) => apiGet(`/staff/family/service-users/${suId}/documents`);
export const staffUploadFamilyDocument = (suId, formData) =>
  apiRequest(
    `/staff/family/service-users/${suId}/documents`,
    { method: 'POST', body: formData },
    { timeoutMs: 120000 }
  );
export const staffPublishFamilyDocument = (id) => apiPatch(`/staff/family/documents/${id}/publish`);
export const staffWithdrawFamilyDocument = (id) => apiPatch(`/staff/family/documents/${id}/withdraw`);
export const staffGetFamilyDocumentUrl = (id) => apiGet(`/staff/family/documents/${id}/url`);
