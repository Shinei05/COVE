import type { AiAction } from '../types/ai';
import type { WorkspaceSnapshot } from './aiPrompt';

type Fields = Record<string, unknown>;
const object = (value: unknown): value is Fields => value !== null && typeof value === 'object' && !Array.isArray(value);
const nonempty = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;
const optional = (value: unknown) => value === undefined || typeof value === 'string';
const optionalName = (value: unknown) => value === undefined || nonempty(value);
const boolean = (value: unknown) => typeof value === 'boolean';
const date = (value: unknown): value is string => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
  && !Number.isNaN(Date.parse(`${value}T00:00:00Z`))
  && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
const dateTime = (value: unknown): value is string => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)
  && date(value.slice(0, 10)) && Number(value.slice(11, 13)) < 24 && Number(value.slice(14, 16)) < 60;
const optionalDateTime = (value: unknown) => value === undefined || dateTime(value);
const has = (items: { id: string }[] | undefined, id: unknown) => nonempty(id) && (!items || items.some((item) => item.id === id));

export function validateAiAction(value: unknown, ws?: WorkspaceSnapshot): string | null {
  if (!object(value) || !nonempty(value.type)) return 'Action must have a type.';
  const a = value;
  switch (a.type) {
    case 'create_event':
      if (!nonempty(a.title) || !has(ws?.calendars, a.calendarId) || !dateTime(a.start) || !dateTime(a.end)
        || a.end <= a.start || !boolean(a.allDay) || !optional(a.notes) || !optional(a.location)) return 'Invalid event title, calendar, time, or details.';
      break;
    case 'update_event':
      if (!has(ws?.events, a.eventId) || !optionalName(a.title) || (a.calendarId !== undefined && !has(ws?.calendars, a.calendarId))
        || !optionalDateTime(a.start) || !optionalDateTime(a.end) || (a.allDay !== undefined && !boolean(a.allDay))
        || !optional(a.notes) || !optional(a.location)) return 'Invalid event update or reference.';
      if (a.start && a.end && a.end <= a.start) return 'Event end must follow its start.';
      break;
    case 'delete_event':
      if (!has(ws?.events, a.eventId) || !nonempty(a.title)) return 'Invalid event reference.';
      break;
    case 'create_board': {
      if (!nonempty(a.name) || !optional(a.description)) return 'Invalid board name or description.';
      if (a.columns !== undefined && (!Array.isArray(a.columns) || a.columns.length === 0 || !a.columns.every(nonempty)
        || new Set(a.columns.map((item: string) => item.trim().toLowerCase())).size !== a.columns.length)) return 'Board columns must be unique, named entries.';
      const columnNames: string[] = Array.isArray(a.columns) ? a.columns : ['To do', 'In progress', 'Done'];
      if (a.initialCards !== undefined && (!Array.isArray(a.initialCards) || !a.initialCards.every((card: unknown) =>
        object(card) && nonempty(card.title) && optionalName(card.columnTitle) && optional(card.description)
        && (!card.columnTitle || columnNames.some((column) => column.toLowerCase() === (card.columnTitle as string).toLowerCase()))))) return 'Invalid initial cards or column names.';
      break;
    }
    case 'create_card': {
      const board = ws?.boards.find((item) => item.id === a.boardId);
      if (!nonempty(a.title) || !has(ws?.boards, a.boardId) || !nonempty(a.columnId)
        || (ws && !board?.columns.some((column) => column.id === a.columnId)) || !optional(a.description)
        || (a.dueDate !== undefined && !date(a.dueDate))) return 'Invalid card or board column reference.';
      break;
    }
    case 'update_card': {
      const card = ws?.cards.find((item) => item.id === a.cardId);
      const boardId = a.boardId ?? card?.boardId;
      const board = ws?.boards.find((item) => item.id === boardId);
      if (!has(ws?.cards, a.cardId) || !optionalName(a.title) || (a.boardId !== undefined && !has(ws?.boards, a.boardId))
        || (a.columnId !== undefined && (!nonempty(a.columnId) || (ws && !board?.columns.some((column) => column.id === a.columnId))))
        || !optional(a.description) || (a.dueDate !== undefined && !date(a.dueDate))
        || (a.completed !== undefined && !boolean(a.completed))) return 'Invalid card update or reference.';
      if (ws && a.boardId && a.boardId !== card?.boardId && !a.columnId) return 'Moving a card to another board requires a column on that board.';
      break;
    }
    case 'delete_card':
      if (!has(ws?.cards, a.cardId) || !nonempty(a.title) || !optional(a.boardName)) return 'Invalid card reference.';
      break;
    case 'create_note':
      if (!nonempty(a.title) || !has(ws?.noteFolders, a.folderId) || !['doc', 'checklist'].includes(String(a.kind))
        || typeof a.content !== 'string') return 'Invalid note or folder reference.';
      break;
    case 'update_note':
      if (!has(ws?.notes.filter((note) => !note.locked), a.noteId) || !optionalName(a.title)
        || (a.folderId !== undefined && !has(ws?.noteFolders, a.folderId)) || !optional(a.content)) return 'Invalid or protected note reference.';
      break;
    case 'delete_note':
      if (!has(ws?.notes.filter((note) => !note.locked), a.noteId) || !nonempty(a.title)) return 'Invalid or protected note reference.';
      break;
    case 'create_bookmark':
      if (!has(ws?.bookmarkGroups, a.groupId) || !nonempty(a.url) || !optional(a.title)) return 'Invalid bookmark or group reference.';
      try { if (!['http:', 'https:'].includes(new URL(a.url as string).protocol)) return 'Bookmark URL must use HTTP or HTTPS.'; }
      catch { return 'Invalid bookmark URL.'; }
      break;
    case 'delete_bookmark':
      if (!has(ws?.bookmarks, a.bookmarkId) || !nonempty(a.title)) return 'Invalid bookmark reference.';
      break;
    default:
      return `Unsupported action type: ${a.type}.`;
  }
  return null;
}

export function validateAiActions(values: unknown[], ws?: WorkspaceSnapshot): { actions: AiAction[] } | { error: string } {
  for (const [index, value] of values.entries()) {
    const error = validateAiAction(value, ws);
    if (error) return { error: `Action ${index + 1}: ${error}` };
  }
  return { actions: values as AiAction[] };
}
