import { useCallback, useEffect, useRef, useState } from 'react';
import { AuthContext } from './contextInstances';
import { env } from '../config/env';
import { useToast } from '../hooks/useToast';
import { supabase } from '../lib/supabaseClient';
import { apiClient, configureApiClient } from '../services/apiClient';
import { authService } from '../services/authService';

const AUTH_STORAGE_KEY = 'cfm_teacher_auth_v3';

/**
 * Fetches (or provisions on first OTP login) the logged-in teacher's profile.
 * Never reads client metadata to assign roles; every verified user is a teacher.
 */
async function resolveSupabaseTeacherProfile(authUser, explicitAccessToken = null) {
  if (!supabase || !authUser) return null;

  const fallbackName =
    String(authUser.user_metadata?.full_name || '').trim() ||
    String(authUser.email || 'Teacher').split('@')[0];

  const { data: existing, error } = await supabase
    .from('profiles')
    .select('id, email, full_name, role, is_active')
    .eq('id', authUser.id)
    .maybeSingle();

  let avatarPath = null;
  let avatarUrl = null;
  if (explicitAccessToken) {
    try {
      const profileRes = await apiClient.get('/api/auth/me', {
        accessToken: explicitAccessToken,
      });
      avatarPath = profileRes?.avatar_path || null;
      avatarUrl = profileRes?.avatar_url || null;
    } catch {
      // Avatar column / API optional until migration 010 is applied
    }
  }

  if (!error && existing) {
    if (existing.is_active === false) {
      return null;
    }
    return {
      id: existing.id,
      email: existing.email || authUser.email,
      name: existing.full_name || fallbackName,
      role: 'teacher',
      isActive: true,
      avatarPath,
      avatarUrl,
    };
  }

  return {
    id: authUser.id,
    email: authUser.email,
    name: fallbackName,
    role: 'teacher',
    isActive: true,
    avatarPath,
    avatarUrl,
  };
}

