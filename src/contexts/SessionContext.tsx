import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { User } from '../types/account';
import { api, token as tokenStore, ApiError } from '../lib/api';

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
  signOut: () => void;
  completeOnboarding: () => Promise<void>;
  updateProfile: (
    patch: Partial<Pick<User, 'name' | 'email' | 'timeZone' | 'weekStartsOn'>>
  ) => Promise<AuthResult>;
  changePassword: (current: string, next: string) => Promise<AuthResult>;
}

const SessionContext = createContext<SessionValue | null>(null);

// ---------------------------------------------------------------------------
// Provider
// ---------------------------------------------------------------------------

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true); // true until first /auth/me resolves

  // On mount: restore session from localStorage JWT
  useEffect(() => {
    const stored = tokenStore.get();
    if (!stored) {
      setLoading(false);
      return;
    }
    api
      .get<{ user: ServerUser }>('/auth/me')
      .then(({ user: u }) => setUser(toUser(u)))
      .catch(() => tokenStore.clear()) // expired / invalid — clear it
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
        err instanceof ApiError ? err.message : 'Sign-in failed. Please try again.';
      return { ok: false, message: msg };
    }
  }, []);

  // ── sign-up ──────────────────────────────────────────────────────────────

  const signUp = useCallback(
    async (name: string, email: string, password: string): Promise<AuthResult> => {
      try {
        const { token, user: u } = await api.post<{ token: string; user: ServerUser }>(
          '/auth/sign-up',
          { name, email, password }
        );
        tokenStore.set(token);
        setUser(toUser(u));
        return { ok: true };
      } catch (err) {
        const msg =
          err instanceof ApiError ? err.message : 'Sign-up failed. Please try again.';
        return { ok: false, message: msg };
      }
    },
    []
  );

  // ── sign-out ─────────────────────────────────────────────────────────────

  const signOut = useCallback(() => {
    tokenStore.clear();
    setUser(null);
  }, []);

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
        const { user: u } = await api.patch<{ user: ServerUser }>('/auth/profile', patch);
        setUser(toUser(u));
        return { ok: true };
      } catch (err) {
        const msg =
          err instanceof ApiError ? err.message : 'Profile update failed. Please try again.';
        return { ok: false, message: msg };
      }
    },
    []
  );

  // ── change password ───────────────────────────────────────────────────────

  const changePassword = useCallback(
    async (current: string, next: string): Promise<AuthResult> => {
      try {
        await api.post('/auth/change-password', {
          currentPassword: current,
          newPassword: next,
        });
        return { ok: true };
      } catch (err) {
        const msg =
          err instanceof ApiError ? err.message : 'Password change failed. Please try again.';
        return { ok: false, message: msg };
      }
    },
    []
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
      completeOnboarding,
      updateProfile,
      changePassword,
    }),
    [user, loading, signIn, signUp, signOut, completeOnboarding, updateProfile, changePassword]
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession must be used inside SessionProvider');
  return ctx;
}