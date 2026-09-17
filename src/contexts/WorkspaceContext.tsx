import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { addMinutes, differenceInMinutes, format } from 'date-fns';
import type { CalendarEvent, CalendarSource } from '../types/calendar';
import type { Board, BoardLabel, KanbanCard } from '../types/kanban';
import type { Note, NoteFolder, NoteKind } from '../types/notes';
import type { Bookmark, BookmarkGroup } from '../types/bookmarks';
import type { LibraryDocument, LibraryShelf } from '../types/library';
import { api } from '../lib/api';
import { uid } from '../utils/id';
import { localISO, parseLocal } from '../utils/date';
import { deriveTitle, faviconFor, normalizeUrl } from '../utils/url';

export type NewEvent = Omit<CalendarEvent, 'id'>;

interface WorkspaceValue {
  calendars: CalendarSource[];
  events: CalendarEvent[];
  boards: Board[];
  cards: KanbanCard[];
  noteFolders: NoteFolder[];
  notes: Note[];
  bookmarkGroups: BookmarkGroup[];
  bookmarks: Bookmark[];
  shelves: LibraryShelf[];
  documents: LibraryDocument[];

  toggleCalendar: (id: string) => void;
  addCalendar: (name: string, color: string) => void;
  createEvent: (draft: NewEvent) => CalendarEvent;
  updateEvent: (id: string, patch: Partial<CalendarEvent>) => void;
  deleteEvent: (id: string) => void;
  rescheduleEvent: (id: string, nextStart: Date) => void;

  createBoard: (name: string, description: string) => Board;
  updateBoard: (id: string, patch: Partial<Pick<Board, 'name' | 'description'>>) => void;
  deleteBoard: (id: string) => void;
  addColumn: (boardId: string, title: string) => void;
  renameColumn: (boardId: string, columnId: string, title: string) => void;
  deleteColumn: (boardId: string, columnId: string) => void;
  addLabel: (boardId: string, label: Omit<BoardLabel, 'id'>) => void;

  createCard: (boardId: string, columnId: string, title: string) => KanbanCard;
  updateCard: (id: string, patch: Partial<KanbanCard>) => void;
  deleteCard: (id: string) => void;
  moveCard: (cardId: string, toColumnId: string, beforeCardId: string | null) => void;
  attachToCard: (cardId: string, files: FileList) => void;
  setCardCalendarLink: (cardId: string, linked: boolean) => void;

  createNoteFolder: (name: string) => NoteFolder;
  renameNoteFolder: (id: string, name: string) => void;
  deleteNoteFolder: (id: string) => void;
  createNote: (folderId: string, kind: NoteKind) => Note;
  updateNote: (id: string, patch: Partial<Note>) => void;
  deleteNote: (id: string) => void;

  createBookmarkGroup: (name: string) => BookmarkGroup;
  deleteBookmarkGroup: (id: string) => void;
  addBookmark: (groupId: string, url: string, meta?: {title?: string;favicon?: string;}) => void;
  updateBookmark: (id: string, patch: Partial<Bookmark>) => void;
  deleteBookmark: (id: string) => void;

  createShelf: (name: string, description: string) => LibraryShelf;
  deleteShelf: (id: string) => void;
  addDocuments: (shelfId: string, files: FileList) => number;
  updateDocument: (id: string, patch: Partial<LibraryDocument>) => void;
  deleteDocument: (id: string) => void;
}

const WorkspaceContext = createContext<WorkspaceValue | null>(null);

const nowISO = () => localISO(new Date());

