import { env } from './env';

const FLAGS_STORAGE_KEY = 'cfm_feature_flags_v1';
const FLAGS_CHANGE_EVENT = 'cfm:feature-flags-changed';

export const FEATURE_FLAG_DEFINITIONS = [
  {
    key: 'aiScreenshotIntake',
    label: 'WhatsApp AI Receipt Extraction',
    description: 'Enable Gemini / mock extraction & 3D sample deck on the Add Payment screen.',
    defaultEnabled: import.meta.env.VITE_FLAG_AI_EXTRACTION !== 'false',
  },
  {
    key: 'visualDuplicateGuard',
    label: 'Perceptual Duplicate Screenshot Guard',
    description: 'Compute multi-crop visual hashes to block re-submitted or re-captured screenshots.',
    defaultEnabled: import.meta.env.VITE_FLAG_DUPLICATE_GUARD !== 'false',
  },
  {
    key: 'darkModeWipe',
    label: 'Dark Mode Wipe Transition',
    description: 'Enable circular radial wipe theme switcher in the header and login bar.',
    defaultEnabled: import.meta.env.VITE_FLAG_DARK_MODE_WIPE !== 'false',
  },
  {
    key: 'csvExports',
    label: 'Financial CSV Exports',
    description: 'Enable one-click CSV report downloads across Pending Fees & Financial Reports.',
    defaultEnabled: import.meta.env.VITE_FLAG_CSV_EXPORTS !== 'false',
  },
  {
    key: 'errorTelemetry',
    label: 'Client Error Telemetry Log',
    description: 'Capture sanitized runtime & 5xx API diagnostics for troubleshooting.',
    defaultEnabled: import.meta.env.VITE_FLAG_ERROR_TELEMETRY !== 'false',
  },
];

export function getFeatureFlagDefaults() {
  return Object.fromEntries(FEATURE_FLAG_DEFINITIONS.map((f) => [f.key, Boolean(f.defaultEnabled)]));
}

export function readFeatureFlags() {
  const defaults = getFeatureFlagDefaults();
  if (typeof window === 'undefined') return defaults;
  try {
    const raw = window.localStorage.getItem(FLAGS_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return defaults;
    const merged = { ...defaults };
    Object.keys(defaults).forEach((k) => {
      if (typeof parsed[k] === 'boolean') merged[k] = parsed[k];
    });
    return merged;
  } catch {
    return defaults;
  }
}

export function isFeatureEnabled(flagKey) {
  return Boolean(readFeatureFlags()[flagKey]);
}

export function updateFeatureFlags(patch) {
  const next = { ...readFeatureFlags(), ...patch };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(FLAGS_STORAGE_KEY, JSON.stringify(next));
      window.dispatchEvent(new CustomEvent(FLAGS_CHANGE_EVENT, { detail: next }));
    } catch {
      // Ignore storage errors
    }
  }
  return next;
}

export function resetFeatureFlags() {
  const defaults = getFeatureFlagDefaults();
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(FLAGS_STORAGE_KEY);
      window.dispatchEvent(new CustomEvent(FLAGS_CHANGE_EVENT, { detail: defaults }));
    } catch {
      // Ignore storage errors
    }
  }
  return defaults;
}

export { FLAGS_CHANGE_EVENT };
export const FEATURE_ENVIRONMENT = env.appEnv;
