import { useCallback, useRef, useState } from 'react';

export function useAction() {
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const run = useCallback(async (work: () => Promise<void>) => {
    if (running.current) return;
    running.current = true;
    setBusy(true); setError('');
    try { await work(); } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not save. Try again.'); }
    finally { running.current = false; setBusy(false); }
  }, []);
  return { busy, error, run, setError };
}
