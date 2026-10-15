import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import * as SecureStore from 'expo-secure-store';
import { apiRequest, ApiError, type CoveUser } from '@/lib/api';
import { revokeRemoteNotifications } from '@/lib/push-device';
import { clearPhoneNotifications } from '@/lib/reminders';

const TOKEN_KEY = 'cove_mobile_token';
type Session = {
  user: CoveUser | null;
  token: string | null;
  loading: boolean;
  restoreError: string | null;
  retryRestore: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, password: string) => Promise<void>;
  completeOnboarding: () => Promise<void>;
  signOut: () => Promise<void>;
  /** Revoke every session for this account on all devices, then sign out here. */
  signOutAll: () => Promise<void>;
  /** Clear the session after a 401. Pass the token that failed so stale requests can't sign out a newer session. */
  expire: (failedToken?: string | null) => Promise<void>;
  updateProfile: (patch: Partial<Pick<CoveUser, 'name' | 'email' | 'timeZone' | 'weekStartsOn'>>) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  reloadUser: () => Promise<void>;
};

const SessionContext = createContext<Session | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<CoveUser | null>(null);
  const [token, setTokenState] = useState<string | null>(null);
  const tokenRef = useRef<string | null>(null);
  const setToken = useCallback((value: string | null) => { tokenRef.current = value; setTokenState(value); }, []);
  const [loading, setLoading] = useState(true);
  const [restoreError, setRestoreError] = useState<string | null>(null);

  const retryRestore = useCallback(async () => {
    setLoading(true);
    setRestoreError(null);
    try {
      const saved = await SecureStore.getItemAsync(TOKEN_KEY);
      if (!saved) return;
      const result = await apiRequest<{ user: CoveUser }>('/auth/me', 'GET', undefined, saved);
      setToken(saved);
      setUser(result.user);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        await SecureStore.deleteItemAsync(TOKEN_KEY);
        setToken(null);
        setUser(null);
      } else {
        setRestoreError(error instanceof Error ? error.message : 'Could not restore your session.');
      }
    } finally {
      setLoading(false);
    }
  }, [setToken]);

  useEffect(() => { void retryRestore(); }, [retryRestore]);

  const acceptAuth = useCallback(async (result: { token: string; user: CoveUser }) => {
    await SecureStore.setItemAsync(TOKEN_KEY, result.token);
    setToken(result.token);
    setUser(result.user);
    setRestoreError(null);
  }, [setToken]);

  const signIn = useCallback(async (email: string, password: string) => {
    await acceptAuth(await apiRequest('/auth/sign-in', 'POST', { email: email.trim(), password }));
  }, [acceptAuth]);

  const signUp = useCallback(async (name: string, email: string, password: string) => {
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    await acceptAuth(await apiRequest('/auth/sign-up', 'POST', { name: name.trim(), email: email.trim(), password, timeZone }));
  }, [acceptAuth]);

  const completeOnboarding = useCallback(async () => {
    try {
      const result = await apiRequest<{ user: CoveUser }>('/auth/complete-onboarding', 'POST', {}, token);
      setUser(result.user);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        await SecureStore.deleteItemAsync(TOKEN_KEY);
        setToken(null);
        setUser(null);
      }
      throw error;
    }
  }, [token, setToken]);

  const signOut = useCallback(async () => {
    await revokeRemoteNotifications();
    await clearPhoneNotifications();
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    setToken(null);
    setUser(null);
    setRestoreError(null);
  }, [setToken]);

  const expire = useCallback(async (failedToken?: string | null) => {
    // A request made with an already-rotated token must not end the new session.
    if (failedToken !== undefined && failedToken !== tokenRef.current) return;
    await signOut();
  }, [signOut]);

  const signOutAll = useCallback(async () => {
    try { await apiRequest('/auth/sign-out-all', 'POST', {}, token); }
    catch (reason) { if (!(reason instanceof ApiError && reason.code === 'TOKEN_EXPIRED')) throw reason; }
    await signOut();
  }, [token, signOut]);

  /** Store a fresh token issued after the server revoked other sessions. */
  const rotateToken = useCallback(async (fresh: string) => {
    await SecureStore.setItemAsync(TOKEN_KEY, fresh);
    setToken(fresh);
  }, [setToken]);

  const updateProfile = useCallback(async (patch: Partial<Pick<CoveUser, 'name' | 'email' | 'timeZone' | 'weekStartsOn'>>) => {
    const sent = token;
    try {
      const result = await apiRequest<{ user: CoveUser; token?: string }>('/auth/profile', 'PATCH', patch, sent);
      if (result.token) await rotateToken(result.token);
      setUser(result.user);
    }
    catch (reason) { if (reason instanceof ApiError && reason.code === 'TOKEN_EXPIRED') await expire(sent); throw reason; }
  }, [token, rotateToken, expire]);
  const changePassword = useCallback(async (currentPassword: string, newPassword: string) => {
    const sent = token;
    try {
      const result = await apiRequest<{ token: string }>('/auth/change-password', 'POST', { currentPassword, newPassword }, sent);
      await rotateToken(result.token);
    }
    catch (reason) { if (reason instanceof ApiError && reason.code === 'TOKEN_EXPIRED') await expire(sent); throw reason; }
  }, [token, rotateToken, expire]);
  const reloadUser = useCallback(async () => { const result = await apiRequest<{ user: CoveUser }>('/auth/me', 'GET', undefined, token); setUser(result.user); }, [token]);
  return (
    <SessionContext.Provider value={{ user, token, loading, restoreError, retryRestore, signIn, signUp, completeOnboarding, signOut, signOutAll, expire, updateProfile, changePassword, reloadUser }}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  const value = useContext(SessionContext);
  if (!value) throw new Error('SessionProvider is missing.');
  return value;
}
