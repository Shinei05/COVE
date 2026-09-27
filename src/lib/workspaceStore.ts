import type { CalendarEvent, CalendarSource } from '../types/calendar';
import type { Board, KanbanCard } from '../types/kanban';
import type { Note, NoteFolder } from '../types/notes';
import type { Bookmark, BookmarkGroup } from '../types/bookmarks';
import type { LibraryDocument, LibraryShelf } from '../types/library';

export interface WorkspaceData {
  calendars: CalendarSource[]; events: CalendarEvent[]; boards: Board[]; cards: KanbanCard[];
  noteFolders: NoteFolder[]; notes: Note[]; bookmarkGroups: BookmarkGroup[];
  bookmarks: Bookmark[]; shelves: LibraryShelf[]; documents: LibraryDocument[];
}
export type Resource = keyof WorkspaceData;
export type SaveStatus = 'saving' | 'saved' | 'error';
export type Transport = <T>(method: 'GET' | 'POST' | 'PATCH' | 'DELETE', path: string, body?: unknown, signal?: AbortSignal, headers?: Record<string, string>) => Promise<T>;
export interface WorkspaceState extends WorkspaceData {
  resources: Partial<Record<Resource, { loading: boolean; error?: string }>>;
  pending: number;
  signingOut: boolean;
  errors: Record<string, string>;
  noteSaves: Record<string, { status: SaveStatus; error?: string }>;
  unlockedNotes: Record<string, number>;
}
const endpoints: Record<Resource, [string, string]> = {
  calendars: ['/calendars', 'calendars'], events: ['/events', 'events'], boards: ['/boards', 'boards'],
  cards: ['/cards', 'cards'], noteFolders: ['/note-folders', 'folders'], notes: ['/notes', 'notes'],
  bookmarkGroups: ['/bookmark-groups', 'groups'], bookmarks: ['/bookmarks', 'bookmarks'],
  shelves: ['/shelves', 'shelves'], documents: ['/documents', 'documents'],
};
type NotePatch = Partial<Pick<Note, 'title' | 'html' | 'items' | 'pinned' | 'folderId'>>;
interface Draft {
  patch: NotePatch;
  timer?: ReturnType<typeof setTimeout>;
  saving?: Promise<Note>;
  waiters: { resolve: (note: Note) => void; reject: (error: unknown) => void }[];
}
const message = (error: unknown) => error instanceof Error ? error.message : 'Request failed. Please try again.';

