import { useCallback, useEffect, useRef, useState } from 'react';
import { AuthContext } from './contextInstances';
import { env } from '../config/env';
import { MOCK_USERS } from '../data/mockUsers';
import { useToast } from '../hooks/useToast';
import { supabase } from '../lib/supabaseClient';
import { configureApiClient } from '../services/apiClient';
import { authService } from '../services/authService';

const AUTH_STORAGE_KEY = 'cfm_auth_user_v2';

async function fetchTrustedSupabaseProfile(authUser) {
  if (!supabase || !authUser) return null;

  const { data: profile, error } = await supabase
    .from('profiles')
    .select('id, full_name, role, is_active, can_record_payments, can_view_payments, coaching_centre_id')
    .eq('id', authUser.id)
    .single();

  if (error || !profile || !profile.is_active) {
    return null;
  }

  const role = profile.role === 'admin' ? 'admin' : 'teacher';
  return {
    id: profile.id,
    email: authUser.email,
    name: profile.full_name || authUser.email,
    role,
    coachingCentreId: profile.coaching_centre_id || null,
    designation: role === 'admin' ? 'Administrator' : 'Teacher',
    isActive: Boolean(profile.is_active),
    canRecordPayments: role === 'admin' ? true : Boolean(profile.can_record_payments),
    canViewPayments:
      role === 'admin' ? true : Boolean(profile.can_view_payments || profile.can_record_payments),
  };
}

export function AuthProvider({ children }) {
  const { addToast } = useToast();
  const [user, setUser] = useState(() => {
    if (env.isSupabaseConfigured) return null;
    try {
      const saved = localStorage.getItem(AUTH_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.isActive !== false && parsed.status !== 'inactive') {
          return parsed;
        }
      }
    } catch {
      // Ignore storage read failures
    }
    return null; // Unauthenticated by default until user signs in
  });

  const [authLoading, setAuthLoading] = useState(env.isSupabaseConfigured);
  const [accessToken, setAccessToken] = useState(() => {
    if (env.isSupabaseConfigured) return null;
    try {
      const saved = localStorage.getItem(AUTH_STORAGE_KEY);
      const parsed = saved ? JSON.parse(saved) : null;
      return parsed?.id ? `mock-jwt-${parsed.id}` : null;
    } catch {
      return null;
    }
  });
  const accessTokenRef = useRef(accessToken);
  const authNoticeAtRef = useRef(0);

  useEffect(() => {
    accessTokenRef.current = accessToken;
  }, [accessToken]);

  useEffect(() => {
    configureApiClient({
      getAccessToken: () => accessTokenRef.current,
      onUnauthorized: (err) => {
        const now = Date.now();
        if (now - authNoticeAtRef.current > 3000) {
          authNoticeAtRef.current = now;
          addToast({
            type: 'error',
            title: 'Session Expired (401)',
            message: err?.message || 'Please sign in again to continue.',
          });
        }
        if (supabase) {
          supabase.auth.signOut().catch(() => {});
        }
        setUser(null);
        setAccessToken(null);
      },
      onForbidden: (err) => {
        const now = Date.now();
        if (now - authNoticeAtRef.current > 3000) {
          authNoticeAtRef.current = now;
          addToast({
            type: 'error',
            title: 'Permission Denied (403)',
            message: err?.message || 'Your role is not authorized for this action.',
          });
        }
      },
    });
  }, [addToast]);

  useEffect(() => {
    if (!supabase) return undefined;

    let mounted = true;

    const syncSession = async (session) => {
      if (!session?.user) {
        if (mounted) {
          setUser(null);
          setAccessToken(null);
          setAuthLoading(false);
        }
        return;
      }

      const trustedProfile = await fetchTrustedSupabaseProfile(session.user);
      if (!trustedProfile) {
        await supabase.auth.signOut();
        if (mounted) {
          setUser(null);
          setAccessToken(null);
          setAuthLoading(false);
        }
        return;
      }

      if (mounted) {
        setUser(trustedProfile);
        setAccessToken(session.access_token);
        setAuthLoading(false);
      }
    };

    supabase.auth.getSession().then(({ data }) => {
      syncSession(data?.session || null);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      syncSession(session);
    });

    return () => {
      mounted = false;
      listener?.subscription?.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (env.isSupabaseConfigured) return;
    try {
      if (user) {
        localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(user));
      } else {
        localStorage.removeItem(AUTH_STORAGE_KEY);
      }
    } catch {
      // Ignore storage write failures
    }
  }, [user]);

  const login = useCallback(async ({ email, password, role }, users = MOCK_USERS) => {
    if (supabase) {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: String(email || '').trim(),
        password,
      });
      if (error) throw new Error(error.message);
      const trustedProfile = await fetchTrustedSupabaseProfile(data.user);
      if (!trustedProfile) {
        await supabase.auth.signOut();
        throw new Error('Your staff account is inactive or missing an assigned role.');
      }
      setUser(trustedProfile);
      setAccessToken(data.session?.access_token || null);
      return trustedProfile;
    }

    const result = await authService.login({ email, role }, users);
    if (result.user.status === 'inactive' || result.user.isActive === false) {
      throw new Error('This staff account has been deactivated by the administrator.');
    }
    setUser(result.user);
    setAccessToken(result.token);
    return result.user;
  }, []);

  const logout = useCallback(async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    setUser(null);
    setAccessToken(null);
  }, []);

  const switchDemoUser = useCallback((targetUser) => {
    if (env.isSupabaseConfigured) return;
    if (!targetUser || targetUser.status === 'inactive' || targetUser.isActive === false) return;
    setUser(targetUser);
    setAccessToken(`mock-jwt-${targetUser.id}`);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        accessToken,
        authLoading,
        isAuthenticated: Boolean(user),
        login,
        logout,
        switchDemoUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
