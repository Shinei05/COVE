import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { User } from '../types/account';
import { api, token as tokenStore, ApiError, onSessionExpired } from '../lib/api';
import { clearAiChat } from '../lib/aiChatHistory';
import { useToast } from './ToastContext';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

export function initialsFrom(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');
}

/** Shape returned by the server for every user endpoint. */
interface ServerUser {
  id: string;
  name: string;
  email: string;
  timeZone: string;
  weekStartsOn: number;
  onboarded: boolean;
  emailVerified?: boolean;
  emailVerifiedAt?: string | null;
}

/** Map the server shape → frontend User (add derived avatarInitials). */
function toUser(s: ServerUser): User {
  return {
    id: s.id,
    name: s.name,
    email: s.email,
    avatarInitials: initialsFrom(s.name),
    timeZone: s.timeZone,
    weekStartsOn: s.weekStartsOn as 0 | 1,
    onboarded: s.onboarded,
    emailVerified: Boolean(s.emailVerified),
    emailVerifiedAt: s.emailVerifiedAt ?? null,
  };
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type AuthResult = { ok: true } | { ok: false; message: string };

interface SessionValue {
  user: User | null;
  /** True while the app is checking the stored JWT on first load. */
  loading: boolean;
  /** True while the guided tour should be shown — new accounts only. */
  needsOnboarding: boolean;
  signIn: (email: string, password: string) => Promise<AuthResult>;
  signUp: (name: string, email: string, password: string) => Promise<AuthResult>;
  signOut: () => Promise<void>;
  /** Revoke every session for this account (all devices), then sign out here. */
  signOutAll: () => Promise<AuthResult>;
  expireSession: (expectedToken?: string | null) => void;
  registerBeforeSignOut: (handler: () => Promise<void>) => () => void;
  completeOnboarding: () => Promise<void>;
  updateProfile: (
    patch: Partial<Pick<User, 'name' | 'email' | 'timeZone' | 'weekStartsOn'>>
  ) => Promise<AuthResult>;
  changePassword: (current: string, next: string) => Promise<AuthResult>;
  sendVerificationCode: () => Promise<{ ok: boolean; message: string; devCode?: string }>;
  verifyEmailCode: (code: string) => Promise<AuthResult>;
}

const SessionContext = createContext<SessionValue | null>(null);

// ---------------------------------------------------------------------------
// Provider
// ---------------------------------------------------------------------------

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const { success, error: toastError } = useToast();
  const beforeSignOut = useRef<(() => Promise<void>) | null>(null);
  const registerBeforeSignOut = useCallback((handler: () => Promise<void>) => {
    beforeSignOut.current = handler;
    return () => { if (beforeSignOut.current === handler) beforeSignOut.current = null; };
  }, []);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true); // true until first /auth/me resolves

  const expireSession = useCallback((expectedToken?: string | null) => {
    clearAiChat();
    if (expectedToken === undefined || tokenStore.get() === expectedToken) tokenStore.clear();
    setUser(null);
  }, []);

  useEffect(() => onSessionExpired(expireSession), [expireSession]);
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === 'cove_token' && event.newValue !== event.oldValue) expireSession(event.oldValue);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [expireSession]);

  // On mount: restore session from localStorage JWT
  useEffect(() => {
    const stored = tokenStore.get();
    if (!stored) {
      setLoading(false);
      return;
    }
    api
      .get<{ user: ServerUser }>('/auth/me')
      .then(({ user: u }) => { if (tokenStore.get() === stored) setUser(toUser(u)); })
      .catch(() => { if (tokenStore.get() === stored) { tokenStore.clear(); clearAiChat(); } })
      .finally(() => setLoading(false));
  }, []);

  // ── sign-in ──────────────────────────────────────────────────────────────

  const signIn = useCallback(async (email: string, password: string): Promise<AuthResult> => {
    try {
      const { token, user: u } = await api.post<{ token: string; user: ServerUser }>(
        '/auth/sign-in',
        { email, password }
      );
      tokenStore.set(token);
      setUser(toUser(u));
      return { ok: true };
    } catch (err) {
      const msg =
        err instanceof ApiError && err.code === 'INVALID_CREDENTIALS' ? 'Invalid credentials' :
        err instanceof ApiError ? err.issues?.[0]?.message ?? err.message : 'Unable to sign in. Please try again.';
      return { ok: false, message: msg };
    }
  }, []);

  // ── sign-up ──────────────────────────────────────────────────────────────

  const signUp = useCallback(
    async (name: string, email: string, password: string): Promise<AuthResult> => {
      try {
        const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
        const { token, user: u } = await api.post<{ token: string; user: ServerUser }>(
          '/auth/sign-up',
          { name, email, password, timeZone }
        );
        tokenStore.set(token);
        setUser(toUser(u));
        return { ok: true };
      } catch (err) {
        const msg =
          err instanceof ApiError ? err.issues?.[0]?.message ?? err.message : 'Unable to create your account. Please try again.';
        return { ok: false, message: msg };
      }
    },
    []
  );

  // ── sign-out ─────────────────────────────────────────────────────────────

  const signOut = useCallback(async () => {
    await beforeSignOut.current?.();
    clearAiChat();
    tokenStore.clear();
    setUser(null);
  }, []);

  // ── sign-out everywhere ─────────────────────────────────────────────────────────────

  const signOutAll = useCallback(async (): Promise<AuthResult> => {
    // Flush pending workspace writes while the token is still valid.
    await beforeSignOut.current?.();
    try {
      await api.post('/auth/sign-out-all');
    } catch (err) {
      if (!(err instanceof ApiError && err.code === 'TOKEN_EXPIRED')) {
        const msg = err instanceof ApiError ? err.message : 'Could not sign out of all devices.';
        toastError('Could not sign out everywhere', msg);
        return { ok: false, message: msg };
      }
    }
    clearAiChat();
    tokenStore.clear();
    setUser(null);
    return { ok: true };
  }, [toastError]);

  // ── complete onboarding ───────────────────────────────────────────────────

  const completeOnboarding = useCallback(async () => {
    try {
      const { user: u } = await api.post<{ user: ServerUser }>('/auth/complete-onboarding');
      setUser(toUser(u));
    } catch {
      // optimistic fallback — mark locally so the tour doesn't loop
      setUser((prev) => (prev ? { ...prev, onboarded: true } : prev));
    }
  }, []);

  // ── update profile ────────────────────────────────────────────────────────

  const updateProfile = useCallback(
    async (
      patch: Partial<Pick<User, 'name' | 'email' | 'timeZone' | 'weekStartsOn'>>
    ): Promise<AuthResult> => {
      try {
        const { user: u, token: fresh } = await api.patch<{ user: ServerUser; token?: string }>('/auth/profile', patch);
        // Email changes revoke all sessions server-side and return a new token.
        if (fresh) tokenStore.set(fresh);
        setUser(toUser(u));
        success('Profile saved');
        return { ok: true };
      } catch (err) {
        const msg =
          err instanceof ApiError ? err.message : 'Profile update failed. Please try again.';
        if (!(err instanceof ApiError && err.code === 'TOKEN_EXPIRED')) toastError('Could not save profile', msg);
        return { ok: false, message: msg };
      }
    },
    [success, toastError]
  );

  // ── change password ───────────────────────────────────────────────────────

  const changePassword = useCallback(
    async (current: string, next: string): Promise<AuthResult> => {
      try {
        const { token: fresh } = await api.post<{ token: string }>('/auth/change-password', {
          currentPassword: current,
          newPassword: next,
        });
        // Other sessions are now revoked; keep this one alive with the new token.
        tokenStore.set(fresh);
        success('Password updated');
        return { ok: true };
      } catch (err) {
        const msg =
          err instanceof ApiError ? err.message : 'Password change failed. Please try again.';
        if (!(err instanceof ApiError && err.code === 'TOKEN_EXPIRED')) toastError('Could not update password', msg);
        return { ok: false, message: msg };
      }
    },
    [success, toastError]
  );

  // ── email verification ────────────────────────────────────────────────────

  const sendVerificationCode = useCallback(async (): Promise<{ ok: boolean; message: string; devCode?: string }> => {
    try {
      const res = await api.post<{ message: string; alreadyVerified?: boolean; devCode?: string; user?: ServerUser }>(
        '/auth/send-verification'
      );
      if (res.alreadyVerified && res.user) {
        setUser(toUser(res.user));
      }
      return { ok: true, message: res.message, devCode: res.devCode };
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Unable to send verification code.';
      return { ok: false, message: msg };
    }
  }, []);

  const verifyEmailCode = useCallback(
    async (code: string): Promise<AuthResult> => {
      try {
        const res = await api.post<{ message: string; user: ServerUser }>('/auth/verify-email', { code });
        setUser(toUser(res.user));
        success('Email verified successfully');
        return { ok: true };
      } catch (err) {
        const msg = err instanceof ApiError ? err.message : 'Invalid or expired verification code.';
        return { ok: false, message: msg };
      }
    },
    [success]
  );

  // ── context value ─────────────────────────────────────────────────────────

  const value = useMemo<SessionValue>(
    () => ({
      user,
      loading,
      needsOnboarding: Boolean(user && !user.onboarded),
      signIn,
      signUp,
      signOut,
      signOutAll,
      expireSession,
      registerBeforeSignOut,
      completeOnboarding,
      updateProfile,
      changePassword,
      sendVerificationCode,
      verifyEmailCode,
    }),
    [
      user,
      loading,
      signIn,
      signUp,
      signOut,
      signOutAll,
      expireSession,
      registerBeforeSignOut,
      completeOnboarding,
      updateProfile,
      changePassword,
      sendVerificationCode,
      verifyEmailCode,
    ]
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession must be used inside SessionProvider');
  return ctx;
}
