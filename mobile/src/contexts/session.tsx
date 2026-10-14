import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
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
  expire: () => Promise<void>;
  updateProfile: (patch: Partial<Pick<CoveUser, 'name' | 'email' | 'timeZone' | 'weekStartsOn'>>) => Promise<void>;
  reloadUser: () => Promise<void>;
};

const SessionContext = createContext<Session | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<CoveUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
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
  }, []);

  useEffect(() => { void retryRestore(); }, [retryRestore]);

  const acceptAuth = useCallback(async (result: { token: string; user: CoveUser }) => {
    await SecureStore.setItemAsync(TOKEN_KEY, result.token);
    setToken(result.token);
    setUser(result.user);
    setRestoreError(null);
  }, []);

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
  }, [token]);

  const signOut = useCallback(async () => {
    await revokeRemoteNotifications();
    await clearPhoneNotifications();
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    setToken(null);
    setUser(null);
    setRestoreError(null);
  }, []);

  const updateProfile = useCallback(async (patch: Partial<Pick<CoveUser, 'name' | 'email' | 'timeZone' | 'weekStartsOn'>>) => {
    try { const result = await apiRequest<{ user: CoveUser }>('/auth/profile', 'PATCH', patch, token); setUser(result.user); }
    catch (reason) { if (reason instanceof ApiError && reason.code === 'TOKEN_EXPIRED') await signOut(); throw reason; }
  }, [token, signOut]);
  const reloadUser = useCallback(async () => { const result = await apiRequest<{ user: CoveUser }>('/auth/me', 'GET', undefined, token); setUser(result.user); }, [token]);
  return (
    <SessionContext.Provider value={{ user, token, loading, restoreError, retryRestore, signIn, signUp, completeOnboarding, signOut, expire: signOut, updateProfile, reloadUser }}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  const value = useContext(SessionContext);
  if (!value) throw new Error('SessionProvider is missing.');
  return value;
}
