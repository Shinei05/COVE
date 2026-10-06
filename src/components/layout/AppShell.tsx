import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { XIcon } from 'lucide-react';
import { EmailVerificationBanner } from '../auth/EmailVerificationBanner';
import { WorkspaceStatus } from './WorkspaceStatus';
import { Sidebar } from './Sidebar';
import { AiFab } from '../ai/AiFab';
import { useAi } from '../../contexts/AiContext';
import { useWorkspace } from '../../contexts/WorkspaceContext';

import { TopBar } from './TopBar';

export function AppShell() {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const { openCommandBar, isConfigured } = useAi();
  const { signingOut, loading: workspaceLoading } = useWorkspace();
  const location = useLocation();
  const reduceMotion = useReducedMotion();

  // ── Ctrl+K / Cmd+K → open AI command bar ──────────────────────────────────
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        if (isConfigured && !signingOut) openCommandBar();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [openCommandBar, isConfigured, signingOut]);

  return (
    <><div ref={(node) => node?.toggleAttribute('inert', signingOut)} className="flex h-screen min-h-0 w-full bg-canvas">
      <aside className="hidden w-[248px] shrink-0 border-r border-line lg:block">
        <div className="fixed inset-y-0 left-0 w-[248px] border-r border-line">
          <Sidebar />
        </div>
      </aside>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <TopBar onOpenDrawer={() => setDrawerOpen(true)} />

        <main className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {workspaceLoading && <div role="status" aria-label="Loading workspace" className="cove-loading-track absolute inset-x-0 top-0 z-10 h-0.5 overflow-hidden bg-accent-soft"><span className="cove-loading-indicator block h-full w-1/3 bg-accent" /></div>}
          <EmailVerificationBanner />
          <WorkspaceStatus />
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={location.pathname}
              className="flex min-h-0 flex-1 flex-col"
              initial={reduceMotion ? false : { opacity: 0, y: 7 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduceMotion ? undefined : { opacity: 0, y: -4 }}
              transition={{ duration: reduceMotion ? 0 : 0.16, ease: 'easeOut' }}>
              <Outlet />
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      <AnimatePresence>
        {drawerOpen &&
        <div className="fixed inset-0 z-50 lg:hidden">
            <motion.div
            className="absolute inset-0 bg-black/45"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true" />
          
            <motion.div
            className="absolute inset-y-0 left-0 w-[268px] border-r border-line shadow-pop"
            initial={{ x: -280 }}
            animate={{ x: 0 }}
            exit={{ x: -280 }}
            transition={{ duration: 0.24, ease: [0.23, 1, 0.32, 1] }}>
            
              <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label="Close navigation"
              className="absolute right-3 top-4 z-10 grid h-8 w-8 place-items-center rounded-lg text-ink-subtle transition-colors duration-150 ease-out hover:bg-sunken hover:text-ink">
              
                <XIcon className="h-4 w-4" />
              </button>
              <Sidebar onNavigate={() => setDrawerOpen(false)} />
            </motion.div>
          </div>
        }
      </AnimatePresence>

      {/* AI floating action button */}
      <AiFab />
    </div>
      {signingOut && <div role="status" className="fixed inset-0 z-[100] grid place-items-center bg-canvas/90 text-ink">Finishing saves before signing out…</div>}
    </>);

}
