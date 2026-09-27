import React, { createContext, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { addMinutes, differenceInMinutes } from 'date-fns';
import type { CalendarEvent } from '../types/calendar';
import type { Board, BoardLabel, KanbanCard } from '../types/kanban';
import type { Note, NoteKind } from '../types/notes';
import type { Bookmark } from '../types/bookmarks';
import type { LibraryDocument } from '../types/library';
import { api, token } from '../lib/api';
import { WorkspaceStore, type Resource, type Transport } from '../lib/workspaceStore';
import { useSession } from './SessionContext';
import { useToast } from './ToastContext';
import { localISO, parseLocal } from '../utils/date';
import { deriveTitle, faviconFor, normalizeUrl } from '../utils/url';
import { workspaceMutationNotice } from '../utils/workspaceMutationNotice';

export type NewEvent = Omit<CalendarEvent, 'id'>;

function actions(store: WorkspaceStore) {
  const updateEvent = (id: string, patch: Partial<CalendarEvent>) => store.patch('events', 'event', id, patch);
  return {
    refreshWorkspace: store.refresh,
    dismissErrors: store.dismissErrors,
    flushNote: store.flushNote,
    retryNote: store.flushNote,
    flushNotes: store.flushNotes,
    toggleCalendar: store.toggleCalendar,
    addCalendar: (name: string, color: string) => store.create('calendars', 'calendar', { name, color }),
    createEvent: (draft: NewEvent) => store.create('events', 'event', draft),
    updateEvent,
    deleteEvent: (id: string) => store.delete('events', id),
    rescheduleEvent: (id: string, nextStart: Date) => {
      const event = store.getSnapshot().events.find((item) => item.id === id);
      const duration = event ? differenceInMinutes(parseLocal(event.end), parseLocal(event.start)) : 60;
      return updateEvent(id, { start: localISO(nextStart), end: localISO(addMinutes(nextStart, duration)) });
    },
    createBoard: (name: string, description: string) => store.create('boards', 'board', { name, description }),
    updateBoard: (id: string, patch: Partial<Pick<Board, 'name' | 'description' | 'starred'>>) => store.patch('boards', 'board', id, patch),
    deleteBoard: (id: string) => store.delete('boards', id),
    addColumn: (id: string, title: string) => store.boardAction(id, 'POST', 'columns', { title }),
    renameColumn: (id: string, columnId: string, title: string) => store.boardAction(id, 'PATCH', `columns/${columnId}`, { title }),
    deleteColumn: (id: string, columnId: string) => store.boardAction(id, 'DELETE', `columns/${columnId}`),
    addLabel: (id: string, label: Omit<BoardLabel, 'id'>) => store.boardAction(id, 'POST', 'labels', label),
    createCard: (boardId: string, columnId: string, title: string, extra?: { description?: string; dueDate?: string | null; labelIds?: string[]; completed?: boolean; color?: string | null }) =>
      store.create('cards', 'card', { boardId, columnId, title, ...extra }),
    updateCard: (id: string, patch: Partial<KanbanCard>, options?: { silentSuccess?: boolean }) =>
      store.patch('cards', 'card', id, patch, options),
    deleteCard: (id: string) => store.delete('cards', id),
    moveCard: store.moveCard,
    attachToCard: store.addAttachments,
    removeAttachment: store.removeAttachment,
    setCardCalendarLink: store.linkCard,
    createNoteFolder: (name: string) => store.create('noteFolders', 'folder', { name }),
    renameNoteFolder: (id: string, name: string) => store.patch('noteFolders', 'folder', id, { name }),
    deleteNoteFolder: (id: string) => store.delete('noteFolders', id),
    createNote: (folderId: string, kind: NoteKind, extra?: { title?: string; html?: string; items?: Note['items'] }) =>
      store.create('notes', 'note', { folderId, kind, ...extra }),
    updateNote: (id: string, patch: Partial<Note>) => {
      if (patch.locked !== undefined) return store.protectNote(id, patch.locked, patch.passcode ?? '');
      const { title, html, items, pinned, folderId } = patch;
      return store.updateNote(id, {
        ...(title !== undefined ? { title } : {}), ...(html !== undefined ? { html } : {}),
        ...(items !== undefined ? { items } : {}), ...(pinned !== undefined ? { pinned } : {}),
        ...(folderId !== undefined ? { folderId } : {}),
      });
    },
    deleteNote: (id: string) => store.delete('notes', id),
    unlockNote: store.unlockNote,
    relockNote: store.relockNote,
    createBookmarkGroup: (name: string) => store.create('bookmarkGroups', 'group', { name }),
    deleteBookmarkGroup: (id: string) => store.delete('bookmarkGroups', id),
    addBookmark: (groupId: string, url: string, meta?: { title?: string; favicon?: string }) => {
      const normalized = normalizeUrl(url);
      const title = meta?.title ?? deriveTitle(normalized);
      return store.create('bookmarks', 'bookmark', { groupId, url: normalized, title, autoTitle: title,
        customTitle: false, favicon: meta?.favicon ?? faviconFor(normalized), note: '', addedAt: new Date().toISOString() });
    },
    updateBookmark: (id: string, patch: Partial<Bookmark>) => store.patch('bookmarks', 'bookmark', id, patch),
    deleteBookmark: (id: string) => store.delete('bookmarks', id),
    createShelf: (name: string, description: string) => store.create('shelves', 'shelf', { name, description }),
    deleteShelf: (id: string) => store.delete('shelves', id),
    addDocuments: store.addDocuments,
    updateDocument: (id: string, patch: Partial<LibraryDocument>) => store.patch('documents', 'document', id, patch),
    deleteDocument: (id: string) => store.delete('documents', id),
  };
}

type WorkspaceValue = ReturnType<WorkspaceStore['getSnapshot']> & ReturnType<typeof actions> & { loading: boolean };
const WorkspaceContext = createContext<WorkspaceValue | null>(null);

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const { user } = useSession();
  // A different account receives fresh state, queues, drafts, and request cancellation.
  return <WorkspaceSession key={user?.id ?? 'signed-out'}>{children}</WorkspaceSession>;
}

