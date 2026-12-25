import { env } from '../config/env';

const MAX_STORED_ERRORS = 25;
const STORAGE_KEY = 'cfm_client_error_log_v1';
let handlersInstalled = false;

function readStoredErrors() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeStoredErrors(entries) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries.slice(0, MAX_STORED_ERRORS)));
  } catch {
    // Ignore storage quota restrictions
  }
}

function sanitizeMessage(msg) {
  return String(msg || 'Unknown error')
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[redacted-email]')
    .slice(0, 300);
}

/**
 * Lightweight client-side error tracking service with PII-redacted ring buffer
 * and optional external webhook / Sentry DSN forwarding via VITE_ERROR_TRACKING_DSN.
 */
export const errorTracker = {
  captureError(error, context = {}) {
    const entry = {
      id: `err-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      environment: env.appEnv,
      route: typeof window !== 'undefined' ? window.location.pathname : '',
      name: error?.name || 'Error',
      message: sanitizeMessage(error?.message || error),
      source: context.source || 'runtime',
      status: error?.status ?? null,
    };

    if (typeof window !== 'undefined') {
      const current = readStoredErrors();
      writeStoredErrors([entry, ...current]);
    }

    if (env.errorTrackingDsn && typeof fetch === 'function') {
      try {
        fetch(env.errorTrackingDsn, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          keepalive: true,
          body: JSON.stringify(entry),
        }).catch(() => {});
      } catch {
        // Never allow telemetry failure to disrupt UI
      }
    }

    return entry;
  },

  getRecentErrors() {
    if (typeof window === 'undefined') return [];
    return readStoredErrors();
  },

  clearErrors() {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  },

  installGlobalHandlers() {
    if (handlersInstalled || typeof window === 'undefined') return;
    handlersInstalled = true;

    window.addEventListener('error', (event) => {
      if (event?.error || event?.message) {
        this.captureError(event.error || new Error(event.message), { source: 'window.onerror' });
      }
    });

    window.addEventListener('unhandledrejection', (event) => {
      const reason = event?.reason;
      this.captureError(
        reason instanceof Error ? reason : new Error(String(reason || 'Unhandled rejection')),
        { source: 'unhandledrejection' },
      );
    });
  },
};
