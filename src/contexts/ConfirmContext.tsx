import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { AlertTriangle, CheckCircle2, Info, LucideIcon, Trash2, XCircle } from 'lucide-react';
import { cn } from '../utils/cn';

// ─── Types ────────────────────────────────────────────────────────────────────

export type ConfirmVariant = 'danger' | 'warning' | 'success' | 'info';

export interface ConfirmOptions {
  title: string;
  message?: string;
  variant?: ConfirmVariant;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Optional custom Lucide icon — defaults to variant-specific icon */
  icon?: LucideIcon;
}

interface ConfirmState extends ConfirmOptions {
  resolve: (confirmed: boolean) => void;
}

interface ConfirmContextValue {
  confirm: (opts: ConfirmOptions) => Promise<boolean>;
}

// ─── Context ──────────────────────────────────────────────────────────────────

const ConfirmContext = createContext<ConfirmContextValue | null>(null);

// ─── Variant config ───────────────────────────────────────────────────────────

const VARIANTS: Record<
  ConfirmVariant,
  {
    Icon: LucideIcon;
    iconBg: string;
    iconColor: string;
    btnBg: string;
    btnHover: string;
    btnText: string;
  }
> = {
  danger: {
    Icon: Trash2,
    iconBg: 'bg-red-50',
    iconColor: 'text-red-500',
    btnBg: 'bg-red-600',
    btnHover: 'hover:bg-red-700',
    btnText: 'text-white',
  },
  warning: {
    Icon: AlertTriangle,
    iconBg: 'bg-amber-50',
    iconColor: 'text-amber-500',
    btnBg: 'bg-amber-500',
    btnHover: 'hover:bg-amber-600',
    btnText: 'text-white',
  },
  success: {
    Icon: CheckCircle2,
    iconBg: 'bg-green-50',
    iconColor: 'text-green-600',
    btnBg: 'bg-green-600',
    btnHover: 'hover:bg-green-700',
    btnText: 'text-white',
  },
  info: {
    Icon: Info,
    iconBg: 'bg-blue-50',
    iconColor: 'text-blue-500',
    btnBg: 'bg-blue-600',
    btnHover: 'hover:bg-blue-700',
    btnText: 'text-white',
  },
};

// ─── Modal component ──────────────────────────────────────────────────────────

interface ConfirmModalProps {
  state: ConfirmState | null;
}

function ConfirmModal({ state }: ConfirmModalProps) {
  const [visible, setVisible] = useState(false);
  const confirmBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (state) {
      // Stagger so CSS transitions have a frame to start from
      const t = setTimeout(() => setVisible(true), 10);
      return () => clearTimeout(t);
    } else {
      setVisible(false);
    }
  }, [state]);

  // Focus the confirm button when open
  useEffect(() => {
    if (visible) confirmBtnRef.current?.focus();
  }, [visible]);

  // Lock background scroll when open
  useEffect(() => {
    if (!state) return;
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
    document.body.style.overflow = 'hidden';
    document.body.style.paddingRight = `${scrollbarWidth}px`;
    return () => {
      document.body.style.overflow = '';
      document.body.style.paddingRight = '';
    };
  }, [state]);

  // Close on Escape
  useEffect(() => {
    if (!state) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') state.resolve(false);
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [state]);

  if (!state) return null;

  const variant = state.variant ?? 'danger';
  const { Icon: DefaultIcon, iconBg, iconColor, btnBg, btnHover, btnText } = VARIANTS[variant];
  const Icon = state.icon ?? DefaultIcon;

  const handleConfirm = () => state.resolve(true);
  const handleCancel = () => state.resolve(false);

  return (
    /* Backdrop */
    <div
      className={cn(
        'fixed inset-0 z-[10000] flex items-center justify-center p-4 transition-all duration-250 ease-out',
        visible ? 'opacity-100' : 'opacity-0'
      )}
      aria-modal="true"
      role="dialog"
      aria-labelledby="confirm-title"
      onClick={handleCancel}
    >
      {/* Blur overlay */}
      <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px]" />

      {/* Card */}
      <div
        className={cn(
          'relative w-full max-w-[360px] rounded-3xl bg-white px-6 py-7 shadow-2xl',
          'transition-all duration-300 ease-out',
          visible ? 'translate-y-0 scale-100 opacity-100' : 'translate-y-4 scale-95 opacity-0'
        )}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Icon badge */}
        <div className="flex justify-center">
          <div className={cn('flex h-16 w-16 items-center justify-center rounded-full', iconBg)}>
            <Icon className={cn('h-7 w-7', iconColor)} aria-hidden="true" />
          </div>
        </div>

        {/* Title */}
        <h2
          id="confirm-title"
          className="mt-4 text-center text-[17px] font-bold text-gray-900"
        >
          {state.title}
        </h2>

        {/* Message */}
        {state.message && (
          <p className="mt-2 text-center text-[14px] leading-relaxed text-gray-500">
            {state.message}
          </p>
        )}

        {/* Buttons */}
        <div className="mt-6 flex flex-col gap-2.5">
          <button
            ref={confirmBtnRef}
            type="button"
            onClick={handleConfirm}
            className={cn(
              'w-full rounded-xl py-3 text-[15px] font-semibold transition-all duration-150 ease-out active:scale-[0.98]',
              btnBg, btnHover, btnText,
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-blue-500'
            )}
          >
            {state.confirmLabel ?? 'Confirm'}
          </button>

          <button
            type="button"
            onClick={handleCancel}
            className={cn(
              'w-full rounded-xl border border-gray-200 py-3 text-[15px] font-medium text-gray-600',
              'transition-all duration-150 ease-out hover:border-gray-300 hover:bg-gray-50 active:scale-[0.98]',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-gray-400'
            )}
          >
            {state.cancelLabel ?? 'Cancel'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Provider ─────────────────────────────────────────────────────────────────

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<ConfirmState | null>(null);

  const confirm = useCallback((opts: ConfirmOptions): Promise<boolean> => {
    return new Promise<boolean>((resolve) => {
      setState({
        ...opts,
        resolve: (confirmed) => {
          setState(null);
          resolve(confirmed);
        },
      });
    });
  }, []);

  return (
    <ConfirmContext.Provider value={{ confirm }}>
      {children}
      <ConfirmModal state={state} />
    </ConfirmContext.Provider>
  );
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useConfirm(): ConfirmContextValue {
  const ctx = useContext(ConfirmContext);
  if (!ctx) throw new Error('useConfirm must be used inside <ConfirmProvider>');
  return ctx;
}
