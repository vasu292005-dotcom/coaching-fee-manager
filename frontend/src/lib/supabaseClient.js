import { createClient } from '@supabase/supabase-js';
import { env } from '../config/env';

/**
 * Reusable Supabase client configured strictly with public project URL and publishable key.
 * Returns null when Supabase environment variables are not configured yet.
 */
export const supabase = env.isSupabaseConfigured
  ? createClient(env.supabaseUrl, env.supabasePublishableKey, {
      auth: {
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true,
      },
    })
  : null;
