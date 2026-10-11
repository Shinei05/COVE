import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ShieldAlert, X } from 'lucide-react';
import { useSession } from '../../contexts/SessionContext';
import { EmailVerificationModal } from './EmailVerificationModal';

export function EmailVerificationBanner() {
  const { user } = useSession();
  const [modalOpen, setModalOpen] = useState(false);
  const [dismissed, setDismissed] = useState(() => {
    return sessionStorage.getItem('cove_verify_banner_dismissed') === 'true';
  });

  if (!user || user.emailVerified || dismissed) {
    return null;
  }

  const handleDismiss = () => {
    setDismissed(true);
    sessionStorage.setItem('cove_verify_banner_dismissed', 'true');
  };

  return (
    <>
      <AnimatePresence>
        <motion.aside
          role="status"
          aria-live="polite"
          aria-label="Account verification notice"
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
          className="mx-auto mb-6 flex w-full max-w-[1300px] flex-col gap-3 rounded-2xl border border-line bg-surface p-4 shadow-card sm:flex-row sm:items-center sm:justify-between"
        >
          {/* Status info & description */}
          <div className="flex min-w-0 items-start gap-3.5 sm:items-center">
            <div
              className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-warn/30 bg-warn-soft text-warn"
              aria-hidden="true"
            >
              <ShieldAlert className="h-5 w-5" />
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-[13.5px] font-semibold text-ink">
                  Verify your email address
                </h2>
                <span className="inline-flex items-center rounded-full border border-warn/35 bg-warn-soft px-2 py-0.5 text-[11px] font-medium text-warn">
                  Unverified
                </span>
              </div>
              <p className="mt-0.5 text-[12.5px] text-ink-muted leading-relaxed">
                Confirm <strong className="font-medium text-ink">{user.email}</strong> to secure your workspace and guarantee account recovery.
              </p>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex shrink-0 items-center gap-2.5 self-end sm:self-center">
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex h-9 items-center justify-center rounded-xl bg-accent px-4 text-[12.5px] font-medium text-accent-ink shadow-sm transition-colors duration-150 ease-out hover:bg-accent-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
            >
              Verify email
            </button>
            <button
              type="button"
              onClick={handleDismiss}
              aria-label="Dismiss verification banner for this session"
              className="grid h-9 w-9 place-items-center rounded-xl text-ink-subtle transition-colors duration-150 ease-out hover:bg-sunken hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </motion.aside>
      </AnimatePresence>

      <EmailVerificationModal open={modalOpen} onClose={() => setModalOpen(false)} />
    </>
  );
}
