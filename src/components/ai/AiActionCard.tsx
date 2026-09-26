import { useState } from 'react';
import {
  CalendarIcon,
  ChevronDownIcon,
  FileTextIcon,
  LinkIcon,
  SquareKanbanIcon,
  Trash2Icon,
  XIcon,
} from 'lucide-react';
import type { AiAction, AiActionStatus } from '../../types/ai';
import type { CalendarSource } from '../../types/calendar';
import type { CalendarEvent } from '../../types/calendar';
import type { Board, KanbanCard } from '../../types/kanban';
import type { NoteFolder, Note } from '../../types/notes';
import type { BookmarkGroup, Bookmark } from '../../types/bookmarks';
import { getDeletePreview } from '../../lib/aiDeletePreview';
import { actionTitle } from '../../lib/aiActionPresentation';
import { Input } from '../ui/Input';
import { Select } from '../ui/Select';
import { cn } from '../../utils/cn';

// ─── Props ──────────────────────────────────────────────────────────────────

interface AiActionCardProps {
  action: AiAction;
  status?: AiActionStatus;
  locked?: boolean;
  defaultExpanded?: boolean;
  index: number;
  calendars: CalendarSource[];
  events: CalendarEvent[];
  boards: Board[];
  cards: KanbanCard[];
  noteFolders: NoteFolder[];
  notes: Note[];
  bookmarkGroups: BookmarkGroup[];
  bookmarks: Bookmark[];
  onChange: (index: number, updated: AiAction) => void;
  onDismiss: (index: number) => void;
}

// ─── Icon + color per action type ───────────────────────────────────────────

const META: Record<
  AiAction['type'],
  { icon: typeof CalendarIcon; label: string; accent: string; bg: string; isDanger?: boolean }
> = {
  create_event: { icon: CalendarIcon, label: 'New Event', accent: 'text-blue-500', bg: 'bg-blue-500/10' },
  update_event: { icon: CalendarIcon, label: 'Update Event', accent: 'text-blue-500', bg: 'bg-blue-500/10' },
  delete_event: { icon: Trash2Icon, label: 'Delete Event', accent: 'text-danger', bg: 'bg-danger/10', isDanger: true },

  create_board: { icon: SquareKanbanIcon, label: 'New Board', accent: 'text-indigo-500', bg: 'bg-indigo-500/10' },
  create_card: { icon: SquareKanbanIcon, label: 'New Card', accent: 'text-violet-500', bg: 'bg-violet-500/10' },
  update_card: { icon: SquareKanbanIcon, label: 'Update Card', accent: 'text-violet-500', bg: 'bg-violet-500/10' },
  delete_card: { icon: Trash2Icon, label: 'Delete Card', accent: 'text-danger', bg: 'bg-danger/10', isDanger: true },

  create_note: { icon: FileTextIcon, label: 'New Note', accent: 'text-emerald-500', bg: 'bg-emerald-500/10' },
  update_note: { icon: FileTextIcon, label: 'Update Note', accent: 'text-emerald-500', bg: 'bg-emerald-500/10' },
  delete_note: { icon: Trash2Icon, label: 'Delete Note', accent: 'text-danger', bg: 'bg-danger/10', isDanger: true },

  create_bookmark: { icon: LinkIcon, label: 'New Bookmark', accent: 'text-amber-500', bg: 'bg-amber-500/10' },
  delete_bookmark: { icon: Trash2Icon, label: 'Delete Bookmark', accent: 'text-danger', bg: 'bg-danger/10', isDanger: true },
};

// ─── Component ──────────────────────────────────────────────────────────────

