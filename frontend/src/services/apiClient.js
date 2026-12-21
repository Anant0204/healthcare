const API_BASE_URL = import.meta.env?.VITE_API_BASE_URL || '/api';
const DEFAULT_REQUEST_TIMEOUT_MS = 30000;

function fieldLabelFromPath(path) {
  const last = String(Array.isArray(path) ? path[path.length - 1] ?? '' : path ?? '')
    .split('.')
    .pop();
  if (!last || /^\d+$/.test(last)) return '';
  const words = last.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Turns Zod's default wording (no field name) into a message that names the field. */
function humanizeValidationMessage(message, path) {
  const label = fieldLabelFromPath(path);
  if (!label) return message;
  let m = message.match(/^String must contain at most (\d+) character\(s\)$/);
  if (m) return `${label} must be ${m[1]} characters or less.`;
  m = message.match(/^String must contain at least (\d+) character\(s\)$/);
  if (m) return `${label} must be at least ${m[1]} characters.`;
  if (message === 'Required') return `${label} is required.`;
  if (/^(Expected |Invalid |Number must be )/.test(message)) return `${label}: ${message}`;
  return message;
}

export function formatApiErrorMessage(data, status) {
  if (
    data?.error?.code === 'VALIDATION_ERROR' &&
    Array.isArray(data?.error?.details) &&
    data.error.details.length > 0
  ) {
    const messages = [];
    for (const item of data.error.details) {
      const raw = typeof item?.message === 'string' ? item.message.trim() : '';
      const msg = raw ? humanizeValidationMessage(raw, item?.path) : '';
      if (msg && !messages.includes(msg)) {
        messages.push(msg);
        if (messages.length === 3) break;
      }
    }
    if (messages.length > 0) {
      return messages.join(' ');
    }
  }
  return data?.error?.message || `Request failed with status ${status}`;
}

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

async function fetchWithTimeout(url, options = {}, timeoutMs = DEFAULT_REQUEST_TIMEOUT_MS) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  const externalSignal = options.signal;

  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', () => controller.abort(), { once: true });
    }
  }

  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
    });
  } catch (err) {
    if (err?.name === 'AbortError' && !externalSignal?.aborted) {
      throw new Error('Request timed out. Please check that the backend server is running.');
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Refresh tokens are single-use and shared by all tabs through the cookie. Two tabs refreshing at
 * the same moment would look like token reuse and end the session, so they take turns.
 */
function withRefreshLock(callback) {
  return navigator.locks ? navigator.locks.request('auth-refresh', callback) : callback();
}

async function performRefresh() {
  if (!refreshPromise) {
    refreshPromise = withRefreshLock(() => fetchWithTimeout(`${API_BASE_URL}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
      headers: { Accept: 'application/json' },
    }))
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

/**
 * Shared, de-duplicated refresh. Use this instead of calling /auth/refresh directly: two refreshes
 * with the same single-use cookie (e.g. React StrictMode running an effect twice, or a page reload
 * racing a 401 retry) would be treated as token reuse and end the session.
 */
export function refreshAccessToken() {
  return performRefresh();
}

export async function apiRequest(
  path,
  options = {},
  { skipAuthRefresh = false, timeoutMs = DEFAULT_REQUEST_TIMEOUT_MS } = {}
) {
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  const headers = {
    Accept: 'application/json',
    ...(options.body && !isFormData ? { 'Content-Type': 'application/json' } : {}),
    ...(options.headers || {}),
  };

  const hadAccessToken = Boolean(inMemoryAccessToken);
  if (hadAccessToken && !headers.Authorization) {
    headers.Authorization = `Bearer ${inMemoryAccessToken}`;
  }

  const response = await fetchWithTimeout(
    `${API_BASE_URL}${path}`,
    {
      ...options,
      headers,
      credentials: 'include',
    },
    timeoutMs
  );

  const data = await response.json().catch(() => null);

  if (response.status === 401 && !skipAuthRefresh) {
    if (data?.error?.code === 'TOKEN_EXPIRED') {
      try {
        await performRefresh();
        return apiRequest(path, options, { skipAuthRefresh: true, timeoutMs });
      } catch {
        setAccessToken(null);
        if (onUnauthorizedCallback) {
          onUnauthorizedCallback();
        }
        throw new Error('Your session has expired. Please sign in again.');
      }
    }

    if (hadAccessToken) {
      setAccessToken(null);
      if (onUnauthorizedCallback) {
        onUnauthorizedCallback();
      }
    }
  }

  // The login was deactivated while in use: end the session instead of failing on every page.
  if (response.status === 403 && data?.error?.code === 'ACCOUNT_DISABLED' && hadAccessToken) {
    setAccessToken(null);
    if (onUnauthorizedCallback) {
      onUnauthorizedCallback();
    }
  }

  if (!response.ok) {
    const error = new Error(formatApiErrorMessage(data, response.status));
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

export function apiDelete(path, opts) {
  return apiRequest(path, { method: 'DELETE' }, opts);
}
