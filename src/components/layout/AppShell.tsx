import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { MenuIcon, ShellIcon, XIcon } from 'lucide-react';
import { Sidebar } from './Sidebar';

export function AppShell() {
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <div className="flex h-screen min-h-0 w-full bg-canvas">
      <aside className="hidden w-[248px] shrink-0 border-r border-line lg:block">
        <div className="fixed inset-y-0 left-0 w-[248px] border-r border-line">
          <Sidebar />
        </div>
      </aside>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="sticky top-0 z-30 flex items-center gap-3 border-b border-line bg-surface px-4 py-3 lg:hidden">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open navigation"
            className="grid h-9 w-9 place-items-center rounded-lg border border-line bg-surface text-ink-muted transition-colors duration-150 ease-out hover:bg-surface-alt hover:text-ink">
            
            <MenuIcon className="h-4 w-4" />
          </button>
          <span className="flex items-center gap-2">
            <ShellIcon className="h-4 w-4 text-accent" aria-hidden="true" />
            <span className="text-sm font-semibold text-ink">Cove</span>
          </span>
        </div>

        <main className="flex min-h-0 min-w-0 flex-1 flex-col px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Outlet />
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
    </div>);

}