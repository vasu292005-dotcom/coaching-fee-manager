import { env } from '../config/env';
import { supabase } from '../lib/supabaseClient';
import { errorTracker } from './errorTracker';

const apiAuthHooks = {
  getAccessToken: null,
  onUnauthorized: null,
  onForbidden: null,
};

/**
 * Register auth hooks once from AuthProvider so every API call automatically
 * attaches the logged-in Supabase JWT and handles 401/403 responses uniformly.
 */
export function configureApiClient({ getAccessToken, onUnauthorized, onForbidden } = {}) {
  apiAuthHooks.getAccessToken = typeof getAccessToken === 'function' ? getAccessToken : null;
  apiAuthHooks.onUnauthorized = typeof onUnauthorized === 'function' ? onUnauthorized : null;
  apiAuthHooks.onForbidden = typeof onForbidden === 'function' ? onForbidden : null;
}

/**
 * Structured HTTP / network error raised by backend FastAPI calls.
 */
export class ApiError extends Error {
  constructor(
    message,
    { status = 0, code = 'API_ERROR', details = null, isNetworkError = false } = {},
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
    this.isNetworkError = isNetworkError;
  }
}

export function getApiBaseUrl() {
  return String(env.apiBaseUrl ?? '').trim().replace(/\/+$/, '');
}

function buildApiUrl(path, query = null) {
  const base = getApiBaseUrl();
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const originFallback =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'http://localhost';
  const url = base ? new URL(`${base}${cleanPath}`) : new URL(cleanPath, originFallback);

  if (query && typeof query === 'object') {
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '' && value !== 'all') {
        url.searchParams.set(key, String(value));
      }
    });
  }
  return base ? url.toString() : `${url.pathname}${url.search}`;
}

async function resolveAccessToken(explicitToken) {
  if (explicitToken) return explicitToken;

  if (supabase) {
    try {
      const { data } = await supabase.auth.getSession();
      if (data?.session?.access_token) {
        return data.session.access_token;
      }
    } catch {
      // Fallback to registered hook below
    }
  }

  if (apiAuthHooks.getAccessToken) {
    return apiAuthHooks.getAccessToken();
  }
  return null;
}

function extractErrorInfo(payload, status) {
  if (payload?.error?.message) {
    return {
      message: payload.error.message,
      code: payload.error.code || `HTTP_${status}`,
      details: payload.error.details || null,
    };
  }
  if (typeof payload?.detail === 'string') {
    return { message: payload.detail, code: `HTTP_${status}`, details: null };
  }
  if (Array.isArray(payload?.detail) && payload.detail.length > 0) {
    const first = payload.detail[0];
    return {
      message: first?.msg || `Validation error (${status}).`,
      code: 'VALIDATION_ERROR',
      details: payload.detail,
    };
  }
  if (status === 401) {
    return {
      message: 'Your session has expired or is unauthorized. Please sign in again.',
      code: 'UNAUTHORIZED',
      details: null,
    };
  }
  if (status === 403) {
    return {
      message: 'Access denied. Your account does not have permission for this action.',
      code: 'FORBIDDEN',
      details: null,
    };
  }
  return {
    message: `Backend request failed with status ${status}.`,
    code: `HTTP_${status}`,
    details: payload || null,
  };
}

/**
 * Perform an authenticated HTTP request against the FastAPI backend.
 * Automatically reads VITE_API_BASE_URL, attaches Supabase access token, and handles 401/403.
 */
export async function apiRequest(
  path,
  {
    method = 'GET',
    accessToken = null,
    query = null,
    body = undefined,
    isFormData = false,
    skipAuth = false,
    signal = undefined,
  } = {},
) {
  const headers = {
    Accept: 'application/json',
  };

  if (!skipAuth) {
    const token = await resolveAccessToken(accessToken);
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  if (body !== undefined && !isFormData) {
    headers['Content-Type'] = 'application/json';
  }

  let response;
  try {
    response = await fetch(buildApiUrl(path, query), {
      method,
      headers,
      signal,
      body: body === undefined ? undefined : isFormData ? body : JSON.stringify(body),
    });
  } catch (err) {
    throw new ApiError(
      'Unable to reach the FastAPI backend. Verify the server is running.',
      {
        status: 0,
        code: 'NETWORK_ERROR',
        details: err?.message || null,
        isNetworkError: true,
      },
    );
  }

  const contentType = response.headers.get('content-type') || '';
  const payload = contentType.includes('application/json')
    ? await response.json().catch(() => null)
    : null;

  if (!response.ok) {
    const info = extractErrorInfo(payload, response.status);
    const error = new ApiError(info.message, {
      status: response.status,
      code: info.code,
      details: info.details,
      isNetworkError: false,
    });

    if (response.status >= 500) {
      errorTracker.captureError(error, { source: `api:${method}:${path}` });
    }

    if (response.status === 401 && apiAuthHooks.onUnauthorized) {
      apiAuthHooks.onUnauthorized(error);
    } else if (response.status === 403 && apiAuthHooks.onForbidden) {
      apiAuthHooks.onForbidden(error);
    }

    throw error;
  }

  return payload;
}

export const apiClient = {
  request: apiRequest,
  get: (path, options = {}) => apiRequest(path, { ...options, method: 'GET' }),
  post: (path, body, options = {}) => apiRequest(path, { ...options, method: 'POST', body }),
  patch: (path, body, options = {}) => apiRequest(path, { ...options, method: 'PATCH', body }),
  delete: (path, options = {}) => apiRequest(path, { ...options, method: 'DELETE' }),
  postFormData: (path, formData, options = {}) =>
    apiRequest(path, { ...options, method: 'POST', body: formData, isFormData: true }),
};
