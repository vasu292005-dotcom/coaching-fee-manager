import { env } from '../config/env';
import { MOCK_USERS } from '../data/mockUsers';
import { supabase } from '../lib/supabaseClient';

export const DEV_MOCK_OTP_CODE = '123456';
export const MIN_OTP_LENGTH = 6;
export const MAX_OTP_LENGTH = 8;

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

export function isValidEmail(email) {
  const clean = normalizeEmail(email);
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean);
}

/**
 * Deterministic UUID generator from email for local dev mock isolation.
 * Keeps Teacher A's sample dataset intact while giving every other email
 * a clean, isolated teacher UUID.
 */
export function buildMockTeacherId(email) {
  const clean = normalizeEmail(email);
  const preset = MOCK_USERS.find((u) => u.email.toLowerCase() === clean);
  if (preset) return preset.id;

  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < clean.length; i += 1) {
    const c = clean.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b) >>> 0;
  }
  const hex1 = h1.toString(16).padStart(8, '0');
  const hex2 = h2.toString(16).padStart(8, '0');
  return `${hex1}-${hex2.slice(0, 4)}-4${hex2.slice(5, 8)}-8${hex1.slice(0, 3)}-${hex1}${hex2.slice(0, 4)}`;
}

/**
 * Passwordless 6-digit email OTP authentication service.
 * Uses Supabase `signInWithOtp` + `verifyOtp` for both registration and login.
 */
export const authService = {
  async sendEmailOtp({ email, fullName = '' }) {
    const cleanEmail = normalizeEmail(email);
    if (!isValidEmail(cleanEmail)) {
      throw new Error('Enter a valid email address to receive your 6-digit OTP.');
    }

    if (supabase) {
      const cleanName = String(fullName || '').trim();
      const { error } = await supabase.auth.signInWithOtp({
        email: cleanEmail,
        options: {
          shouldCreateUser: true,
          data: cleanName ? { full_name: cleanName } : undefined,
        },
      });
      if (error) {
        throw new Error(error.message || 'Unable to send email OTP.');
      }
      return {
        email: cleanEmail,
        mode: 'supabase',
      };
    }

    if (!env.useMockData) {
      throw new Error('Supabase Auth is not configured for passwordless OTP sign-in.');
    }

    return {
      email: cleanEmail,
      mode: 'mock',
      devOtpHint: DEV_MOCK_OTP_CODE,
    };
  },

  async verifyEmailOtp({ email, otp, fullName = '' }) {
    const cleanEmail = normalizeEmail(email);
    const cleanOtp = String(otp || '').replace(/\s+/g, '');

    if (!isValidEmail(cleanEmail)) {
      throw new Error('Enter a valid email address.');
    }
    if (!/^\d{6,8}$/.test(cleanOtp)) {
      throw new Error('Enter the 6 to 8-digit numeric OTP sent to your email.');
    }

    if (supabase) {
      const { data, error } = await supabase.auth.verifyOtp({
        email: cleanEmail,
        token: cleanOtp,
        type: 'email',
      });
      if (error) {
        throw new Error(error.message || 'Invalid or expired OTP code.');
      }
      if (!data?.session || !data?.user) {
        throw new Error('OTP verified, but no active session was returned.');
      }
      return {
        session: data.session,
        authUser: data.user,
      };
    }

    if (!env.useMockData) {
      throw new Error('Supabase Auth is not configured.');
    }

    if (cleanOtp !== DEV_MOCK_OTP_CODE) {
      throw new Error(`Invalid OTP. In local dev mock mode, use ${DEV_MOCK_OTP_CODE}.`);
    }

    const preset = MOCK_USERS.find((u) => u.email.toLowerCase() === cleanEmail);
    const id = preset?.id || buildMockTeacherId(cleanEmail);
    const derivedName =
      String(fullName || '').trim() || preset?.name || cleanEmail.split('@')[0];

    const teacherUser = {
      id,
      email: cleanEmail,
      name: derivedName,
      role: 'teacher',
      isActive: true,
    };

    return {
      user: teacherUser,
      token: `mock-jwt-${id}`,
    };
  },
};