export function WorkspaceProvider({ children }: {children: React.ReactNode;}) {
  const [calendars, setCalendars] = useState<CalendarSource[]>([]);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [boards, setBoards] = useState<Board[]>([]);
  const [cards, setCards] = useState<KanbanCard[]>([]);
  const [noteFolders, setNoteFolders] = useState<NoteFolder[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [bookmarkGroups, setBookmarkGroups] = useState<BookmarkGroup[]>([]);
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [shelves, setShelves] = useState<LibraryShelf[]>([]);
  const [documents, setDocuments] = useState<LibraryDocument[]>([]);

  /* ------------------------------ calendar ------------------------------ */

  // Fetch calendars, events, boards and cards from the API on mount
  useEffect(() => {
    api.get<{ calendars: CalendarSource[] }>('/calendars')
      .then(({ calendars: data }) => setCalendars(data))
      .catch(() => {});

    api.get<{ events: CalendarEvent[] }>('/events')
      .then(({ events: data }) => setEvents(data))
      .catch(() => {});

    api.get<{ boards: Board[] }>('/boards')
      .then(({ boards: data }) => setBoards(data))
      .catch(() => {});

    api.get<{ cards: KanbanCard[] }>('/cards')
      .then(({ cards: data }) => setCards(data))
      .catch(() => {});

    api.get<{ folders: NoteFolder[] }>('/note-folders')
      .then(({ folders }) => setNoteFolders(folders))
      .catch(() => {});

    api.get<{ notes: Note[] }>('/notes')
      .then(({ notes: data }) => setNotes(data))
      .catch(() => {});

    api.get<{ groups: BookmarkGroup[] }>('/bookmark-groups')
      .then(({ groups }) => setBookmarkGroups(groups))
      .catch(() => {});

    api.get<{ bookmarks: Bookmark[] }>('/bookmarks')
      .then(({ bookmarks: data }) => setBookmarks(data))
      .catch(() => {});

    api.get<{ shelves: LibraryShelf[] }>('/shelves')
      .then(({ shelves: data }) => setShelves(data))
      .catch(() => {});

    api.get<{ documents: LibraryDocument[] }>('/documents')
      .then(({ documents: data }) => setDocuments(data))
      .catch(() => {});
  }, []);

  const toggleCalendar = useCallback((id: string) => {
    // Optimistic update
    setCalendars((prev) => prev.map((c) => c.id === id ? { ...c, visible: !c.visible } : c));
    const cal = calendars.find((c) => c.id === id);
    if (cal) api.patch(`/calendars/${id}`, { visible: !cal.visible }).catch(() => {});
  }, [calendars]);

  const addCalendar = useCallback((name: string, color: string) => {
    api.post<{ calendar: CalendarSource }>('/calendars', { name, color })
      .then(({ calendar }) => setCalendars((prev) => [...prev, calendar]))
      .catch(() => {});
  }, []);

  const createEvent = useCallback((draft: NewEvent): CalendarEvent => {
    // Optimistic: create a temporary local event immediately for UI responsiveness
    const tempId = `temp_${Date.now()}`;
    const tempEvent: CalendarEvent = { ...draft, id: tempId };
    setEvents((prev) => [...prev, tempEvent]);

    api.post<{ event: CalendarEvent }>('/events', draft)
      .then(({ event }) => {
        // Replace temp event with the server-assigned one
        setEvents((prev) => prev.map((e) => e.id === tempId ? event : e));
        if (draft.linkedCardId) {
          setCards((prev) =>
            prev.map((c) => c.id === draft.linkedCardId ? { ...c, linkedEventId: event.id } : c)
          );
        }
      })
      .catch(() => {
        setEvents((prev) => prev.filter((e) => e.id !== tempId));
      });

    return tempEvent;
  }, []);

  const updateEvent = useCallback((id: string, patch: Partial<CalendarEvent>) => {
    // Optimistic update on the event
    setEvents((prev) => prev.map((e) => e.id === id ? { ...e, ...patch } : e));
    // Phase 7: server propagates title/start changes to the linked card;
    // apply the returned card if present
    api.patch<{ event: CalendarEvent; card?: KanbanCard }>(`/events/${id}`, patch)
      .then(({ event, card }) => {
        setEvents((prev) => prev.map((e) => e.id === id ? event : e));
        if (card) setCards((prev) => prev.map((c) => c.id === card.id ? card : c));
      })
      .catch(() => {});
  }, []);

  const deleteEvent = useCallback((id: string) => {
    setEvents((prev) => prev.filter((e) => e.id !== id));
    // Phase 7: server clears the card's linkedEventId before deleting;
    // apply it locally too so UI is consistent without a refetch
    setCards((prev) => prev.map((c) => c.linkedEventId === id ? { ...c, linkedEventId: null } : c));
    api.delete(`/events/${id}`).catch(() => {});
  }, []);

  const rescheduleEvent = useCallback((id: string, nextStart: Date) => {
    const day = format(nextStart, 'yyyy-MM-dd');
    const duration = (() => {
      const ev = events.find((e) => e.id === id);
      return ev ? differenceInMinutes(parseLocal(ev.end), parseLocal(ev.start)) : 60;
    })();
    const nextEnd = addMinutes(nextStart, duration);
    const patch = { start: localISO(nextStart), end: localISO(nextEnd) };

    // Optimistic update on the event
    setEvents((prev) => prev.map((e) => e.id === id ? { ...e, ...patch } : e));
    // Phase 7: server propagates start change to linked card's dueDate
    api.patch<{ event: CalendarEvent; card?: KanbanCard }>(`/events/${id}`, patch)
      .then(({ event, card }) => {
        setEvents((prev) => prev.map((e) => e.id === id ? event : e));
        if (card) setCards((prev) => prev.map((c) => c.id === card.id ? card : c));
        else {
          // Fallback: keep local optimistic sync in case server returned no card
          setCards((prev) => prev.map((c) => c.linkedEventId === id ? { ...c, dueDate: day } : c));
        }
      })
      .catch(() => {});
  }, [events]);

  /* ------------------------------- boards ------------------------------- */

  const createBoard = useCallback((name: string, description: string) => {
    api.post<{ board: Board }>('/boards', { name, description })
      .then(({ board }) => setBoards((prev) => [...prev, board]))
      .catch(() => {});
    // Return optimistic placeholder — caller may not use the return value
    const tempBoard: Board = {
      id: `temp_${Date.now()}`, name, description,
      columns: [
        { id: `col_a`, title: 'To do' },
        { id: `col_b`, title: 'In progress' },
        { id: `col_c`, title: 'Done' },
      ],
      labels: [
        { id: `lbl_a`, name: 'Priority', color: '#c0392f' },
        { id: `lbl_b`, name: 'Nice to have', color: '#2563c9' },
      ],
    };
    return tempBoard;
  }, []);

  const updateBoard = useCallback<WorkspaceValue['updateBoard']>((id, patch) => {
    setBoards((prev) => prev.map((b) => b.id === id ? { ...b, ...patch } : b));
    api.patch(`/boards/${id}`, patch).catch(() => {});
  }, []);

  const deleteBoard = useCallback((id: string) => {
    setBoards((prev) => prev.filter((b) => b.id !== id));
    setCards((prev) => prev.filter((c) => c.boardId !== id));
    api.delete(`/boards/${id}`).catch(() => {});
  }, []);

  const addColumn = useCallback((boardId: string, title: string) => {
    api.post<{ board: Board }>(`/boards/${boardId}/columns`, { title })
      .then(({ board }) => setBoards((prev) => prev.map((b) => b.id === boardId ? board : b)))
      .catch(() => {});
  }, []);

  const renameColumn = useCallback((boardId: string, columnId: string, title: string) => {
    setBoards((prev) =>
      prev.map((b) =>
        b.id === boardId
          ? { ...b, columns: b.columns.map((c) => c.id === columnId ? { ...c, title } : c) }
          : b
      )
    );
    api.patch(`/boards/${boardId}/columns/${columnId}`, { title }).catch(() => {});
  }, []);

  const deleteColumn = useCallback((boardId: string, columnId: string) => {
    setBoards((prev) =>
      prev.map((b) => b.id === boardId ? { ...b, columns: b.columns.filter((c) => c.id !== columnId) } : b)
    );
    setCards((prev) => prev.filter((c) => c.columnId !== columnId));
    api.delete(`/boards/${boardId}/columns/${columnId}`).catch(() => {});
  }, []);

  const addLabel = useCallback<WorkspaceValue['addLabel']>((boardId, label) => {
    api.post<{ board: Board }>(`/boards/${boardId}/labels`, label)
      .then(({ board }) => setBoards((prev) => prev.map((b) => b.id === boardId ? board : b)))
      .catch(() => {});
  }, []);

  /* -------------------------------- cards ------------------------------- */

  const createCard = useCallback((boardId: string, columnId: string, title: string) => {
    const tempId = `temp_${Date.now()}`;
    const tempCard: KanbanCard = {
      id: tempId, boardId, columnId, title, description: '',
      dueDate: null, labelIds: [], attachments: [], linkedEventId: null,
      createdAt: nowISO(), completed: false,
    };
    setCards((prev) => [...prev, tempCard]);

    api.post<{ card: KanbanCard }>('/cards', { boardId, columnId, title })
      .then(({ card }) => setCards((prev) => prev.map((c) => c.id === tempId ? card : c)))
      .catch(() => setCards((prev) => prev.filter((c) => c.id !== tempId)));

    return tempCard;
  }, []);

  const updateCard = useCallback(
    (id: string, patch: Partial<KanbanCard>) => {
      // Optimistic update on the card
      setCards((prev) => prev.map((c) => c.id === id ? { ...c, ...patch } : c));
      // Phase 7: server propagates title/dueDate to linked event;
      // apply the returned event if present
      api.patch<{ card: KanbanCard; event?: CalendarEvent }>(`/cards/${id}`, patch)
        .then(({ card, event }) => {
          setCards((prev) => prev.map((c) => c.id === id ? card : c));
          if (event) setEvents((prev) => prev.map((e) => e.id === event.id ? event : e));
        })
        .catch(() => {});
    },
    []
  );

  const deleteCard = useCallback((id: string) => {
    setCards((prev) => prev.filter((c) => c.id !== id));
    // Phase 7: server clears the event's linkedCardId before deleting the card;
    // apply it locally so the calendar view updates without a refetch
    setEvents((prev) => prev.map((e) => e.linkedCardId === id ? { ...e, linkedCardId: null } : e));
    api.delete(`/cards/${id}`).catch(() => {});
  }, []);

  const moveCard = useCallback<WorkspaceValue['moveCard']>((cardId, toColumnId, beforeCardId) => {
    setCards((prev) => {
      const moving = prev.find((c) => c.id === cardId);
      if (!moving) return prev;
      const rest = prev.filter((c) => c.id !== cardId);
      const updated: KanbanCard = { ...moving, columnId: toColumnId };

      let newPosition: number;
      if (!beforeCardId) {
        const colCards = rest.filter((c) => c.columnId === toColumnId);
        const last = colCards[colCards.length - 1];
        newPosition = (last ? (last as KanbanCard & { position?: number }).position ?? colCards.length * 1000 : 0) + 1000;
        const lastIndex = rest.reduce((acc, card, index) => card.columnId === toColumnId ? index : acc, -1);
        if (lastIndex === -1) {
          api.patch(`/cards/${cardId}/move`, { columnId: toColumnId, position: newPosition }).catch(() => {});
          return [...rest, updated];
        }
        api.patch(`/cards/${cardId}/move`, { columnId: toColumnId, position: newPosition }).catch(() => {});
        return [...rest.slice(0, lastIndex + 1), updated, ...rest.slice(lastIndex + 1)];
      }

      const targetIndex = rest.findIndex((c) => c.id === beforeCardId);
      const before = targetIndex > 0 ? rest[targetIndex - 1] : null;
      const after = rest[targetIndex];
      const bPos = (before as KanbanCard & { position?: number } | null)?.position ?? 0;
      const aPos = (after as KanbanCard & { position?: number })?.position ?? bPos + 2000;
      newPosition = (bPos + aPos) / 2;

      api.patch(`/cards/${cardId}/move`, { columnId: toColumnId, position: newPosition }).catch(() => {});
      if (targetIndex === -1) return [...rest, updated];
      return [...rest.slice(0, targetIndex), updated, ...rest.slice(targetIndex)];
    });
  }, []);

  const attachToCard = useCallback((cardId: string, files: FileList) => {
    const added = Array.from(files).map((file) => ({
      id: uid('att'),
      name: file.name,
      size: file.size,
      url: URL.createObjectURL(file)
    }));
    if (added.length === 0) return;
    setCards((prev) =>
    prev.map((c) => c.id === cardId ? { ...c, attachments: [...c.attachments, ...added] } : c)
    );
  }, []);

  const setCardCalendarLink = useCallback<WorkspaceValue['setCardCalendarLink']>(
    (cardId, linked) => {
      if (linked) {
        // Phase 7: POST /cards/:id/link-event — server atomically creates event + updates card
        api.post<{ card: KanbanCard; event: CalendarEvent }>(
          `/cards/${cardId}/link-event`,
          { calendarId: calendars[0]?.id }
        )
          .then(({ card, event }) => {
            setCards((prev) => prev.map((c) => c.id === cardId ? card : c));
            setEvents((prev) => [...prev, event]);
          })
          .catch(() => {});
      } else {
        // Phase 7: DELETE /cards/:id/link-event — server clears both FK fields
        // Optimistic: immediately clear locally
        const card = cards.find((c) => c.id === cardId);
        const prevEventId = card?.linkedEventId;
        setCards((prev) => prev.map((c) => c.id === cardId ? { ...c, linkedEventId: null } : c));
        if (prevEventId) {
          setEvents((prev) => prev.map((e) => e.id === prevEventId ? { ...e, linkedCardId: null } : e));
        }

        api.delete<{ card: KanbanCard; event?: CalendarEvent }>(
          `/cards/${cardId}/link-event?deleteEvent=false`
        )
          .then(({ card: updated, event }) => {
            setCards((prev) => prev.map((c) => c.id === cardId ? updated : c));
            if (event) setEvents((prev) => prev.map((e) => e.id === event.id ? event : e));
          })
          .catch(() => {
            // On failure, restore local state
            if (card) setCards((prev) => prev.map((c) => c.id === cardId ? card : c));
          });
      }
    },
    [cards, calendars]
  );

  /* -------------------------------- notes ------------------------------- */

  // Debounce timer ref for note content auto-save (html / items)
  const noteDebounceRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const createNoteFolder = useCallback((name: string) => {
    const tempId = `temp_${Date.now()}`;
    const tempFolder: NoteFolder = { id: tempId, name };
    setNoteFolders((prev) => [...prev, tempFolder]);

    api.post<{ folder: NoteFolder }>('/note-folders', { name })
      .then(({ folder }) =>
        setNoteFolders((prev) => prev.map((f) => f.id === tempId ? folder : f))
      )
      .catch(() => setNoteFolders((prev) => prev.filter((f) => f.id !== tempId)));

    return tempFolder;
  }, []);

  const renameNoteFolder = useCallback((id: string, name: string) => {
    setNoteFolders((prev) => prev.map((f) => f.id === id ? { ...f, name } : f));
    api.patch(`/note-folders/${id}`, { name }).catch(() => {});
  }, []);

  const deleteNoteFolder = useCallback((id: string) => {
    setNoteFolders((prev) => prev.filter((f) => f.id !== id));
    setNotes((prev) => prev.filter((n) => n.folderId !== id));
    api.delete(`/note-folders/${id}`).catch(() => {});
  }, []);

  const createNote = useCallback((folderId: string, kind: NoteKind) => {
    const tempId = `temp_${Date.now()}`;
    const tempNote: Note = {
      id: tempId, folderId,
      title: kind === 'checklist' ? 'New checklist' : 'Untitled note',
      kind, html: '',
      items: kind === 'checklist' ? [{ id: uid('chk'), text: '', done: false }] : [],
      locked: false, passcode: null, pinned: false,
      createdAt: nowISO(), updatedAt: nowISO(),
    };
    setNotes((prev) => [tempNote, ...prev]);

    api.post<{ note: Note }>('/notes', { folderId, kind })
      .then(({ note }) => setNotes((prev) => prev.map((n) => n.id === tempId ? note : n)))
      .catch(() => setNotes((prev) => prev.filter((n) => n.id !== tempId)));

    return tempNote;
  }, []);

  const updateNote = useCallback((id: string, patch: Partial<Note>) => {
    setNotes((prev) =>
      prev.map((n) => n.id === id ? { ...n, ...patch, updatedAt: nowISO() } : n)
    );

    // Debounce content-heavy fields (html, items) — send immediately for metadata
    const isContentPatch = patch.html !== undefined || patch.items !== undefined;
    if (isContentPatch) {
      const existing = noteDebounceRef.current.get(id);
      if (existing) clearTimeout(existing);
      noteDebounceRef.current.set(
        id,
        setTimeout(() => {
          api.patch(`/notes/${id}`, patch).catch(() => {});
          noteDebounceRef.current.delete(id);
        }, 800)
      );
    } else {
      api.patch(`/notes/${id}`, patch).catch(() => {});
    }
  }, []);

  const deleteNote = useCallback((id: string) => {
    setNotes((prev) => prev.filter((n) => n.id !== id));
    api.delete(`/notes/${id}`).catch(() => {});
  }, []);

  /* ------------------------------ bookmarks ----------------------------- */

  const createBookmarkGroup = useCallback((name: string) => {
    const tempId = `temp_${Date.now()}`;
    const tempGroup: BookmarkGroup = { id: tempId, name };
    setBookmarkGroups((prev) => [...prev, tempGroup]);

    api.post<{ group: BookmarkGroup }>('/bookmark-groups', { name })
      .then(({ group }) =>
        setBookmarkGroups((prev) => prev.map((g) => g.id === tempId ? group : g))
      )
      .catch(() => setBookmarkGroups((prev) => prev.filter((g) => g.id !== tempId)));

    return tempGroup;
  }, []);

  const deleteBookmarkGroup = useCallback((id: string) => {
    setBookmarkGroups((prev) => prev.filter((g) => g.id !== id));
    setBookmarks((prev) => prev.filter((b) => b.groupId !== id));
    api.delete(`/bookmark-groups/${id}`).catch(() => {});
  }, []);

  const addBookmark = useCallback<WorkspaceValue['addBookmark']>((groupId, url, meta) => {
    const normalized = normalizeUrl(url);
    const autoTitle = meta?.title ?? deriveTitle(normalized);
    const tempId = `temp_${Date.now()}`;
    const addedAt = nowISO();
    const tempBookmark: Bookmark = {
      id: tempId, groupId,
      url: normalized,
      title: autoTitle,
      autoTitle,
      customTitle: false,
      favicon: meta?.favicon ?? faviconFor(normalized),
      note: '',
      addedAt,
    };
    setBookmarks((prev) => [tempBookmark, ...prev]);

    api.post<{ bookmark: Bookmark }>('/bookmarks', {
      groupId,
      url: normalized,
      title: autoTitle,
      autoTitle,
      customTitle: false,
      favicon: tempBookmark.favicon,
      note: '',
      addedAt,
    })
      .then(({ bookmark }) =>
        setBookmarks((prev) => prev.map((b) => b.id === tempId ? bookmark : b))
      )
      .catch(() => setBookmarks((prev) => prev.filter((b) => b.id !== tempId)));
  }, []);

  const updateBookmark = useCallback((id: string, patch: Partial<Bookmark>) => {
    setBookmarks((prev) => prev.map((b) => b.id === id ? { ...b, ...patch } : b));
    api.patch(`/bookmarks/${id}`, patch).catch(() => {});
  }, []);

  const deleteBookmark = useCallback((id: string) => {
    setBookmarks((prev) => prev.filter((b) => b.id !== id));
    api.delete(`/bookmarks/${id}`).catch(() => {});
  }, []);

  /* ------------------------------- library ------------------------------ */

  const createShelf = useCallback((name: string, description: string) => {
    const tempId = `temp_${Date.now()}`;
    const tempShelf: LibraryShelf = { id: tempId, name, description };
    setShelves((prev) => [...prev, tempShelf]);

    api.post<{ shelf: LibraryShelf }>('/shelves', { name, description })
      .then(({ shelf }) =>
        setShelves((prev) => prev.map((s) => s.id === tempId ? shelf : s))
      )
      .catch(() => setShelves((prev) => prev.filter((s) => s.id !== tempId)));

    return tempShelf;
  }, []);

  const deleteShelf = useCallback((id: string) => {
    setShelves((prev) => prev.filter((s) => s.id !== id));
    setDocuments((prev) => prev.filter((d) => d.shelfId !== id));
    api.delete(`/shelves/${id}`).catch(() => {});
  }, []);

  const addDocuments = useCallback((shelfId: string, files: FileList) => {
    const uploadedAt = nowISO();
    const tempDocs: LibraryDocument[] = Array.from(files).map((file) => ({
      id: `temp_${Date.now()}_${Math.random()}`,
      shelfId,
      name: file.name,
      ext: file.name.split('.').pop()?.toLowerCase() ?? '',
      size: file.size,
      uploadedAt,
      url: URL.createObjectURL(file),
      starred: false,
    }));
    if (tempDocs.length > 0) setDocuments((prev) => [...tempDocs, ...prev]);

    // Persist each document's metadata to the API (URL stays as blob for now — Phase 5 adds Storage)
    tempDocs.forEach((doc, idx) => {
      const file = Array.from(files)[idx];
      api.post<{ document: LibraryDocument }>('/documents', {
        shelfId: doc.shelfId,
        name: doc.name,
        ext: doc.ext,
        size: doc.size,
        uploadedAt: doc.uploadedAt,
        url: '',           // Phase 5: real signed URL from Supabase Storage
        starred: false,
      })
        .then(({ document: saved }) => {
          // Replace temp record with server-assigned ID; keep the blob URL for this session
          setDocuments((prev) =>
            prev.map((d) => d.id === doc.id ? { ...saved, url: doc.url } : d)
          );
        })
        .catch(() =>
          setDocuments((prev) => prev.filter((d) => d.id !== doc.id))
        );
    });

    return tempDocs.length;
  }, []);

  const updateDocument = useCallback((id: string, patch: Partial<LibraryDocument>) => {
    setDocuments((prev) => prev.map((d) => d.id === id ? { ...d, ...patch } : d));
    api.patch(`/documents/${id}`, patch).catch(() => {});
  }, []);

  const deleteDocument = useCallback((id: string) => {
    setDocuments((prev) => prev.filter((d) => d.id !== id));
    api.delete(`/documents/${id}`).catch(() => {});
  }, []);

  const value = useMemo<WorkspaceValue>(
    () => ({
      calendars,
      events,
      boards,
      cards,
      noteFolders,
      notes,
      bookmarkGroups,
      bookmarks,
      shelves,
      documents,
      toggleCalendar,
      addCalendar,
      createEvent,
      updateEvent,
      deleteEvent,
      rescheduleEvent,
      createBoard,
      updateBoard,
      deleteBoard,
      addColumn,
      renameColumn,
      deleteColumn,
      addLabel,
      createCard,
      updateCard,
      deleteCard,
      moveCard,
      attachToCard,
      setCardCalendarLink,
      createNoteFolder,
      renameNoteFolder,
      deleteNoteFolder,
      createNote,
      updateNote,
      deleteNote,
      createBookmarkGroup,
      deleteBookmarkGroup,
      addBookmark,
      updateBookmark,
      deleteBookmark,
      createShelf,
      deleteShelf,
      addDocuments,
      updateDocument,
      deleteDocument
    }),
    [
    calendars,
    events,
    boards,
    cards,
    noteFolders,
    notes,
    bookmarkGroups,
    bookmarks,
    shelves,
    documents,
    toggleCalendar,
    addCalendar,
    createEvent,
    updateEvent,
    deleteEvent,
    rescheduleEvent,
    createBoard,
    updateBoard,
    deleteBoard,
    addColumn,
    renameColumn,
    deleteColumn,
    addLabel,
    createCard,
    updateCard,
    deleteCard,
    moveCard,
    attachToCard,
    setCardCalendarLink,
    createNoteFolder,
    renameNoteFolder,
    deleteNoteFolder,
    createNote,
    updateNote,
    deleteNote,
    createBookmarkGroup,
    deleteBookmarkGroup,
    addBookmark,
    updateBookmark,
    deleteBookmark,
    createShelf,
    deleteShelf,
    addDocuments,
    updateDocument,
    deleteDocument]

  );

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace(): WorkspaceValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used inside WorkspaceProvider');
  return ctx;
}