import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { enableReminders, syncReminders } from '@/lib/reminders';
import { defaultReminderSettings, readReminderSettings, registerRemoteNotifications, remotePushAvailable, storeReminderSettings, type ReminderSettings } from '@/lib/push-device';
import { AppState } from 'react-native';
import { insertionPosition } from '@/lib/kanban';
import type { TemporaryFile } from '@/lib/files';
import { apiRequest, ApiError, type Board, type Card, type CalendarEvent, type CalendarSource, type DashboardNote, type NamedGroup, type Bookmark, type LibraryDocument } from '@/lib/api';
import { useSession } from './session';

type CardPatch = Partial<Pick<Card, 'title' | 'description' | 'dueDate' | 'completed' | 'labelIds' | 'color' | 'checklists'>>;
type Workspace = {
  boards: Board[];
  cards: Card[];
  calendars: CalendarSource[];
  events: CalendarEvent[];
  notes: DashboardNote[];
  folders: NamedGroup[];
  groups: NamedGroup[];
  bookmarks: Bookmark[];
  shelves: NamedGroup[];
  documents: LibraryDocument[];
  temporaryFiles: Record<string, TemporaryFile[]>;
  setTemporaryFiles: (key: string, files: TemporaryFile[]) => void;
  reminderError: string | null;
  notificationSettings: ReminderSettings;
  configureNotifications: (settings: ReminderSettings) => Promise<void>;
  request: <T>(path: string, method?: 'GET' | 'POST' | 'PATCH' | 'DELETE', body?: unknown, headers?: Record<string, string>) => Promise<T>;
  mutate: <T>(path: string, method: 'POST' | 'PATCH' | 'DELETE', body?: unknown, headers?: Record<string, string>) => Promise<T>;
  loading: boolean;
  loaded: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  refreshOnFocus: () => Promise<void>;
  createCard: (body: { boardId: string; columnId: string; title: string; description: string; dueDate: string | null }) => Promise<void>;
  updateCard: (id: string, patch: CardPatch) => Promise<void>;
  moveCard: (id: string, columnId: string, beforeId?: string | null) => Promise<void>;
};

