import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ThemeId, ThemeMode } from '../types/account';
import { themeById, THEMES } from '../data/themes';

export const THEME_STORAGE_KEY = 'cove_theme';

interface ThemeValue {
  theme: ThemeId;
  mode: ThemeMode;
  setTheme: (id: ThemeId) => boolean;
}

const ThemeContext = createContext<ThemeValue | null>(null);

interface ThemeProviderProps {
  initialTheme?: ThemeId;
  children: React.ReactNode;
}

function getStoredTheme(): ThemeId | null {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved && THEMES.some((t) => t.id === saved)) {
      return saved as ThemeId;
    }
  } catch {
    // Ignore localStorage errors (e.g. disabled or sandboxed)
  }
  return null;
}

export function ThemeProvider({ initialTheme, children }: ThemeProviderProps) {
  const [theme, setThemeState] = useState<ThemeId>(() => {
    return getStoredTheme() ?? initialTheme ?? 'harbor';
  });

  const isMountedRef = useRef(false);
  useEffect(() => {
    if (!isMountedRef.current) {
      isMountedRef.current = true;
      return;
    }
    if (initialTheme) {
      setThemeState(initialTheme);
    }
  }, [initialTheme]);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', theme);
    root.style.colorScheme = themeById(theme).mode;
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore localStorage errors
    }
  }, [theme]);

  // Synchronize across browser tabs
  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === THEME_STORAGE_KEY && e.newValue) {
        if (THEMES.some((t) => t.id === e.newValue)) {
          setThemeState(e.newValue as ThemeId);
        }
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const setTheme = useCallback((id: ThemeId) => {
    setThemeState(id);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, id);
      return true;
    } catch {
      return false;
    }
  }, []);

  const value = useMemo<ThemeValue>(
    () => ({ theme, mode: themeById(theme).mode, setTheme }),
    [theme, setTheme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}
