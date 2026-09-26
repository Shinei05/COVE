import { useCallback, useRef, useState } from 'react';

/** Keep forms open and retain their input on failure; block repeated submissions. */
export function useAsyncTask() {
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const run = async (work: () => unknown | Promise<unknown>) => {
    if (running.current) return;
    running.current = true; setBusy(true); setError('');
    try { await work(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not save. Please try again.'); }
    finally { running.current = false; setBusy(false); }
  };
  const clearError = useCallback(() => setError(''), []);
  return { busy, error, run, clearError };
}