const WorkspaceContext = createContext<Workspace | null>(null);

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const { token, user, expire } = useSession();
  const [boards, setBoards] = useState<Board[]>([]);
  const [cards, setCards] = useState<Card[]>([]);
  const [calendars, setCalendars] = useState<CalendarSource[]>([]);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [notes, setNotes] = useState<DashboardNote[]>([]);
  const [collections, setCollections] = useState<{ folders: NamedGroup[]; groups: NamedGroup[]; bookmarks: Bookmark[]; shelves: NamedGroup[]; documents: LibraryDocument[] }>({ folders: [], groups: [], bookmarks: [], shelves: [], documents: [] });
  const [ownerId, setOwnerId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recentRefresh = useRef<{ token: string | null; at: number }>({ token: null, at: 0 });
  const [reminderError, setReminderError] = useState<string | null>(null);
  const [notificationState, setNotificationState] = useState<{ ownerId: string; settings: ReminderSettings } | null>(null);
  const notificationSettings = notificationState?.ownerId === user?.id ? notificationState?.settings ?? defaultReminderSettings : defaultReminderSettings;
  const notificationOwner = useRef(user?.id);
  notificationOwner.current = user?.id;
  const notificationAccountId = user?.id;
  const configureNotifications = useCallback(async (settings: ReminderSettings) => {
    if (!user || !token) throw new Error('Sign in to configure reminders.');
    const accountId = user.id;
    try {
      if (settings.enabled && settings.mode === 'remote' && !remotePushAvailable) throw new Error('Push delivery is not available in this build. Use phone scheduling for now.');
      if (settings.enabled) await enableReminders();
      // Cancel local alarms before a remote registration attempt, including
      // ambiguous network timeouts, so both methods cannot run together.
      if (settings.enabled && settings.mode === 'remote') {
        await storeReminderSettings(accountId, settings);
        await syncReminders(accountId, [], settings);
      }
      const mode = await registerRemoteNotifications(accountId, token, settings);
      const saved = { ...settings, mode };
      await storeReminderSettings(accountId, saved);
      if (notificationOwner.current !== accountId) return;
      setNotificationState({ ownerId: accountId, settings: saved });
      await syncReminders(accountId, events, saved);
      setReminderError(null);
    } catch (reason) {
      if (notificationOwner.current === accountId) {
        setNotificationState({ ownerId: accountId, settings: await readReminderSettings(accountId) });
        setReminderError(reason instanceof Error ? reason.message : 'Notifications could not be configured.');
      }
      throw reason;
    }
  }, [user, token, events]);
  useEffect(() => {
    if (!notificationAccountId || !token) { setNotificationState(null); return; }
    const accountId = notificationAccountId;
    let cancelled = false;
    void readReminderSettings(accountId).then(async settings => {
      if (cancelled) return;
      setNotificationState({ ownerId: accountId, settings });
      if (settings.enabled && settings.mode === 'remote') await registerRemoteNotifications(accountId, token, settings);
    }).catch(() => { if (!cancelled) setReminderError('Reminder setup could not be restored. Open Settings → Notifications to retry.'); });
    return () => { cancelled = true; };
  }, [notificationAccountId, token]);
  const [temporary, setTemporary] = useState<{ token: string | null; files: Record<string, TemporaryFile[]> }>({ token: null, files: {} });
  const setTemporaryFiles = useCallback((key: string, files: TemporaryFile[]) => setTemporary(previous => ({ token, files: { ...(previous.token === token ? previous.files : {}), [key]: files } })), [token]);
  useEffect(() => { if (!token) setTemporary({ token: null, files: {} }); }, [token]);

  const handleError = useCallback(async (reason: unknown, failedToken: string | null) => {
    if (reason instanceof ApiError && reason.code === 'TOKEN_EXPIRED') {
      await expire(failedToken);
      return;
    }
    setError(reason instanceof Error ? reason.message : 'The workspace could not be loaded.');
  }, [expire]);

  const refresh = useCallback(async () => {
    if (!token || !user) return;
    // Rapid navigation shares recently requested data; explicit refreshes and
    // confirmed writes still fetch immediately.
    const attempt = { token, at: Date.now() };
    recentRefresh.current = attempt;
    setLoading(true);
    setError(null);
    try {
      const [boardResult, cardResult, calendarResult, eventResult, noteResult, folderResult, groupResult, bookmarkResult, shelfResult, documentResult] = await Promise.all([
        apiRequest<{ boards: Board[] }>('/boards', 'GET', undefined, token),
        apiRequest<{ cards: Card[] }>('/cards', 'GET', undefined, token),
        apiRequest<{ calendars: CalendarSource[] }>('/calendars', 'GET', undefined, token),
        apiRequest<{ events: CalendarEvent[] }>('/events', 'GET', undefined, token),
        apiRequest<{ notes: DashboardNote[] }>('/notes', 'GET', undefined, token),
        apiRequest<{ folders: NamedGroup[] }>('/note-folders', 'GET', undefined, token),
        apiRequest<{ groups: NamedGroup[] }>('/bookmark-groups', 'GET', undefined, token),
        apiRequest<{ bookmarks: Bookmark[] }>('/bookmarks', 'GET', undefined, token),
        apiRequest<{ shelves: NamedGroup[] }>('/shelves', 'GET', undefined, token),
        apiRequest<{ documents: LibraryDocument[] }>('/documents', 'GET', undefined, token),
      ]);
      if (notificationOwner.current !== user.id) return;
      setBoards(boardResult.boards);
      setCards(cardResult.cards);
      setCalendars(calendarResult.calendars);
      setEvents(eventResult.events);
      setNotes(noteResult.notes);
      setCollections({ folders: folderResult.folders, groups: groupResult.groups, bookmarks: bookmarkResult.bookmarks, shelves: shelfResult.shelves, documents: documentResult.documents });
      setOwnerId(user.id);
      setLoaded(true);
      // Writes await refresh, so persist the native alarms before reporting
      // the event save complete and allowing the user to close the app.
      try { await syncReminders(user.id, eventResult.events); }
      catch (reason) { setReminderError(reason instanceof Error ? reason.message : 'Your event is saved, but its phone reminder could not be scheduled.'); }
    } catch (reason) {
      if (recentRefresh.current === attempt) recentRefresh.current = { token: null, at: 0 };
      await handleError(reason, attempt.token);
    } finally {
      setLoading(false);
    }
  }, [token, user, handleError]);

  const refreshOnFocus = useCallback(async () => {
    const recent = recentRefresh.current;
    if (recent.token === token && Date.now() - recent.at < 30_000) return;
    await refresh();
  }, [token, refresh]);
  useEffect(() => {
    const listener = AppState.addEventListener('change', state => {
      if (state !== 'active') return;
      void refresh();
      if (user && token && notificationSettings.enabled && notificationSettings.mode === 'remote') void registerRemoteNotifications(user.id, token, notificationSettings).catch(() => setReminderError('Push registration could not be refreshed. Retry in Settings → Notifications.'));
    });
    return () => listener.remove();
  }, [refresh, user, token, notificationSettings]);

  const request = useCallback(async <T,>(path: string, method: 'GET' | 'POST' | 'PATCH' | 'DELETE' = 'GET', body?: unknown, headers?: Record<string, string>): Promise<T> => {
    try { return await apiRequest<T>(path, method, body, token, headers); }
    catch (reason) { if (reason instanceof ApiError && reason.code === 'TOKEN_EXPIRED') await expire(token); throw reason; }
  }, [token, expire]);
  const write = useCallback(async <T,>(path: string, method: 'POST' | 'PATCH' | 'DELETE', body?: unknown, headers?: Record<string, string>): Promise<T> => {
    setError(null);
    try {
      const result = await request<T>(path, method, body, headers);
      await refresh();
      return result;
    } catch (reason) {
      await handleError(reason, token);
      throw reason;
    }
  }, [token, request, refresh, handleError]);

  const createCard = useCallback(async (body: { boardId: string; columnId: string; title: string; description: string; dueDate: string | null }) => {
    await write('/cards', 'POST', body);
  }, [write]);
  const updateCard = useCallback(async (id: string, patch: CardPatch) => {
    await write(`/cards/${encodeURIComponent(id)}`, 'PATCH', patch);
  }, [write]);
  const moveCard = useCallback(async (id: string, columnId: string, beforeId?: string | null) => {
    const moving = cards.find((card) => card.id === id);
    if (!moving) throw new Error('Card could not be found. Refresh the board and try again.');
    if (!boards.some(board => board.id === moving.boardId && board.columns.some(column => column.id === columnId))) throw new Error('This column no longer exists. Refresh the board and try again.');
    const position = insertionPosition(cards, moving, columnId, beforeId);
    await write(`/cards/${encodeURIComponent(id)}/move`, 'PATCH', { columnId, position });
  }, [cards, boards, write]);

  const sameUser = Boolean(user && ownerId === user.id);
  useEffect(() => {
    if (!user || (sameUser && notificationState?.ownerId === user.id)) void syncReminders(user?.id ?? null, sameUser ? events : [], notificationSettings).catch(reason => setReminderError(reason instanceof Error ? reason.message : 'Phone reminders could not be scheduled. Check permissions and refresh.'));
  }, [user, sameUser, events, notificationState, notificationSettings]);
  const value = useMemo(() => ({ boards: sameUser ? boards : [], cards: sameUser ? cards : [], calendars: sameUser ? calendars : [], events: sameUser ? events : [], notes: sameUser ? notes : [], folders: sameUser ? collections.folders : [], groups: sameUser ? collections.groups : [], bookmarks: sameUser ? collections.bookmarks : [], shelves: sameUser ? collections.shelves : [], documents: sameUser ? collections.documents : [], temporaryFiles: token && temporary.token === token ? temporary.files : {}, setTemporaryFiles, reminderError, request, mutate: write, loading, loaded: sameUser && loaded, error: sameUser || !loaded ? error : null, refresh, createCard, updateCard, moveCard }), [sameUser, boards, cards, calendars, events, notes, collections, temporary, token, setTemporaryFiles, reminderError, request, write, loading, loaded, error, refresh, createCard, updateCard, moveCard]);
  const contextValue = useMemo(() => ({ ...value, refreshOnFocus, notificationSettings, configureNotifications }), [value, refreshOnFocus, notificationSettings, configureNotifications]);
  return <WorkspaceContext.Provider value={contextValue}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace() {
  const value = useContext(WorkspaceContext);
  if (!value) throw new Error('WorkspaceProvider is missing.');
  return value;
}