function WorkspaceSession({ children }: { children: React.ReactNode }) {
  const { user, loading, registerBeforeSignOut, expireSession } = useSession();
  const { toast, dismiss } = useToast();
  const latestSaveToast = useRef<string | null>(null);
  const [store] = useState(() => {
    const sessionToken = token.get();
    const transport: Transport = (method, path, body, signal, headers) => {
      if (!sessionToken || token.get() !== sessionToken) {
        if (!token.get()) expireSession();
        return Promise.reject(new Error('Session changed. Please sign in again.'));
      }
      const options = { signal, headers: { ...headers, Authorization: `Bearer ${sessionToken}` } };
      if (method === 'GET') return api.get(path, options);
      if (method === 'DELETE') return api.delete(path, options);
      if (method === 'POST') return api.post(path, body, options);
      return api.patch(path, body, options);
    };
    return new WorkspaceStore(transport, 800, () => {
      if (sessionToken && token.get() === sessionToken) expireSession();
    });
  });
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot);
  const methods = useMemo(() => actions(store), [store]);
  useEffect(() => {
    const unsubscribe = store.subscribeMutations((key) => {
      if (latestSaveToast.current) dismiss(latestSaveToast.current);
      const temporaryFile = key.startsWith('documents:');
      latestSaveToast.current = toast({
        variant: temporaryFile ? 'warning' : 'success',
        title: workspaceMutationNotice(key),
        message: temporaryFile ? 'File contents remain temporary until storage is configured.' : undefined,
      });
    });
    return () => {
      unsubscribe();
      if (latestSaveToast.current) dismiss(latestSaveToast.current);
      latestSaveToast.current = null;
    };
  }, [store, toast, dismiss]);
  useEffect(() => {
    if (user && !loading) void store.refresh();
  }, [store, user?.id, loading]);
  useEffect(() => registerBeforeSignOut(store.prepareSignOut), [registerBeforeSignOut, store]);
  useEffect(() => {
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (store.hasUnsavedChanges()) { event.preventDefault(); event.returnValue = ''; }
    };
    window.addEventListener('beforeunload', beforeUnload);
    return () => { window.removeEventListener('beforeunload', beforeUnload); store.dispose(); };
  }, [store]);
  return <WorkspaceContext.Provider value={{ ...state, ...methods,
    loading: (Object.keys(state.resources) as Resource[]).some((key) => state.resources[key]?.loading) }}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace() {
  const context = useContext(WorkspaceContext);
  if (!context) throw new Error('useWorkspace must be used inside WorkspaceProvider');
  return context;
}
