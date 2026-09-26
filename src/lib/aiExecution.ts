import type { AiAction, AiCreateBoard } from '../types/ai';
import type { Board } from '../types/kanban';
import type { useWorkspace } from '../contexts/WorkspaceContext';
import { markdownToHtml, parseChecklistItems } from '../utils/aiNoteTransform';
import { sanitizeHtml } from '../utils/sanitizeHtml';

type Workspace = ReturnType<typeof useWorkspace>;

/** Retained across retries so a partially created board is resumed rather than created twice. */
export interface AiActionProgress {
  board?: Board;
  completedCards?: number[];
}

async function createBoardWithContents(action: AiCreateBoard, ws: Workspace, progress: AiActionProgress): Promise<void> {
  if (!progress.board) progress.board = await ws.createBoard(action.name, action.description ?? '');
  const boardId = progress.board.id;
  const desired = action.columns?.length ? action.columns : progress.board.columns.map((column) => column.title);
  // Re-read the latest persisted board after a retry. Each column operation is idempotent by title/position.
  let board = ws.boards.find((item) => item.id === boardId) ?? progress.board;
  for (let i = 0; i < desired.length; i++) {
    if (board.columns[i]?.title === desired[i]) continue;
    board = board.columns[i]
      ? await ws.renameColumn(boardId, board.columns[i].id, desired[i])
      : await ws.addColumn(boardId, desired[i]);
    progress.board = board;
  }
  for (let i = board.columns.length - 1; i >= desired.length; i--) {
    board = await ws.deleteColumn(boardId, board.columns[i].id);
    progress.board = board;
  }
  const completed = new Set(progress.completedCards ?? []);
  for (const [index, card] of (action.initialCards ?? []).entries()) {
    if (completed.has(index)) continue;
    const column = board.columns.find((item) => item.title.toLowerCase() === card.columnTitle?.toLowerCase()) ?? board.columns[0];
    if (!column) throw new Error('The saved board has no column for an initial card.');
    await ws.createCard(boardId, column.id, card.title, { description: card.description });
    completed.add(index);
    progress.completedCards = [...completed];
  }
}

export async function executeAiAction(action: AiAction, ws: Workspace, timeZone: string, progress: AiActionProgress): Promise<void> {
  switch (action.type) {
    case 'create_event':
      await ws.createEvent({ title: action.title, calendarId: action.calendarId, start: action.start,
        end: action.end, allDay: action.allDay, timeZone, recurrence: { freq: 'none', interval: 1 },
        reminderMinutes: null, notes: action.notes ?? '', location: action.location ?? '' });
      return;
    case 'update_event':
      await ws.updateEvent(action.eventId, { ...(action.title ? { title: action.title } : {}),
        ...(action.calendarId ? { calendarId: action.calendarId } : {}), ...(action.start ? { start: action.start } : {}),
        ...(action.end ? { end: action.end } : {}), ...(action.allDay !== undefined ? { allDay: action.allDay } : {}),
        ...(action.notes !== undefined ? { notes: action.notes } : {}), ...(action.location !== undefined ? { location: action.location } : {}) });
      return;
    case 'delete_event': await ws.deleteEvent(action.eventId); return;
    case 'create_board': await createBoardWithContents(action, ws, progress); return;
    case 'create_card': await ws.createCard(action.boardId, action.columnId, action.title,
      { description: action.description, dueDate: action.dueDate }); return;
    case 'update_card': await ws.updateCard(action.cardId, { ...(action.title ? { title: action.title } : {}),
      ...(action.boardId ? { boardId: action.boardId } : {}), ...(action.columnId ? { columnId: action.columnId } : {}),
      ...(action.description !== undefined ? { description: action.description } : {}),
      ...(action.dueDate !== undefined ? { dueDate: action.dueDate } : {}),
      ...(action.completed !== undefined ? { completed: action.completed } : {}) }); return;
    case 'delete_card': await ws.deleteCard(action.cardId); return;
    case 'create_note': await ws.createNote(action.folderId, action.kind, { title: action.title,
      ...(action.kind === 'doc' ? { html: sanitizeHtml(markdownToHtml(action.content)) }
        : { items: parseChecklistItems(action.content) }) }); return;
    case 'update_note': {
      const note = ws.notes.find((item) => item.id === action.noteId);
      await ws.updateNote(action.noteId, { ...(action.title ? { title: action.title } : {}),
      ...(action.folderId ? { folderId: action.folderId } : {}),
      ...(action.content !== undefined ? note?.kind === 'checklist'
        ? { items: parseChecklistItems(action.content) }
        : { html: sanitizeHtml(markdownToHtml(action.content)) } : {}) }); return;
    }
    case 'delete_note': await ws.deleteNote(action.noteId); return;
    case 'create_bookmark': await ws.addBookmark(action.groupId, action.url, { title: action.title }); return;
    case 'delete_bookmark': await ws.deleteBookmark(action.bookmarkId); return;
  }
}
