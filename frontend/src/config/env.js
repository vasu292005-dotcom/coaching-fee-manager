/**
 * Centralized environment variable access.
 * Only public VITE_* values are read here; private secrets stay on FastAPI.
 */
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabasePublishableKey =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  '';

const isProduction = Boolean(import.meta.env.PROD);

export const env = {
  appName: import.meta.env.VITE_APP_NAME || 'Coaching Fee Manager',
  centreName: import.meta.env.VITE_CENTRE_NAME || 'Coaching Fee Manager',
  academicSession: import.meta.env.VITE_ACADEMIC_SESSION || '2026-27',
  useMockData: !isProduction && import.meta.env.VITE_USE_MOCK_DATA !== 'false',
  apiBaseUrl: (import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000').replace(/\/+$/, ''),
  supabaseUrl,
  supabasePublishableKey,
  isSupabaseConfigured: Boolean(supabaseUrl && supabasePublishableKey),
  isProduction,
};
