import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangleIcon, CheckCircle2Icon, InfoIcon, Trash2Icon, type LucideIcon } from 'lucide-react';
import { cn } from '../../utils/cn';

export type ConfirmationVariant = 'danger' | 'warning' | 'success' | 'info';

const variants: Record<ConfirmationVariant, { icon: LucideIcon; badge: string; action: string }> = {
  danger: { icon: Trash2Icon, badge: 'bg-red-50 text-red-500', action: 'bg-red-600 hover:bg-red-700 text-white' },
  warning: { icon: AlertTriangleIcon, badge: 'bg-amber-50 text-amber-600', action: 'bg-amber-500 hover:bg-amber-600 text-white' },
  success: { icon: CheckCircle2Icon, badge: 'bg-green-50 text-green-600', action: 'bg-green-600 hover:bg-green-700 text-white' },
  info: { icon: InfoIcon, badge: 'bg-blue-50 text-blue-600', action: 'bg-blue-600 hover:bg-blue-700 text-white' },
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
export function ConfirmationModal({ open, title, message, variant = 'danger', icon,
  confirmLabel = 'Confirm', cancelLabel = 'Cancel', busy = false, error, onConfirm, onClose }: ConfirmationModalProps) {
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
      if (event.key === 'Escape' && !busy) { event.preventDefault(); onClose(); }
      if (event.key !== 'Tab') return;
      const first = actionRef.current;
      const last = cancelRef.current;
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, busy, onClose]);

  if (!open) return null;
  const style = variants[variant];
  const Icon = icon ?? style.icon;

  return createPortal(
    <div className="fixed inset-0 z-[10000] flex items-center justify-center overflow-y-auto bg-black/45 p-4 backdrop-blur-[2px]"
      onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}>
      <div role="alertdialog" aria-modal="true" aria-labelledby={titleId}
        aria-describedby={message ? messageId : undefined}
        className="w-full max-w-[380px] rounded-3xl bg-surface px-6 py-6 text-center shadow-2xl">
        <span className={cn('mx-auto flex h-12 w-12 items-center justify-center rounded-full', style.badge)}>
          <Icon className="h-6 w-6" aria-hidden="true" />
        </span>
        <h2 id={titleId} className="mt-4 text-[17px] font-bold text-ink">{title}</h2>
        {message && <p id={messageId} className="mt-1.5 text-[13px] leading-relaxed text-ink-muted">{message}</p>}
        {error && <p role="alert" className="mt-3 text-[13px] text-danger">{error}</p>}
        <div className="mt-5 flex flex-col gap-2.5">
          <button ref={actionRef} type="button" disabled={busy} onClick={onConfirm}
            className={cn('min-h-11 w-full rounded-xl px-4 text-[13px] font-semibold transition-colors disabled:cursor-wait disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2', style.action)}>
            {busy ? 'Working…' : confirmLabel}
          </button>
          <button ref={cancelRef} type="button" disabled={busy} onClick={onClose}
            className="min-h-11 w-full rounded-xl border border-line bg-surface px-4 text-[13px] font-medium text-ink-muted transition-colors hover:bg-surface-alt hover:text-ink disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2">
            {cancelLabel}
          </button>
        </div>
      </div>
    </div>, document.body,
  );
}
