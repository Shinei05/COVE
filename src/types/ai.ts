// ---------------------------------------------------------------------------
// AI Integration — Types
//
// Defines the structured action types and response schema that Cove AI produces
// and consumes. Supports Q&A/Synthesis, Automations, and Workspace CRUD operations.
// ---------------------------------------------------------------------------

// ─── Event Actions ──────────────────────────────────────────────────────────

export interface AiCreateEvent {
  type: 'create_event';
  title: string;
  calendarId: string;
  start: string;           // yyyy-MM-dd'T'HH:mm
  end: string;
  allDay: boolean;
  notes?: string;
  location?: string;
}

export interface AiUpdateEvent {
  type: 'update_event';
  eventId: string;
  title?: string;
  calendarId?: string;
  start?: string;
  end?: string;
  allDay?: boolean;
  notes?: string;
  location?: string;
}

export interface AiDeleteEvent {
  type: 'delete_event';
  eventId: string;
  title: string;
}

// ─── Kanban Board & Card Actions ───────────────────────────────────────────

export interface AiCreateBoard {
  type: 'create_board';
  name: string;
  description?: string;
  columns?: string[];
  initialCards?: { title: string; columnTitle?: string; description?: string }[];
}

export interface AiCreateCard {
  type: 'create_card';
  title: string;
  boardId: string;
  columnId: string;
  description?: string;
  dueDate?: string;        // yyyy-MM-dd
}

export interface AiUpdateCard {
  type: 'update_card';
  cardId: string;
  title?: string;
  boardId?: string;
  columnId?: string;
  description?: string;
  dueDate?: string;
  completed?: boolean;
}

export interface AiDeleteCard {
  type: 'delete_card';
  cardId: string;
  title: string;
  boardName?: string;
}

// ─── Note Actions ──────────────────────────────────────────────────────────

export interface AiCreateNote {
  type: 'create_note';
  title: string;
  folderId: string;
  kind: 'doc' | 'checklist';
  content: string;         // HTML for doc, semicolon-separated items for checklist
}

export interface AiUpdateNote {
  type: 'update_note';
  noteId: string;
  title?: string;
  folderId?: string;
  content?: string;
}

export interface AiDeleteNote {
  type: 'delete_note';
  noteId: string;
  title: string;
}

// ─── Bookmark Actions ──────────────────────────────────────────────────────

export interface AiCreateBookmark {
  type: 'create_bookmark';
  groupId: string;
  url: string;
  title?: string;
}

export interface AiDeleteBookmark {
  type: 'delete_bookmark';
  bookmarkId: string;
  title: string;
}

// ─── Union Types ───────────────────────────────────────────────────────────

export type AiAction =
  | AiCreateEvent
  | AiUpdateEvent
  | AiDeleteEvent
  | AiCreateBoard
  | AiCreateCard
  | AiUpdateCard
  | AiDeleteCard
  | AiCreateNote
  | AiUpdateNote
  | AiDeleteNote
  | AiCreateBookmark
  | AiDeleteBookmark;

export interface AiResponse {
  message?: string;        // Direct answer, executive summary, or explanation
  actions?: AiAction[];    // Workspace actions to execute/confirm
}

export type AiExecutionResult =
  | { ok: true; message?: string; actions: AiAction[] }
  | { ok: false; error: string };

export type AiActionStatus = 'pending' | 'saving' | 'success' | 'failed' | 'skipped';

/** Persisted AI config (mirrors the UserAiConfig Prisma model). */
export interface AiConfig {
  enabled: boolean;
  provider: string;
  ollamaUrl: string;
  ollamaModel: string;
}

export const DEFAULT_AI_CONFIG: AiConfig = {
  enabled: false,
  provider: 'ollama',
  ollamaUrl: 'http://localhost:11434',
  ollamaModel: '',
};
