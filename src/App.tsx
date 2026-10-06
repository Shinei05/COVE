import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import type { ThemeId } from './types/account';
import { ThemeProvider } from './contexts/ThemeContext';
import { SessionProvider, useSession } from './contexts/SessionContext';
import { WorkspaceProvider } from './contexts/WorkspaceContext';
import { AiProvider } from './contexts/AiContext';
import { ToastProvider } from './contexts/ToastContext';
import { ConfirmProvider } from './contexts/ConfirmContext';
import { AiCommandBar } from './components/ai/AiCommandBar';
import { AppShell } from './components/layout/AppShell';
import { LoginPage } from './pages/LoginPage';
import { OnboardingPage } from './pages/OnboardingPage';
import { DashboardPage } from './pages/DashboardPage';
import { CalendarPage } from './pages/CalendarPage';
import { BoardsPage } from './pages/BoardsPage';
import { BoardPage } from './pages/BoardPage';
import { NotesPage } from './pages/NotesPage';
import { BookmarksPage } from './pages/BookmarksPage';
import { LibraryPage } from './pages/LibraryPage';
import { SettingsPage } from './pages/SettingsPage';

// ---------------------------------------------------------------------------
// Loading screen — shown while the app checks the stored JWT on first load
// ---------------------------------------------------------------------------

function LoadingScreen() {
  return (
    <div className="flex h-screen w-full items-center justify-center bg-canvas">
      <div className="flex flex-col items-center gap-3">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-line border-t-accent" />
        <p className="text-[13px] text-ink-muted">Loading…</p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Route tree — gated on auth + onboarding state
// ---------------------------------------------------------------------------

function CoveRoutes() {
  const { user, loading, needsOnboarding } = useSession();

  if (loading) return <LoadingScreen />;
  if (!user) return <LoginPage />;
  if (needsOnboarding) return <OnboardingPage />;

  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/calendar" element={<CalendarPage />} />
        <Route path="/boards" element={<BoardsPage />} />
        <Route path="/boards/:boardId" element={<BoardPage />} />
        <Route path="/notes" element={<NotesPage />} />
        <Route path="/bookmarks" element={<BookmarksPage />} />
        <Route path="/library" element={<LibraryPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

// ---------------------------------------------------------------------------
// App root
// ---------------------------------------------------------------------------

export interface AppProps {
  /** Colour theme — three light, three dark. Defaults to stored theme or 'harbor'. */
  theme?: ThemeId;
}

export function App({ theme }: AppProps) {
  return (
    <MotionConfig reducedMotion="user">
    <ThemeProvider initialTheme={theme}>
      <ToastProvider>
        <ConfirmProvider>
          <SessionProvider>
            <WorkspaceProvider>
              <AiProvider>
                <BrowserRouter>
                  <CoveRoutes />
                </BrowserRouter>
                <AiCommandBar />
              </AiProvider>
            </WorkspaceProvider>
          </SessionProvider>
        </ConfirmProvider>
      </ToastProvider>
    </ThemeProvider>
    </MotionConfig>
  );
}