/** One instance per signed-in session. All network writes/refreshes share ordering. */
export class WorkspaceStore {
  private state: WorkspaceState = {
    calendars: [], events: [], boards: [], cards: [], noteFolders: [], notes: [],
    bookmarkGroups: [], bookmarks: [], shelves: [], documents: [],
    resources: {}, pending: 0, signingOut: false, errors: {}, noteSaves: {}, unlockedNotes: {},
  };
  private listeners = new Set<() => void>();
  private mutationListeners = new Set<(key: string) => void>();
  private controller = new AbortController();
  private tail: Promise<unknown> = Promise.resolve();
  private inFlight = new Map<string, Promise<unknown>>();
  private drafts = new Map<string, Draft>();
  private noteAccess = new Map<string, { token: string; expiresAt: number; timer: ReturnType<typeof setTimeout> }>();
  private deletingNotes = new Set<string>();
  private urls = new Set<string>();
  private closing = false;
  constructor(private transport: Transport, private debounceMs = 800, private onSessionEnded?: () => void) {}
  getSnapshot = () => this.state;
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  subscribeMutations = (listener: (key: string) => void) => {
    this.mutationListeners.add(listener);
    return () => { this.mutationListeners.delete(listener); };
  };
  private notifyMutation(key: string) {
    // A UI notification must never turn a confirmed save into an error.
    this.mutationListeners.forEach((listener) => {
      try { listener(key); } catch { /* UI notification is best-effort. */ }
    });
  }
  private assertActive() {
    if (this.controller.signal.aborted) {
      this.onSessionEnded?.();
      throw new Error('This workspace session has ended.');
    }
  }
  private publish(patch: Partial<WorkspaceState>) {
    if (this.controller.signal.aborted) return;
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((listener) => listener());
  }
  private request<T>(method: Parameters<Transport>[0], path: string, body?: unknown, headers?: Record<string, string>) {
    this.assertActive();
    const requestController = new AbortController();
    const cancel = () => requestController.abort();
    this.controller.signal.addEventListener('abort', cancel, { once: true });
    const timeout = setTimeout(cancel, 30_000);
    return Promise.resolve().then(() => this.transport<T>(method, path, body, requestController.signal, headers)).then((result) => {
      this.assertActive();
      return result;
    }).catch((error: unknown) => {
      if (requestController.signal.aborted && !this.controller.signal.aborted) {
        throw new Error('The request timed out. Refresh saved data before retrying; the server may have received it.');
      }
      throw error;
    }).finally(() => {
      clearTimeout(timeout);
      this.controller.signal.removeEventListener('abort', cancel);
    });
  }
  /** Attach an observer for event handlers; callers can still await the rejected promise. */
  private observed<T>(promise: Promise<T>) { void promise.catch(() => undefined); return promise; }
  private enqueue<T>(key: string, work: () => Promise<T>, deduplicate = false, notify = true): Promise<T> {
    if (this.closing && !key.startsWith('save:notes:')) {
      return this.observed(Promise.reject(new Error('Finishing saves before signing out. Please wait.')));
    }
    if (deduplicate && this.inFlight.has(key)) return this.inFlight.get(key) as Promise<T>;
    this.publish({ pending: this.state.pending + 1 });
    const promise = this.tail.then(async () => {
      this.assertActive();
      try {
        const result = await work();
        this.assertActive();
        const errors = { ...this.state.errors }; delete errors[key];
        this.publish({ errors });
        if (notify && !key.startsWith('load:') && !key.startsWith('unlock:') && !key.startsWith('save:notes:'))
          this.notifyMutation(key);
        return result;
      } catch (error) {
        this.publish({ errors: { ...this.state.errors, [key]: message(error) } });
        throw error;
      }
    }).finally(() => {
      this.publish({ pending: Math.max(0, this.state.pending - 1) });
      if (this.inFlight.get(key) === promise) this.inFlight.delete(key);
    });
    this.tail = promise.catch(() => undefined);
    if (deduplicate) this.inFlight.set(key, promise);
    return this.observed(promise);
  }
  private writable() {
    this.assertActive();
    if (this.closing) throw new Error('Finishing saves before signing out. Please wait.');
  }
  private entry<K extends Resource>(resource: K, id: string): WorkspaceData[K][number] {
    const record = this.state[resource].find((item) => item.id === id);
    if (!record) throw new Error('This item is no longer available. Refresh the workspace.');
    return record as WorkspaceData[K][number];
  }
  private upsert<K extends Resource>(resource: K, record: WorkspaceData[K][number]) {
    const records = this.state[resource] as WorkspaceData[K][number][];
    const previous = records.find((item) => item.id === record.id);
    // Browser-only attachments/previews remain temporary until storage is available.
    if (resource === 'cards' && previous) record = { ...record, attachments: (previous as KanbanCard).attachments };
    if (resource === 'documents' && previous && (previous as LibraryDocument).url.startsWith('blob:')) {
      record = { ...record, url: (previous as LibraryDocument).url };
    }
    const next = previous ? records.map((item) => item.id === record.id ? record : item) : [...records, record];
    this.publish({ [resource]: next });
  }
  private remove(resource: Resource, predicate: (item: { id: string }) => boolean) {
    this.publish({ [resource]: this.state[resource].filter((item) => !predicate(item)) });
  }
  private maskNote(id: string) {
    const access = this.noteAccess.get(id);
    if (access) clearTimeout(access.timer);
    this.noteAccess.delete(id);
    const draft = this.drafts.get(id);
    if (draft) {
      clearTimeout(draft.timer);
      draft.waiters.forEach((waiter) => waiter.reject(new Error('Note access ended. Unlock again before editing.')));
      this.drafts.delete(id);
    }
    const unlockedNotes = { ...this.state.unlockedNotes }; delete unlockedNotes[id];
    this.publish({ unlockedNotes, notes: this.state.notes.map((note) => note.id === id
      ? { ...note, html: '', items: [] } : note) });
  }
  private forgetNoteAccess(id: string) {
    const access = this.noteAccess.get(id);
    if (access) clearTimeout(access.timer);
    this.noteAccess.delete(id);
    if (this.state.unlockedNotes[id]) {
      const unlockedNotes = { ...this.state.unlockedNotes }; delete unlockedNotes[id];
      this.publish({ unlockedNotes });
    }
  }
  private accessHeaders(id: string): Record<string, string> | undefined {
    const access = this.noteAccess.get(id);
    if (!access) return undefined;
    if (access.expiresAt <= Date.now()) { this.maskNote(id); return undefined; }
    return { 'X-Note-Unlock': access.token };
  }
  private normalizeNote(note: Note): Note {
    return { ...note, html: note.html ?? '', items: note.items ?? [] };
  }
  dismissErrors = () => this.publish({ errors: {} });
  refresh = (only?: Resource): Promise<void> => this.enqueue(`load:${only ?? 'all'}`, async () => {
    const keys = only ? [only] : Object.keys(endpoints) as Resource[];
    await Promise.all(keys.map(async (resource) => {
      this.publish({ resources: { ...this.state.resources, [resource]: { loading: true } } });
      try {
        const [path, field] = endpoints[resource];
        const result = await this.request<Record<string, WorkspaceData[Resource]>>('GET', path);
        let records = result[field];
        if (!Array.isArray(records)) throw new Error('The server returned an invalid list.');
        if (resource === 'notes') {
          const listed = records as Note[];
          // Locked list entries never contain content. Re-read only notes with current access.
          records = await Promise.all(listed.map(async (item) => {
            const note = this.normalizeNote(item);
            if (!note.locked) this.forgetNoteAccess(note.id);
            if (!note.locked || !this.accessHeaders(note.id)) return this.drafts.has(note.id)
              ? this.state.notes.find((n) => n.id === note.id) ?? note : note;
            try {
              const { note: full } = await this.request<{ note: Note }>('GET', `/notes/${note.id}`, undefined, this.accessHeaders(note.id));
              return this.drafts.has(note.id) ? this.state.notes.find((n) => n.id === note.id) ?? this.normalizeNote(full)
                : this.normalizeNote(full);
            } catch { this.maskNote(note.id); return note; }
          }));
        }
        if (resource === 'cards') records = (records as KanbanCard[]).map((card) => ({ ...card,
          attachments: this.state.cards.find((item) => item.id === card.id)?.attachments ?? card.attachments }));
        if (resource === 'documents') records = (records as LibraryDocument[]).map((doc) => {
          const local = this.state.documents.find((item) => item.id === doc.id);
          return local?.url.startsWith('blob:') ? { ...doc, url: local.url } : doc;
        });
        this.publish({ [resource]: records, resources: { ...this.state.resources, [resource]: { loading: false } } });
      } catch (error) {
        this.publish({ resources: { ...this.state.resources, [resource]: { loading: false, error: message(error) } } });
      }
    }));
  }, true);
  create<K extends Resource>(resource: K, field: string, body: unknown): Promise<WorkspaceData[K][number]> {
    return this.enqueue(`create:${resource}:${JSON.stringify(body)}`, async () => {
      const result = await this.request<Record<string, WorkspaceData[K][number]> & { card?: KanbanCard }>('POST', endpoints[resource][0], body);
      this.upsert(resource, result[field]);
      if (resource === 'events' && result.card) this.upsert('cards', result.card);
      return result[field];
    }, true);
  }
  patch<K extends Resource>(resource: K, field: string, id: string, body: unknown,
    options?: { silentSuccess?: boolean }): Promise<WorkspaceData[K][number]> {
    return this.enqueue(`save:${resource}:${id}`, async () => {
      const result = await this.request<Record<string, WorkspaceData[K][number]> & { card?: KanbanCard; previousCard?: KanbanCard; event?: CalendarEvent }>(
        'PATCH', `${endpoints[resource][0]}/${id}`, body);
      this.upsert(resource, result[field]);
      if (resource === 'cards' && result.event) this.upsert('events', result.event);
      if (resource === 'events' && result.card) this.upsert('cards', result.card);
      if (resource === 'events' && result.previousCard) this.upsert('cards', result.previousCard);
      return result[field];
    }, false, !options?.silentSuccess);
  }
  delete = (resource: Resource, id: string): Promise<void> => {
    const noteIds = resource === 'notes' ? [id] : resource === 'noteFolders'
      ? this.state.notes.filter((note) => note.folderId === id).map((note) => note.id) : [];
    noteIds.forEach((noteId) => this.deletingNotes.add(noteId));
    return this.observed((async () => {
      try {
        await Promise.all(noteIds.map((noteId) => this.flushNote(noteId)));
        await this.enqueue(`delete:${resource}:${id}`, async () => {
          const result = await this.request<{ cards?: { id: string; linkedEventId: null }[];
            events?: { id: string; linkedCardId: null }[] } | undefined>('DELETE', `${endpoints[resource][0]}/${id}`, undefined,
            resource === 'notes' ? this.accessHeaders(id) : undefined);
          const removedCardIds = resource === 'boards' ? this.state.cards.filter((card) => card.boardId === id).map((card) => card.id)
            : resource === 'cards' ? [id] : [];
          this.remove(resource, (item) => item.id === id);
          if (resource === 'boards') this.publish({ cards: this.state.cards.filter((card) => card.boardId !== id) });
          if (removedCardIds.length) this.publish({ events: this.state.events.map((event) => removedCardIds.includes(event.linkedCardId ?? '') ? { ...event, linkedCardId: null } : event) });
          if (resource === 'events') this.publish({ cards: this.state.cards.map((card) => card.linkedEventId === id ? { ...card, linkedEventId: null } : card) });
          if (resource === 'calendars') this.publish({ events: this.state.events.filter((event) => event.calendarId !== id) });
          if (result?.events?.length) this.publish({ events: this.state.events.map((event) =>
            result.events!.some((changed) => changed.id === event.id) ? { ...event, linkedCardId: null } : event) });
          if (result?.cards?.length) this.publish({ cards: this.state.cards.map((card) =>
            result.cards!.some((changed) => changed.id === card.id) ? { ...card, linkedEventId: null } : card) });
          if (resource === 'noteFolders') this.publish({ notes: this.state.notes.filter((note) => note.folderId !== id) });
          if (resource === 'bookmarkGroups') this.publish({ bookmarks: this.state.bookmarks.filter((item) => item.groupId !== id) });
          if (resource === 'shelves') this.publish({ documents: this.state.documents.filter((item) => item.shelfId !== id) });
          noteIds.forEach((noteId) => { this.clearDraft(noteId); this.maskNote(noteId); });
        }, true);
      } finally { noteIds.forEach((noteId) => this.deletingNotes.delete(noteId)); }
    })());
  };
  boardAction = (boardId: string, method: 'POST' | 'PATCH' | 'DELETE', suffix: string, body?: unknown): Promise<Board> =>
    this.enqueue(`board:${method}:${boardId}:${suffix}:${JSON.stringify(body)}`, async () => {
      const result = await this.request<{ board: Board; events?: { id: string; linkedCardId: null }[] }>(method, `/boards/${boardId}/${suffix}`, body);
      const board = result.board;
      this.upsert('boards', board);
      if (method === 'DELETE') {
        const columnId = suffix.split('/')[1];
        const removed = this.state.cards.filter((card) => card.boardId === boardId && card.columnId === columnId);
        this.publish({ cards: this.state.cards.filter((card) => !removed.includes(card)),
          events: this.state.events.map((event) => removed.some((card) => card.id === event.linkedCardId) ? { ...event, linkedCardId: null } : event) });
        if (result.events?.length) this.publish({ events: this.state.events.map((event) =>
          result.events!.some((changed) => changed.id === event.id) ? { ...event, linkedCardId: null } : event) });
      }
      return board;
    }, true);
  toggleCalendar = (id: string) => this.enqueue(`calendar:${id}`, async () => {
    const calendar = this.entry('calendars', id);
    const result = await this.request<{ calendar: CalendarSource }>('PATCH', `/calendars/${id}`, { visible: !calendar.visible });
    this.upsert('calendars', result.calendar); return result.calendar;
  }, true);
  moveCard = (id: string, columnId: string, beforeId: string | null) => this.enqueue(`move:${id}`, async () => {
    const moving = this.entry('cards', id);
    const column = this.state.cards.filter((card) => card.id !== id && card.boardId === moving.boardId && card.columnId === columnId)
      .sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
    const index = beforeId ? column.findIndex((card) => card.id === beforeId) : -1;
    const position = index < 0 ? (column[column.length - 1]?.position ?? column.length * 1000) + 1000
      : ((column[index - 1]?.position ?? 0) + (column[index].position ?? (index + 1) * 1000)) / 2;
    const { card } = await this.request<{ card: KanbanCard }>('PATCH', `/cards/${id}/move`, { columnId, position });
    this.upsert('cards', card);
    this.publish({ cards: [...this.state.cards].sort((a, b) => (a.position ?? 0) - (b.position ?? 0)) });
    return card;
  });
  linkCard = (id: string, linked: boolean) => this.enqueue(`link:${linked ? 'add' : 'remove'}:${id}`, async () => {
    const result = await this.request<{ card: KanbanCard; event?: CalendarEvent; deletedEventId?: string }>(linked ? 'POST' : 'DELETE',
      `/cards/${id}/link-event${linked ? '' : '?deleteEvent=false'}`, linked ? { calendarId: this.state.calendars[0]?.id } : undefined);
    this.upsert('cards', result.card);
    if (result.event) this.upsert('events', result.event);
    if (result.deletedEventId) this.remove('events', (event) => event.id === result.deletedEventId);
    return result.card;
  }, true);
  private noteStatus(id: string, status: SaveStatus, error?: string) {
    this.publish({ noteSaves: { ...this.state.noteSaves, [id]: { status, error } } });
  }
  updateNote = (id: string, patch: NotePatch): Promise<Note> => {
    try {
      this.writable();
      if (this.deletingNotes.has(id)) throw new Error('This note is being deleted.');
      const note = this.entry('notes', id);
      if (note.locked && !this.accessHeaders(id)) throw new Error('Unlock this note before editing it.');
      const draft = this.drafts.get(id) ?? { patch: {}, waiters: [] };
      draft.patch = { ...draft.patch, ...patch };
      this.drafts.set(id, draft);
      this.upsert('notes', { ...note, ...patch });
      this.noteStatus(id, 'saving');
      clearTimeout(draft.timer);
      draft.timer = setTimeout(() => { void this.flushNote(id); }, this.debounceMs);
      return this.observed(new Promise<Note>((resolve, reject) => draft.waiters.push({ resolve, reject })));
    } catch (error) { return this.observed(Promise.reject(error)); }
  };
  flushNote = (id: string): Promise<Note> => {
    const draft = this.drafts.get(id);
    if (!draft) {
      try { return Promise.resolve(this.entry('notes', id)); }
      catch (error) { return this.observed(Promise.reject(error)); }
    }
    clearTimeout(draft.timer);
    if (draft.saving) return draft.saving;
    const patch = draft.patch;
    draft.patch = {};
    const waiters = draft.waiters.splice(0);
    this.noteStatus(id, 'saving');
    const promise = this.enqueue(`save:notes:${id}`, async () => {
      const { note } = await this.request<{ note: Note }>('PATCH', `/notes/${id}`, patch, this.accessHeaders(id));
      this.upsert('notes', note.locked && !this.accessHeaders(id)
        ? { ...note, html: '', items: [] } : { ...note, ...draft.patch });
      return note;
    }).then(async (note) => {
      waiters.forEach((waiter) => waiter.resolve(note));
      draft.saving = undefined;
      if (Object.keys(draft.patch).length) return this.flushNote(id);
      this.drafts.delete(id);
      this.noteStatus(id, 'saved');
      return note;
    }, (error: unknown) => {
      draft.patch = { ...patch, ...draft.patch };
      draft.saving = undefined;
      clearTimeout(draft.timer);
      [...waiters, ...draft.waiters.splice(0)].forEach((waiter) => waiter.reject(error));
      this.noteStatus(id, 'error', message(error));
      throw error;
    });
    draft.saving = promise;
    return this.observed(promise);
  };
  flushNotes = () => this.observed(Promise.all([...this.drafts.keys()].map(this.flushNote)).then(() => undefined));
  private clearDraft(id: string) {
    const draft = this.drafts.get(id); clearTimeout(draft?.timer);
    this.drafts.delete(id);
    const noteSaves = { ...this.state.noteSaves }; delete noteSaves[id]; this.publish({ noteSaves });
  }
  protectNote = (id: string, locked: boolean, passcode: string) => this.observed((async () => {
    await this.flushNote(id);
    return this.enqueue(`protect:${id}`, async () => {
      const { note } = await this.request<{ note: Note }>('POST', `/notes/${id}/${locked ? 'lock' : 'remove-lock'}`, { passcode });
      this.maskNote(id);
      this.upsert('notes', this.normalizeNote(note)); return this.normalizeNote(note);
    }, true);
  })());
  unlockNote = (id: string, passcode: string) => this.enqueue(`unlock:${id}`, async () => {
    const { note, accessToken, expiresAt } = await this.request<{ note: Note; accessToken: string; expiresAt: number }>(
      'POST', `/notes/${id}/access`, { passcode });
    this.maskNote(id);
    const timer = setTimeout(() => this.maskNote(id), Math.max(0, expiresAt - Date.now()));
    this.noteAccess.set(id, { token: accessToken, expiresAt, timer });
    this.publish({ unlockedNotes: { ...this.state.unlockedNotes, [id]: expiresAt } });
    this.upsert('notes', this.normalizeNote(note));
    return this.normalizeNote(note);
  });
  relockNote = async (id: string) => { await this.flushNote(id); this.maskNote(id); };
  hasUnsavedChanges = () => this.drafts.size > 0 || this.state.pending > 0;
  prepareSignOut = async () => {
    this.closing = true;
    this.publish({ signingOut: true });
    try {
      await this.flushNotes(); await this.tail;
      if (Object.keys(this.state.errors).length) throw new Error('Some changes could not be confirmed. Review the workspace errors before signing out.');
    }
    finally { this.closing = false; this.publish({ signingOut: false }); }
  };
  addAttachments = (id: string, files: FileList | File[]) => {
    const card = this.entry('cards', id);
    const attachments = Array.from(files).map((file) => {
      const url = URL.createObjectURL(file); this.urls.add(url);
      return { id: crypto.randomUUID(), name: file.name, size: file.size, url };
    });
    this.publish({ cards: this.state.cards.map((item) => item.id === id ? { ...item, attachments: [...card.attachments, ...attachments] } : item) });
  };
  removeAttachment = (id: string, attachmentId: string) => {
    const card = this.entry('cards', id);
    this.publish({ cards: this.state.cards.map((item) => item.id === id ? { ...item, attachments: card.attachments.filter((a) => a.id !== attachmentId) } : item) });
  };
  addDocuments = (shelfId: string, files: FileList): Promise<number> => {
    // Capture before a file input resets or a drag event leaves protected mode.
    const selected = Array.from(files);
    return this.enqueue(`documents:${shelfId}`, async () => {
    let saved = 0;
    for (const file of selected) {
      try {
        const { document } = await this.request<{ document: LibraryDocument }>('POST', '/documents', {
          shelfId, name: file.name, ext: file.name.split('.').pop()?.toLowerCase() ?? '', size: file.size,
          uploadedAt: new Date().toISOString(), url: '', starred: false,
        });
        const url = URL.createObjectURL(file); this.urls.add(url);
        this.upsert('documents', { ...document, url }); saved++;
      } catch (error) { throw new Error(`${saved} of ${selected.length} file records saved. ${message(error)} Only retry the remaining files.`); }
    }
    return saved;
    });
  };
  dispose = () => {
    this.controller.abort();
    this.noteAccess.forEach((access) => clearTimeout(access.timer));
    this.noteAccess.clear();
    this.state.notes = this.state.notes.map((note) => note.locked ? { ...note, html: '', items: [] } : note);
    if (this.drafts.size) queueMicrotask(() => this.onSessionEnded?.());
    for (const draft of this.drafts.values()) {
      clearTimeout(draft.timer);
      draft.waiters.forEach((waiter) => waiter.reject(new Error('Workspace session ended.')));
    }
    this.drafts.clear();
    this.urls.forEach((url) => URL.revokeObjectURL(url)); this.urls.clear();
    this.listeners.clear();
    this.mutationListeners.clear();
  };
}
