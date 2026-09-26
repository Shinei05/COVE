import React, { createContext, useCallback, useContext, useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import { ConfirmationModal, type ConfirmationVariant } from '../components/ui/ConfirmationModal';

export type ConfirmVariant = ConfirmationVariant;

export interface ConfirmOptions {
  title: string;
  message?: string;
  variant?: ConfirmVariant;
  confirmLabel?: string;
  cancelLabel?: string;
  icon?: LucideIcon;
  /** When provided, the dialog stays open and shows an error if the action fails. */
  onConfirm?: () => unknown | Promise<unknown>;
}

interface ConfirmState extends ConfirmOptions {
  resolve: (confirmed: boolean) => void;
}

interface ConfirmContextValue {
  confirm: (opts: ConfirmOptions) => Promise<boolean>;
}

const ConfirmContext = createContext<ConfirmContextValue | null>(null);

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<ConfirmState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const confirm = useCallback((opts: ConfirmOptions): Promise<boolean> => new Promise((resolve) => {
    setError('');
    setState({ ...opts, resolve });
  }), []);
  const finish = (confirmed: boolean) => {
    const current = state;
    setState(null);
    setError('');
    current?.resolve(confirmed);
  };
  const apply = async () => {
    if (!state || busy) return;
    if (!state.onConfirm) { finish(true); return; }
    setBusy(true);
    setError('');
    try {
      await state.onConfirm();
      finish(true);
    }
    catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Could not complete this action. Please try again.';
      setError(message);
    }
    finally { setBusy(false); }
  };

  return <ConfirmContext.Provider value={{ confirm }}>
    {children}
    <ConfirmationModal open={Boolean(state)} title={state?.title ?? ''} message={state?.message}
      variant={state?.variant} icon={state?.icon} confirmLabel={state?.confirmLabel}
      cancelLabel={state?.cancelLabel} busy={busy} error={error}
      onConfirm={() => { void apply(); }} onClose={() => { if (!busy) finish(false); }} />
  </ConfirmContext.Provider>;
}

export function useConfirm(): ConfirmContextValue {
  const context = useContext(ConfirmContext);
  if (!context) throw new Error('useConfirm must be used inside <ConfirmProvider>');
  return context;
}