export function AuthProvider({ children }) {
  const { addToast } = useToast();

  const [user, setUser] = useState(() => {
    if (env.isSupabaseConfigured || !env.useMockData) return null;
    try {
      const saved = localStorage.getItem(AUTH_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.id && parsed.isActive !== false) {
          return { ...parsed, role: 'teacher' };
        }
      }
    } catch {
      // Ignore storage read failures
    }
    return null;
  });

  const [authLoading, setAuthLoading] = useState(env.isSupabaseConfigured);
  const [accessToken, setAccessToken] = useState(() => {
    if (env.isSupabaseConfigured || !env.useMockData) return null;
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
      onUnauthorized: async (err) => {
        // Avoid kicking a freshly OTP-verified teacher back to /login if Supabase
        // itself confirms their session is still valid (e.g. backend JWT config mismatch).
        if (supabase) {
          try {
            const { data, error } = await supabase.auth.getUser();
            if (!error && data?.user) {
              const now = Date.now();
              if (now - authNoticeAtRef.current > 3000) {
                authNoticeAtRef.current = now;
                addToast({
                  type: 'error',
                  title: 'Backend Auth Error (401)',
                  message:
                    err?.message ||
                    'Your login is valid, but the API rejected the token. Check Vercel Supabase env vars.',
                });
              }
              return;
            }
          } catch {
            // Proceed to sign out if Supabase session check fails
          }
        }

        const now = Date.now();
        if (now - authNoticeAtRef.current > 3000) {
          authNoticeAtRef.current = now;
          addToast({
            type: 'error',
            title: 'Session Expired (401)',
            message: err?.message || 'Please verify your email OTP again to continue.',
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
            title: 'Access Denied (403)',
            message: err?.message || 'You do not have access to this teacher resource.',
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

      const teacherProfile = await resolveSupabaseTeacherProfile(
        session.user,
        session.access_token,
      );
      if (!teacherProfile) {
        await supabase.auth.signOut();
        if (mounted) {
          setUser(null);
          setAccessToken(null);
          setAuthLoading(false);
        }
        return;
      }

      if (mounted) {
        setUser(teacherProfile);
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
    if (env.isSupabaseConfigured || !env.useMockData) return;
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

  const sendOtp = useCallback(async ({ email, fullName = '' }) => {
    return authService.sendEmailOtp({ email, fullName });
  }, []);

  const verifyOtp = useCallback(async ({ email, otp, fullName = '' }) => {
    const result = await authService.verifyEmailOtp({ email, otp, fullName });

    if (supabase) {
      const teacherProfile = await resolveSupabaseTeacherProfile(
        result.authUser,
        result.session?.access_token || null,
      );
      if (!teacherProfile) {
        await supabase.auth.signOut();
        throw new Error('Unable to load your teacher profile.');
      }
      setUser(teacherProfile);
      setAccessToken(result.session.access_token);
      return teacherProfile;
    }

    setUser(result.user);
    setAccessToken(result.token);
    return result.user;
  }, []);

  const updateProfileName = useCallback(
    async (fullName) => {
      const cleanName = String(fullName || '').trim();
      if (cleanName.length < 2) {
        throw new Error('Display name must be at least 2 characters.');
      }

      if (supabase && user?.id) {
        const { error } = await supabase
          .from('profiles')
          .update({ full_name: cleanName })
          .eq('id', user.id);
        if (error) throw new Error(error.message);
      } else if (accessToken || !env.useMockData) {
        try {
          await apiClient.patch('/api/auth/me', { full_name: cleanName });
        } catch (err) {
          if (!env.useMockData || !err?.isNetworkError) throw err;
        }
      }

      setUser((prev) => (prev ? { ...prev, name: cleanName } : prev));
    },
    [user, accessToken],
  );

  const uploadAvatar = useCallback(
    async (file) => {
      if (!file) throw new Error('Select an image file first.');
      if (accessToken || env.isSupabaseConfigured || !env.useMockData) {
        try {
          const formData = new FormData();
          formData.append('file', file);
          const updated = await apiClient.postFormData('/api/auth/me/avatar', formData, {
            accessToken,
          });
          setUser((prev) =>
            prev
              ? {
                  ...prev,
                  avatarPath: updated?.avatar_path || null,
                  avatarUrl: updated?.avatar_url || null,
                }
              : prev,
          );
          return updated;
        } catch (err) {
          if (!env.useMockData || !err?.isNetworkError) throw err;
        }
      }

      // Offline mock mode fallback: store local data URL scoped strictly to this user
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read cropped avatar.'));
        reader.readAsDataURL(file);
      });
      setUser((prev) =>
        prev
          ? {
              ...prev,
              avatarPath: `${prev.id}/avatar/local-mock.webp`,
              avatarUrl: dataUrl,
            }
          : prev,
      );
      return { avatar_url: dataUrl };
    },
    [accessToken],
  );

  const removeAvatar = useCallback(async () => {
    if (accessToken || env.isSupabaseConfigured || !env.useMockData) {
      try {
        await apiClient.delete('/api/auth/me/avatar', { accessToken });
      } catch (err) {
        if (!env.useMockData || !err?.isNetworkError) throw err;
      }
    }
    setUser((prev) => (prev ? { ...prev, avatarPath: null, avatarUrl: null } : prev));
  }, [accessToken]);

  const logout = useCallback(async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    setUser(null);
    setAccessToken(null);
    try {
      localStorage.removeItem(AUTH_STORAGE_KEY);
    } catch {
      // Ignore
    }
  }, []);

  const deleteAccountData = useCallback(async () => {
    const teacherId = user?.id;
    if (accessToken || env.isSupabaseConfigured || !env.useMockData) {
      try {
        await apiClient.delete('/api/auth/me/data', { accessToken });
      } catch (err) {
        if (!env.useMockData || !err?.isNetworkError) {
          throw err;
        }
      }
    }

    if (supabase && teacherId) {
      for (const table of [
        'payment_allocations',
        'payments',
        'fee_dues',
        'uploads',
        'schedules',
        'students',
        'batches',
      ]) {
        await supabase.from(table).delete().eq('owner_id', teacherId).then(() => {});
      }
    }

    try {
      if (teacherId) {
        localStorage.removeItem(`cfm_teacher_workspace_v8_${teacherId}`);
      }
      localStorage.removeItem('cfm_cookie_consent_v1');
    } catch {
      // Ignore storage cleanup errors
    }

    await logout();
  }, [user, accessToken, logout]);

  return (
    <AuthContext.Provider
      value={{
        user,
        accessToken,
        authLoading,
        isAuthenticated: Boolean(user),
        sendOtp,
        verifyOtp,
        updateProfileName,
        uploadAvatar,
        removeAvatar,
        logout,
        deleteAccountData,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
