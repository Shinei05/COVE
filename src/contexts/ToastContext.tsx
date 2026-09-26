import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Info,
  X,
} from 'lucide-react';
import { cn } from '../utils/cn';

// ─── Types ────────────────────────────────────────────────────────────────────

export type ToastVariant = 'success' | 'error' | 'warning' | 'info';

export interface Toast {
  id: string;
  variant: ToastVariant;
  title: string;
  message?: string;
  duration?: number; // ms — default 4000, 0 = persistent
  action?: { label: string; onClick: () => void };
}

interface ToastContextValue {
  toast: (opts: Omit<Toast, 'id'>) => string;
  dismiss: (id: string) => void;
  // Shorthand helpers
  success: (title: string, message?: string) => string;
  error:   (title: string, message?: string) => string;
  warning: (title: string, message?: string) => string;
  info:    (title: string, message?: string) => string;
}

// ─── Context ──────────────────────────────────────────────────────────────────

const ToastContext = createContext<ToastContextValue | null>(null);

// ─── Variant config ───────────────────────────────────────────────────────────

const VARIANTS: Record<
  ToastVariant,
  {
    Icon: React.ElementType;
    bg: string;
    border: string;
    iconColor: string;
    label: string;
    labelColor: string;
  }
> = {
  success: {
    Icon: CheckCircle2,
    bg: 'bg-[#f0fdf4]',
    border: 'border-[#86efac]',
    iconColor: 'text-[#16a34a]',
    label: 'SUCCESS',
    labelColor: 'text-[#15803d]',
  },
  error: {
    Icon: XCircle,
    bg: 'bg-[#fef2f2]',
    border: 'border-[#fca5a5]',
    iconColor: 'text-[#dc2626]',
    label: 'ERROR',
    labelColor: 'text-[#b91c1c]',
  },
  warning: {
    Icon: AlertTriangle,
    bg: 'bg-[#fffbeb]',
    border: 'border-[#fcd34d]',
    iconColor: 'text-[#d97706]',
    label: 'WARNING',
    labelColor: 'text-[#b45309]',
  },
  info: {
    Icon: Info,
    bg: 'bg-[#eff6ff]',
    border: 'border-[#93c5fd]',
    iconColor: 'text-[#2563eb]',
    label: 'INFO',
    labelColor: 'text-[#1d4ed8]',
  },
};

// ─── Toast item component ─────────────────────────────────────────────────────

interface ToastItemProps {
  toast: Toast;
  onDismiss: (id: string) => void;
}

function ToastItem({ toast, onDismiss }: ToastItemProps) {
  const [visible, setVisible] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const { Icon, bg, border, iconColor, label, labelColor } = VARIANTS[toast.variant];

  // Slide in on mount
  useEffect(() => {
    const t = setTimeout(() => setVisible(true), 10);
    return () => clearTimeout(t);
  }, []);

  const dismiss = useCallback(() => {
    setLeaving(true);
    setTimeout(() => onDismiss(toast.id), 280);
  }, [toast.id, onDismiss]);

  // Auto-dismiss
  useEffect(() => {
    const duration = toast.duration ?? 4000;
    if (duration === 0) return;
    const t = setTimeout(dismiss, duration);
    return () => clearTimeout(t);
  }, [dismiss, toast.duration]);

  return (
    <div
      role="alert"
      aria-live="assertive"
      className={cn(
        'flex w-[360px] max-w-[calc(100vw-2rem)] items-start gap-3 rounded-2xl border px-4 py-3.5 shadow-[0_4px_24px_rgba(0,0,0,0.10)] backdrop-blur-sm',
        'transition-all duration-300 ease-out will-change-transform',
        bg,
        border,
        visible && !leaving
          ? 'translate-x-0 opacity-100'
          : 'translate-x-8 opacity-0'
      )}
    >
      {/* Icon */}
      <Icon className={cn('mt-px h-5 w-5 shrink-0', iconColor)} aria-hidden="true" />

      {/* Body */}
      <div className="min-w-0 flex-1">
        <p className={cn('text-[11.5px] font-bold uppercase tracking-widest', labelColor)}>
          {label}
        </p>
        <p className="mt-0.5 text-[13.5px] font-medium leading-snug text-gray-700">
          {toast.title}
        </p>
        {toast.message && (
          <p className="mt-0.5 text-[12.5px] text-gray-500">{toast.message}</p>
        )}
        {toast.action && (
          <button type="button" onClick={toast.action.onClick}
            className="mt-2 text-[12.5px] font-semibold text-gray-700 underline underline-offset-2 hover:text-gray-900">
            {toast.action.label}
          </button>
        )}
      </div>

      {/* Close */}
      <button
        type="button"
        onClick={dismiss}
        aria-label="Dismiss notification"
        className="ml-1 shrink-0 rounded-md p-0.5 text-gray-400 transition-colors hover:text-gray-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-400"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

// ─── Toast container ──────────────────────────────────────────────────────────

interface ToastContainerProps {
  toasts: Toast[];
  onDismiss: (id: string) => void;
}

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  return (
    <div
      aria-label="Notifications"
      className="pointer-events-none fixed right-4 top-4 z-[10001] flex flex-col items-end gap-2.5"
    >
      {toasts.map((t) => (
        <div key={t.id} className="pointer-events-auto">
          <ToastItem toast={t} onDismiss={onDismiss} />
        </div>
      ))}
    </div>
  );
}

// ─── Provider ─────────────────────────────────────────────────────────────────

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const counter = useRef(0);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback((opts: Omit<Toast, 'id'>): string => {
    const id = `toast_${++counter.current}`;
    setToasts((prev) => [...prev, { ...opts, id }]);
    return id;
  }, []);

  const success = useCallback((title: string, message?: string) =>
    toast({ variant: 'success', title, message }), [toast]);
  const error = useCallback((title: string, message?: string) =>
    toast({ variant: 'error', title, message }), [toast]);
  const warning = useCallback((title: string, message?: string) =>
    toast({ variant: 'warning', title, message }), [toast]);
  const info = useCallback((title: string, message?: string) =>
    toast({ variant: 'info', title, message }), [toast]);

  return (
    <ToastContext.Provider value={{ toast, dismiss, success, error, warning, info }}>
      {children}
      <ToastContainer toasts={toasts} onDismiss={dismiss} />
    </ToastContext.Provider>
  );
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>');
  return ctx;
}
