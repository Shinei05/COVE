import type { AiAction } from '../types/ai';
import type { WorkspaceSnapshot } from './aiPrompt';

type DeleteAction = Extract<AiAction, { type: 'delete_card' | 'delete_event' | 'delete_note' | 'delete_bookmark' }>;
type DeleteWorkspace = Pick<WorkspaceSnapshot, 'boards' | 'cards' | 'calendars' | 'events' | 'noteFolders' | 'notes' | 'bookmarkGroups' | 'bookmarks'>;

export interface DeletePreview {
  title: string;
  context?: string;
  description?: string;
  details?: string;
}

/** Display saved workspace data, never an AI-generated label, for destructive actions. */
export function getDeletePreview(action: DeleteAction, ws: DeleteWorkspace): DeletePreview | null {
  switch (action.type) {
    case 'delete_card': {
      const card = ws.cards.find((item) => item.id === action.cardId);
      if (!card) return null;
      const board = ws.boards.find((item) => item.id === card.boardId);
      const column = board?.columns.find((item) => item.id === card.columnId);
      return {
        title: card.title,
        context: [board?.name, column?.title].filter(Boolean).join(' · '),
        description: card.description?.trim() || undefined,
        details: [card.dueDate ? `Due ${card.dueDate}` : undefined, card.completed ? 'Completed' : undefined].filter(Boolean).join(' · ') || undefined,
      };
    }
    case 'delete_event': {
      const event = ws.events.find((item) => item.id === action.eventId);
      if (!event) return null;
      return { title: event.title, context: ws.calendars.find((item) => item.id === event.calendarId)?.name,
        details: event.start.replace('T', ' ') };
    }
    case 'delete_note': {
      const note = ws.notes.find((item) => item.id === action.noteId && !item.locked);
      if (!note) return null;
      return { title: note.title, context: ws.noteFolders.find((item) => item.id === note.folderId)?.name };
    }
    case 'delete_bookmark': {
      const bookmark = ws.bookmarks.find((item) => item.id === action.bookmarkId);
      if (!bookmark) return null;
      return { title: bookmark.title || bookmark.url,
        context: ws.bookmarkGroups.find((item) => item.id === bookmark.groupId)?.name,
        details: bookmark.url };
    }
  }
}

/** Fill required delete labels from the referenced record before validating model output. */
export function resolveDeleteAction(value: unknown, ws?: DeleteWorkspace): unknown {
  if (!ws || !value || typeof value !== 'object' || Array.isArray(value)) return value;
  const action = value as AiAction;
  if (!['delete_card', 'delete_event', 'delete_note', 'delete_bookmark'].includes(action.type)) return value;
  const preview = getDeletePreview(action as DeleteAction, ws);
  return preview ? { ...value, title: preview.title } : value;
}