export function AiActionCard({
  action,
  status,
  locked = false,
  defaultExpanded = false,
  index,
  calendars,
  events,
  boards,
  cards,
  noteFolders,
  notes,
  bookmarkGroups,
  bookmarks,
  onChange,
  onDismiss,
}: AiActionCardProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const meta = META[action.type] ?? {
    icon: CalendarIcon,
    label: 'Action',
    accent: 'text-accent',
    bg: 'bg-accent/10',
  };
  const Icon = meta.icon;

  // Helper to update a field on the action
  const patch = (p: Partial<AiAction>) => { if (!locked) onChange(index, { ...action, ...p } as AiAction); };

  const isDelete = action.type === 'delete_event' || action.type === 'delete_card'
    || action.type === 'delete_note' || action.type === 'delete_bookmark';
  const deletePreview = isDelete ? getDeletePreview(action as Extract<AiAction, { type: 'delete_card' | 'delete_event' | 'delete_note' | 'delete_bookmark' }>,
    { calendars, events, boards, cards, noteFolders, notes, bookmarkGroups, bookmarks }) : null;

  return (
    <div
      className={cn(
        'group relative rounded-xl border p-4 transition-colors duration-150',
        isDelete
          ? 'border-danger/30 bg-danger/[0.03] hover:border-danger/50'
          : 'border-line bg-surface hover:border-line-strong'
      )}
    >
      {/* Header */}
      <div className={cn('flex items-center gap-3', (isDelete || expanded) && 'mb-3')}>
        <span className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-xl', meta.bg)}>
          <Icon className={cn('h-4 w-4', meta.accent)} />
        </span>
        <div className="min-w-0 flex-1">
          <p className={cn('text-[10.5px] font-semibold uppercase tracking-wider', isDelete ? 'text-danger' : 'text-ink-subtle')}>{meta.label}</p>
          <p className="truncate text-[13px] font-medium text-ink">{actionTitle(action, { calendars, events, boards, cards, noteFolders, notes, bookmarkGroups, bookmarks })}</p>
        </div>
        {status && status !== 'pending' && <span className={cn('rounded-full px-2 py-0.5 text-[10px] font-medium capitalize',
          status === 'success' ? 'bg-ok-soft text-ok' : status === 'failed' ? 'bg-danger-soft text-danger' : 'bg-sunken text-ink-muted')}>{status}</span>}
        {!isDelete && <button type="button" onClick={() => setExpanded((value) => !value)}
          aria-label={expanded ? 'Collapse action details' : 'Expand action details'} aria-expanded={expanded}
          className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-ink-muted hover:bg-sunken hover:text-ink">
          <ChevronDownIcon className={cn('h-4 w-4 transition-transform', expanded && 'rotate-180')} />
        </button>}
        <button
          type="button"
          onClick={() => { if (!locked) onDismiss(index); }}
          disabled={locked}
          aria-label="Remove this action"
          className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-ink-subtle transition-colors hover:bg-danger/10 hover:text-danger disabled:opacity-30"
        >
          <XIcon className="h-3.5 w-3.5" />
        </button>
      </div>

      {(isDelete || expanded) && <fieldset disabled={locked}>
      {/* ── Delete Action Views ── */}
      {isDelete && (
        <div className="rounded-lg bg-danger/5 p-3 border border-danger/15">
          <p className="text-[13.5px] font-semibold text-ink">
            {deletePreview?.title ?? (status === 'success' ? action.title : 'Item no longer available')}
          </p>
          {deletePreview?.context && <p className="mt-0.5 text-[12px] text-ink-muted">{deletePreview.context}</p>}
          {deletePreview?.description && <p className="mt-2 whitespace-pre-wrap text-[12.5px] text-ink">{deletePreview.description}</p>}
          {deletePreview?.details && <p className="mt-1 text-[12px] text-ink-muted">{deletePreview.details}</p>}
          <p className="mt-1 text-[12px] text-danger/90">
            {status === 'success' ? 'Removed from your workspace.' : deletePreview ? 'This item will be permanently removed.' : 'This action can no longer be applied.'}
          </p>
        </div>
      )}

      {/* ── Create / Update Fields ── */}
      {!isDelete && (
        <div className="grid gap-3">
          {/* Create Event */}
          {action.type === 'create_event' && (
            <>
              <div>
                <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-ink-subtle">
                  Title
                </label>
                <Input
                  value={action.title}
                  placeholder="Event title"
                  onChange={(e) => patch({ title: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-ink-subtle">
                  Calendar
                </label>
                <Select
                  value={action.calendarId || calendars[0]?.id || ''}
                  onChange={(e) => patch({ calendarId: e.target.value })}
                >
                  {calendars.length === 0 ? (
                    <option value="" disabled>No calendars available</option>
                  ) : (
                    calendars.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))
                  )}
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-ink-subtle">
                    Start
                  </label>
                  <Input
                    type="datetime-local"
                    value={action.start}
                    onChange={(e) => patch({ start: e.target.value })}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-ink-subtle">
                    End
                  </label>
                  <Input
                    type="datetime-local"
                    value={action.end}
                    onChange={(e) => patch({ end: e.target.value })}
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 text-[12.5px] text-ink-muted">
                <input
                  type="checkbox"
                  checked={action.allDay}
                  onChange={(e) => patch({ allDay: e.target.checked })}
                  className="accent-accent"
                />
                All day
              </label>
            </>
          )}

          {/* Update Event */}
          {action.type === 'update_event' && (
            <>
              <div>
                <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-ink-subtle">
                  Title
                </label>
                <Input
                  value={action.title ?? ''}
                  placeholder="Event title"
                  onChange={(e) => patch({ title: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-ink-subtle">
                  Calendar
                </label>
                <Select
                  value={action.calendarId || calendars[0]?.id || ''}
                  onChange={(e) => patch({ calendarId: e.target.value })}
                >
                  {calendars.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-ink-subtle">
                    Start
                  </label>
                  <Input
                    type="datetime-local"
                    value={action.start ?? ''}
                    onChange={(e) => patch({ start: e.target.value })}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-ink-subtle">
                    End
                  </label>
                  <Input
                    type="datetime-local"
                    value={action.end ?? ''}
                    onChange={(e) => patch({ end: e.target.value })}
                  />
                </div>
              </div>
            </>
          )}

          {/* Create Board */}
          {action.type === 'create_board' && (
            <>
              <div>
                <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-ink-subtle">
                  Board Name
                </label>
                <Input
                  value={action.name}
                  placeholder="Board name"
                  onChange={(e) => patch({ name: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-ink-subtle">
                  Description (optional)
                </label>
                <Input
                  value={action.description ?? ''}
                  placeholder="Board description"
                  onChange={(e) => patch({ description: e.target.value || undefined })}
                />
              </div>
              {action.initialCards && action.initialCards.length > 0 && (
                <div className="rounded-lg bg-sunken p-2.5">
                  <p className="text-[11.5px] font-medium text-ink-subtle mb-1.5">
                    Includes {action.initialCards.length} task{action.initialCards.length !== 1 ? 's' : ''}:
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {action.initialCards.map((c, idx) => (
                      <span key={idx} className="rounded bg-surface px-2 py-0.5 text-[11.5px] text-ink border border-line">
                        {c.title}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {/* Create Card */}
          {action.type === 'create_card' && (
            <>
              <div>
                <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-ink-subtle">
                  Title
                </label>
                <Input
                  value={action.title}
                  placeholder="Card title"
                  onChange={(e) => patch({ title: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-ink-subtle">
                    Board
                  </label>
                  <Select
                    value={action.boardId || boards[0]?.id || ''}
                    onChange={(e) => {
                      const board = boards.find((b) => b.id === e.target.value);
                      const firstCol = board?.columns[0]?.id ?? action.columnId;
                      patch({ boardId: e.target.value, columnId: firstCol });
                    }}
                  >
                    {boards.length === 0 ? (
                      <option value="" disabled>No boards available</option>
                    ) : (
                      boards.map((b) => (
                        <option key={b.id} value={b.id}>{b.name}</option>
                      ))
                    )}
                  </Select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-ink-subtle">
                    Column
                  </label>
                  {(() => {
                    const currentBoardId = action.boardId || boards[0]?.id;
                    const board = boards.find((b) => b.id === currentBoardId);
                    const columns = board?.columns ?? [];
                    return (
                      <Select
                        value={action.columnId || columns[0]?.id || ''}
                        onChange={(e) => patch({ columnId: e.target.value })}
                      >
                        {columns.length === 0 ? (
                          <option value="" disabled>No columns</option>
                        ) : (
                          columns.map((col) => (
                            <option key={col.id} value={col.id}>{col.title}</option>
                          ))
                        )}
                      </Select>
                    );
                  })()}
                </div>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-ink-subtle">
                  Description (optional)
                </label>
                <Input
                  value={action.description ?? ''}
                  placeholder="Description"
                  onChange={(e) => patch({ description: e.target.value || undefined })}
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-ink-subtle">
                  Due date (optional)
                </label>
                <Input
                  type="date"
                  value={action.dueDate ?? ''}
                  onChange={(e) => patch({ dueDate: e.target.value || undefined })}
                />
              </div>
            </>
          )}

          {/* Update Card */}
          {action.type === 'update_card' && (
            <>
              <div>
                <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-ink-subtle">
                  Card Title
                </label>
                <Input
                  value={action.title ?? ''}
                  placeholder="Card title"
                  onChange={(e) => patch({ title: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-ink-subtle">
                    Board
                  </label>
                  <Select
                    value={action.boardId || boards[0]?.id || ''}
                    onChange={(e) => {
                      const board = boards.find((b) => b.id === e.target.value);
                      const firstCol = board?.columns[0]?.id ?? action.columnId;
                      patch({ boardId: e.target.value, columnId: firstCol });
                    }}
                  >
                    {boards.map((b) => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </Select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-ink-subtle">
                    Column
                  </label>
                  {(() => {
                    const currentBoardId = action.boardId || boards[0]?.id;
                    const board = boards.find((b) => b.id === currentBoardId);
                    const columns = board?.columns ?? [];
                    return (
                      <Select
                        value={action.columnId || columns[0]?.id || ''}
                        onChange={(e) => patch({ columnId: e.target.value })}
                      >
                        {columns.map((col) => (
                          <option key={col.id} value={col.id}>{col.title}</option>
                        ))}
                      </Select>
                    );
                  })()}
                </div>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-ink-subtle">
                  Description
                </label>
                <Input
                  value={action.description ?? ''}
                  placeholder="Card description"
                  onChange={(e) => patch({ description: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-ink-subtle">
                  Due date
                </label>
                <Input
                  type="date"
                  value={action.dueDate ?? ''}
                  onChange={(e) => patch({ dueDate: e.target.value || undefined })}
                />
              </div>
            </>
          )}

          {/* Create Note */}
          {action.type === 'create_note' && (
            <>
              <div>
                <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-ink-subtle">
                  Title
                </label>
                <Input
                  value={action.title}
                  placeholder="Note title"
                  onChange={(e) => patch({ title: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-ink-subtle">
                    Folder
                  </label>
                  <Select
                    value={action.folderId || noteFolders[0]?.id || ''}
                    onChange={(e) => patch({ folderId: e.target.value })}
                  >
                    {noteFolders.length === 0 ? (
                      <option value="" disabled>No folders available</option>
                    ) : (
                      noteFolders.map((f) => (
                        <option key={f.id} value={f.id}>{f.name}</option>
                      ))
                    )}
                  </Select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-ink-subtle">
                    Format
                  </label>
                  <Select
                    value={action.kind}
                    onChange={(e) => patch({ kind: e.target.value as 'doc' | 'checklist' })}
                  >
                    <option value="doc">Document</option>
                    <option value="checklist">Checklist</option>
                  </Select>
                </div>
              </div>
            </>
          )}

          {/* Update Note */}
          {action.type === 'update_note' && (
            <>
              <div>
                <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-ink-subtle">
                  Title
                </label>
                <Input
                  value={action.title ?? ''}
                  placeholder="Note title"
                  onChange={(e) => patch({ title: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-ink-subtle">
                  Folder
                </label>
                <Select
                  value={action.folderId || noteFolders[0]?.id || ''}
                  onChange={(e) => patch({ folderId: e.target.value })}
                >
                  {noteFolders.map((f) => (
                    <option key={f.id} value={f.id}>{f.name}</option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-ink-subtle">
                  Content / Items
                </label>
                <Input
                  value={action.content ?? ''}
                  placeholder="Updated content"
                  onChange={(e) => patch({ content: e.target.value })}
                />
              </div>
            </>
          )}

          {/* Create Bookmark */}
          {action.type === 'create_bookmark' && (
            <>
              <div>
                <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-ink-subtle">
                  URL
                </label>
                <Input
                  value={action.url}
                  placeholder="https://example.com"
                  onChange={(e) => patch({ url: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-ink-subtle">
                  Title (optional)
                </label>
                <Input
                  value={action.title ?? ''}
                  placeholder="Title"
                  onChange={(e) => patch({ title: e.target.value || undefined })}
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-ink-subtle">
                  Bookmark Group
                </label>
                <Select
                  value={action.groupId || bookmarkGroups[0]?.id || ''}
                  onChange={(e) => patch({ groupId: e.target.value })}
                >
                  {bookmarkGroups.length === 0 ? (
                    <option value="" disabled>No groups available</option>
                  ) : (
                    bookmarkGroups.map((g) => (
                      <option key={g.id} value={g.id}>{g.name}</option>
                    ))
                  )}
                </Select>
              </div>
            </>
          )}
        </div>
      )}
      </fieldset>}
    </div>
  );
}
