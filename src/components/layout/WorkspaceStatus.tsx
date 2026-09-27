import { useEffect, useRef } from 'react';
import { useWorkspace } from '../../contexts/WorkspaceContext';
import { useSession } from '../../contexts/SessionContext';
import { useToast, type Toast } from '../../contexts/ToastContext';

/** Keep workspace failures visible without adding banners above every page. */
export function WorkspaceStatus() {
  const { resources, errors, noteSaves, refreshWorkspace, flushNotes } = useWorkspace();
  const { expireSession } = useSession();
  const { toast, dismiss } = useToast();
  const shown = useRef(new Map<string, string>());

  useEffect(() => {
    const messages = [
      ...Object.values(resources).map((state) => state?.error),
      ...Object.values(errors),
      ...Object.values(noteSaves).map((state) => state.error),
    ];
    if (messages.some((value) => value && /(?:workspace )?session (?:has )?(?:ended|changed)/i.test(value))) {
      expireSession();
      return;
    }
    const notices = new Map<string, Omit<Toast, 'id'>>();

    const failedLoads = Object.entries(resources).filter(([, state]) => state?.error);
    if (failedLoads.length) {
      const signature = failedLoads.map(([resource, state]) => `${resource}:${state?.error}`).sort().join('|');
      const detail = [...new Set(failedLoads.map(([, state]) => state?.error))].join(' · ');
      notices.set(`load:${signature}`, {
        variant: 'error', title: 'Could not load workspace data',
        message: detail, duration: 0,
        action: { label: 'Retry loading', onClick: () => { void refreshWorkspace(); } },
      });
    }

    for (const error of new Set(Object.entries(errors)
      .filter(([key]) => !key.startsWith('save:notes:'))
      .map(([, message]) => message))) {
      notices.set(`change:${error}`, {
        variant: 'error', title: 'Could not confirm a workspace change',
        message: `${error} Check saved data before repeating a create or delete.`, duration: 0,
        action: { label: 'Refresh saved data', onClick: () => { void refreshWorkspace(); } },
      });
    }

    const failedNotes = Object.entries(noteSaves)
      .filter(([, state]) => state.status === 'error');
    if (failedNotes.length) {
      const signature = failedNotes.map(([id, state]) => `${id}:${state.error ?? ''}`).sort().join('|');
      notices.set(`notes:${signature}`, {
        variant: 'error', title: `${failedNotes.length} note draft${failedNotes.length === 1 ? '' : 's'} unsaved`,
        message: 'Your edits remain in this session.', duration: 0,
        action: { label: 'Retry note saves', onClick: () => { void flushNotes().catch(() => undefined); } },
      });
    }

    for (const [key, id] of shown.current) {
      if (!notices.has(key)) { dismiss(id); shown.current.delete(key); }
    }
    for (const [key, notice] of notices) {
      if (!shown.current.has(key)) shown.current.set(key, toast(notice));
    }
  }, [resources, errors, noteSaves, refreshWorkspace, flushNotes, toast, dismiss, expireSession]);

  useEffect(() => () => {
    for (const id of shown.current.values()) dismiss(id);
    shown.current.clear();
  }, [dismiss]);

  return null;
}
