import { env } from '../config/env';

/**
 * Authentication service abstraction.
 * In mock mode, validates against local user records; later connects to FastAPI / Supabase Auth.
 */
export const authService = {
  async login({ email, role }, users) {
    if (!env.useMockData) {
      throw new Error('Live backend authentication is not connected in this frontend phase.');
    }

    const normalizedEmail = String(email || '').trim().toLowerCase();
    const matched =
      users.find((u) => u.email.toLowerCase() === normalizedEmail) ||
      users.find((u) => u.role === (role || 'admin')) ||
      users[0];

    return {
      user: matched,
      token: `mock-jwt-${matched.id}`,
    };
  },
};
