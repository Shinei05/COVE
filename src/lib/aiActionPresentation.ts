import type { AiAction } from '../types/ai';
import type { WorkspaceSnapshot } from './aiPrompt';
import { getDeletePreview } from './aiDeletePreview';

type PresentationWorkspace = Pick<WorkspaceSnapshot, 'boards' | 'cards' | 'calendars' | 'events' | 'noteFolders' | 'notes' | 'bookmarkGroups' | 'bookmarks'>;

export const ACTION_LABELS: Record<AiAction['type'], string> = {
  create_event: 'Create event', update_event: 'Update event', delete_event: 'Delete event',
  create_board: 'Create board', create_card: 'Create card', update_card: 'Update card', delete_card: 'Delete card',
  create_note: 'Create note', update_note: 'Update note', delete_note: 'Delete note',
  create_bookmark: 'Create bookmark', delete_bookmark: 'Delete bookmark',
};

export function actionTitle(action: AiAction, ws: PresentationWorkspace): string {
  switch (action.type) {
    case 'create_board': return action.name;
    case 'create_event':
    case 'create_card':
    case 'create_note': return action.title;
    case 'create_bookmark': return action.title || action.url;
    case 'update_event': return action.title || ws.events.find((item) => item.id === action.eventId)?.title || 'Event';
    case 'update_card': return action.title || ws.cards.find((item) => item.id === action.cardId)?.title || 'Card';
    case 'update_note': return action.title || ws.notes.find((item) => item.id === action.noteId)?.title || 'Note';
    case 'delete_event':
    case 'delete_card':
    case 'delete_note':
    case 'delete_bookmark': return getDeletePreview(action, ws)?.title || action.title || 'Item no longer available';
  }
}
