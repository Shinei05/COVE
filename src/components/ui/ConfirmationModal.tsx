import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangleIcon, CheckCircle2Icon, InfoIcon, Trash2Icon, type LucideIcon } from 'lucide-react';
import { cn } from '../../utils/cn';

export type ConfirmationVariant = 'danger' | 'warning' | 'success' | 'info';

const variants: Record<ConfirmationVariant, { icon: LucideIcon; badge: string; action: string }> = {
  danger: {
    icon: Trash2Icon,
    // Theme-adaptive soft badge
    badge: 'border border-danger/30 bg-danger-soft text-danger',
    // Solid red button for danger as requested
    action: 'bg-red-600 hover:bg-red-700 active:bg-red-800 text-white shadow-sm focus-visible:ring-red-500',
  },
  warning: {
    icon: AlertTriangleIcon,
    badge: 'border border-warn/30 bg-warn-soft text-warn',
    action: 'bg-amber-600 hover:bg-amber-700 active:bg-amber-800 text-white shadow-sm focus-visible:ring-amber-500',
  },
  success: {
    icon: CheckCircle2Icon,
    // Theme-adaptive soft badge
    badge: 'border border-ok/30 bg-ok-soft text-ok',
    // Solid green button for positive confirm as requested
    action: 'bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white shadow-sm focus-visible:ring-emerald-500',
  },
  info: {
    icon: InfoIcon,
    badge: 'border border-accent/30 bg-accent-soft text-accent',
    action: 'bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white shadow-sm focus-visible:ring-blue-500',
  },
};

export interface ConfirmationModalProps {
  open: boolean;
  title: string;
  message?: string;
  variant?: ConfirmationVariant;
  icon?: LucideIcon;
  confirmLabel?: string;
  cancelLabel?: string;
  busy?: boolean;
  error?: string;
  onConfirm: () => void;
  onClose: () => void;
}

/** Shared presentation for all one-step confirmations. */
export function ConfirmationModal({
  open,
  title,
  message,
  variant = 'danger',
  icon,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  busy = false,
  error,
  onConfirm,
  onClose,
}: ConfirmationModalProps) {
  const titleId = useId();
  const messageId = useId();
  const cancelRef = useRef<HTMLButtonElement>(null);
  const actionRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    const previousPadding = document.body.style.paddingRight;
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
    document.body.style.overflow = 'hidden';
    document.body.style.paddingRight = `${scrollbarWidth}px`;
    cancelRef.current?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      document.body.style.paddingRight = previousPadding;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) {
        event.preventDefault();
        onClose();
      }
      if (event.key !== 'Tab') return;
      const first = actionRef.current;
      const last = cancelRef.current;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, busy, onClose]);

  const style = variants[variant];
  const Icon = icon ?? style.icon;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[10000] flex items-center justify-center overflow-y-auto p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !busy) onClose();
          }}
        >
          {/* Backdrop with subtle blur */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
            aria-hidden="true"
          />

          {/* Theme-adaptive modal card */}
          <motion.div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby={titleId}
            aria-describedby={message ? messageId : undefined}
            initial={{ opacity: 0, scale: 0.95, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 6 }}
            transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
            className="relative z-10 w-full max-w-[390px] rounded-3xl border border-line bg-surface p-6 sm:p-7 text-center shadow-pop"
          >
            {/* Theme-adaptive badge */}
            <span
              className={cn(
                'mx-auto flex h-12 w-12 items-center justify-center rounded-2xl shadow-sm transition-transform duration-200',
                style.badge
              )}
            >
              <Icon className="h-6 w-6" aria-hidden="true" />
            </span>

            {/* Theme-adaptive typography */}
            <h2 id={titleId} className="mt-4 text-[17px] font-bold text-ink tracking-tight">
              {title}
            </h2>
            {message && (
              <p id={messageId} className="mt-1.5 text-[13px] leading-relaxed text-ink-muted">
                {message}
              </p>
            )}
            {error && (
              <p
                role="alert"
                className="mt-3 rounded-lg border border-danger/25 bg-danger-soft px-3 py-2 text-[12.5px] font-medium text-danger"
              >
                {error}
              </p>
            )}

            {/* Action buttons: solid red for danger, solid green for positive confirm, theme-adaptive cancel */}
            <div className="mt-6 flex flex-col gap-2.5">
              <button
                ref={actionRef}
                type="button"
                disabled={busy}
                onClick={onConfirm}
                className={cn(
                  'min-h-11 w-full rounded-xl px-4 text-[13px] font-semibold transition-colors duration-150 ease-out disabled:cursor-wait disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2',
                  style.action
                )}
              >
                {busy ? 'Working…' : confirmLabel}
              </button>

              <button
                ref={cancelRef}
                type="button"
                disabled={busy}
                onClick={onClose}
                className="min-h-11 w-full rounded-xl border border-line bg-surface px-4 text-[13px] font-medium text-ink transition-colors duration-150 ease-out hover:bg-sunken hover:border-line-strong active:bg-sunken/80 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
              >
                {cancelLabel}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
