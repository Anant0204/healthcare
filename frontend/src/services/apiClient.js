const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

let inMemoryAccessToken = null;
let refreshPromise = null;
let onUnauthorizedCallback = null;

export function setAccessToken(token) {
  inMemoryAccessToken = token || null;
}

export function getAccessToken() {
  return inMemoryAccessToken;
}

export function setOnUnauthorized(callback) {
  onUnauthorizedCallback = callback;
}

async function performRefresh() {
  if (!refreshPromise) {
    refreshPromise = fetch(`${API_BASE_URL}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
      headers: { Accept: 'application/json' },
    })
      .then(async (res) => {
        const payload = await res.json().catch(() => null);
        if (!res.ok || !payload?.data?.accessToken) {
          setAccessToken(null);
          throw new Error(payload?.error?.message || 'Session expired');
        }
        setAccessToken(payload.data.accessToken);
        return payload.data;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

export async function apiRequest(path, options = {}, { skipAuthRefresh = false } = {}) {
  const headers = {
    Accept: 'application/json',
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...(options.headers || {}),
  };

  if (inMemoryAccessToken && !headers.Authorization) {
    headers.Authorization = `Bearer ${inMemoryAccessToken}`;
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
    credentials: 'include',
  });

  const data = await response.json().catch(() => null);

  if (
    response.status === 401 &&
    !skipAuthRefresh &&
    data?.error?.code === 'TOKEN_EXPIRED'
  ) {
    try {
      await performRefresh();
      return apiRequest(path, options, { skipAuthRefresh: true });
    } catch {
      if (onUnauthorizedCallback) {
        onUnauthorizedCallback();
      }
      throw new Error('Your session has expired. Please sign in again.');
    }
  }

  if (!response.ok) {
    const error = new Error(
      data?.error?.message || `Request failed with status ${response.status}`
    );
    error.status = response.status;
    error.code = data?.error?.code;
    error.details = data?.error?.details;
    throw error;
  }

  return data;
}

export function apiGet(path, opts) {
  return apiRequest(path, { method: 'GET' }, opts);
}

export function apiPost(path, body, opts) {
  return apiRequest(
    path,
    { method: 'POST', body: body ? JSON.stringify(body) : undefined },
    opts
  );
}

export function apiPatch(path, body, opts) {
  return apiRequest(
    path,
    { method: 'PATCH', body: body ? JSON.stringify(body) : undefined },
    opts
  );
}

export function apiPut(path, body, opts) {
  return apiRequest(
    path,
    { method: 'PUT', body: body ? JSON.stringify(body) : undefined },
    opts
  );
}
