import { differenceInCalendarDays, format, parseISO } from 'date-fns';
import {
  AlignLeftIcon,
  CalendarClockIcon,
  CheckIcon,
  CheckSquareIcon,
  ChevronRightIcon,
  LinkIcon,
  PaperclipIcon,
  PencilIcon,
  XIcon,
} from 'lucide-react';
import type { Board, KanbanCard } from '../../types/kanban';
import { useWorkspace } from '../../contexts/WorkspaceContext';
import { useSession } from '../../contexts/SessionContext';
import { recordAccomplishment } from '../../utils/activityTracker';
import { Button } from '../ui/Button';
import { cn } from '../../utils/cn';
import { formatBytes } from '../../utils/files';
import { useAsyncTask } from '../../utils/useAsyncTask';
import { AnimatePresence, motion } from 'framer-motion';

/* ── Due date display helper ──────────────────────────────────────────── */

function dueBadge(dueDate: string, completed: boolean) {
  if (completed)
    return { className: 'bg-ok/15 text-ok border-ok/25', label: format(parseISO(dueDate), 'MMM d, yyyy') };
  const days = differenceInCalendarDays(parseISO(dueDate), new Date());
  if (days < 0)
    return { className: 'bg-danger-soft text-danger border-danger/25', label: `Overdue · ${format(parseISO(dueDate), 'MMM d')}` };
  if (days === 0)
    return { className: 'bg-warn-soft text-warn border-warn/25', label: 'Due today' };
  if (days <= 2)
    return { className: 'bg-warn-soft/60 text-warn border-warn/15', label: `Due ${format(parseISO(dueDate), 'MMM d')}` };
  return { className: 'bg-surface-alt text-ink-muted border-line', label: format(parseISO(dueDate), 'MMM d, yyyy') };
}

/* ── Types ─────────────────────────────────────────────────────────────── */

interface CardViewDialogProps {
  open: boolean;
  card: KanbanCard | null;
  board: Board;
  onEdit: () => void;
  onClose: () => void;
}

/* ── Component ─────────────────────────────────────────────────────────── */

export function CardViewDialog({ open, card, board, onEdit, onClose }: CardViewDialogProps) {
  const { updateCard } = useWorkspace();
  const { user } = useSession();
  const checklistSave = useAsyncTask();
  if (!card) return null;

  const column = board.columns.find((entry) => entry.id === card.columnId);
  const labels = board.labels.filter((label) => card.labelIds.includes(label.id));
  const checklists = card.checklists ?? [];
  const due = card.dueDate ? dueBadge(card.dueDate, card.completed) : null;
  const toggleChecklistItem = (checklistId: string, itemId: string) => {
    const list = checklists.find((c) => c.id === checklistId);
    const item = list?.items.find((i) => i.id === itemId);
    if (item && !item.done && user?.id) {
      recordAccomplishment(user.id, {
        category: 'kanban',
        title: `Completed item: ${item.text}`,
        detail: `Card: ${card.title}`,
        link: `/boards/${board.id}`,
      });
    }
    void checklistSave.run(() => updateCard(card.id, { checklists: checklists.map((checklist) =>
      checklist.id === checklistId ? { ...checklist, items: checklist.items.map((it) =>
        it.id === itemId ? { ...it, done: !it.done } : it) } : checklist) }, { silentSuccess: true }));
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-start justify-center overflow-y-auto p-4 sm:p-6">
          {/* Backdrop */}
          <motion.div
            className="pointer-events-auto fixed inset-0 bg-black/45 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            onClick={onClose}
            aria-hidden="true"
          />

          {/* Dialog */}
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={card.title}
            className="pointer-events-auto relative my-auto w-full max-w-4xl rounded-2xl border border-line bg-surface shadow-pop"
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
          >
            {/* ── Color cover banner ───────────────────────────────────── */}
            {card.color && (
              <div
                className="h-20 w-full rounded-t-2xl transition-colors"
                style={{ backgroundColor: card.color }}
              />
            )}

            {/* ── Close button ─────────────────────────────────────────── */}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className={cn(
                'absolute right-3 z-10 grid h-8 w-8 place-items-center rounded-full transition-colors duration-150',
                card.color
                  ? 'top-3 bg-black/20 text-white hover:bg-black/35'
                  : 'top-3.5 text-ink-subtle hover:bg-sunken hover:text-ink'
              )}
            >
              <XIcon className="h-4 w-4" />
            </button>

            {/* ── Header ───────────────────────────────────────────────── */}
            <div className={cn('px-6 pb-0', card.color ? 'pt-4' : 'pt-5')}>
              {/* Location breadcrumb */}
              <div className="mb-2 flex items-center gap-1.5 text-[12px] text-ink-muted">
                <span className="font-medium">{board.name}</span>
                {column && (
                  <>
                    <ChevronRightIcon className="h-3 w-3 shrink-0" />
                    <span>{column.title}</span>
                  </>
                )}
              </div>

              {/* Title */}
              <h2 className="text-[20px] font-bold leading-tight text-ink pr-10">
                {card.title}
              </h2>

              {/* Labels bar */}
              {labels.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {labels.map((label) => (
                    <span
                      key={label.id}
                      className="inline-flex items-center rounded-md border px-2.5 py-1 text-[11.5px] font-semibold shadow-soft"
                      style={{ backgroundColor: `${label.color}20`, borderColor: `${label.color}40`, color: label.color }}
                    >
                      {label.name}
                    </span>
                  ))}
                </div>
              )}

              {/* Status + Due date badges */}
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className={cn(
                  'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[12px] font-semibold shadow-soft',
                  card.completed
                    ? 'bg-ok/15 text-ok border-ok/25'
                    : 'bg-surface text-ink-muted border-line'
                )}>
                  {card.completed && <CheckIcon className="h-3 w-3" />}
                  {card.completed ? 'Completed' : 'In progress'}
                </span>

                {due && (
                  <span className={cn(
                    'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[12px] font-semibold shadow-soft',
                    due.className
                  )}>
                    <CalendarClockIcon className="h-3 w-3" />
                    {due.label}
                  </span>
                )}

                {card.linkedEventId && (
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-accent/25 bg-accent-soft px-2.5 py-1 text-[12px] font-semibold text-accent shadow-soft">
                    <LinkIcon className="h-3 w-3" />
                    On calendar
                  </span>
                )}
              </div>
            </div>

            {/* ── Main content ─────────────────────────────────────────── */}
            <div className="px-6 pb-6 pt-5 space-y-6">

              {/* Description */}
              <section>
                <div className="mb-2 flex items-center gap-2">
                  <AlignLeftIcon className="h-4 w-4 text-ink-muted" />
                  <h3 className="text-[13px] font-semibold text-ink">Description</h3>
                </div>
                {card.description ? (
                  <p className="text-[13.5px] leading-relaxed text-ink whitespace-pre-wrap break-words">
                    {card.description}
                  </p>
                ) : (
                  <p className="text-[13.5px] text-ink-subtle italic">
                    No description yet.
                  </p>
                )}
              </section>

              {/* Checklists */}
              {checklists.length > 0 && (
                <section className="space-y-4">
                  <div className="flex items-center gap-2">
                    <CheckSquareIcon className="h-4 w-4 text-ink-muted" />
                    <h3 className="text-[13px] font-semibold text-ink">Checklists</h3>
                  </div>
                  {checklistSave.error && <p role="alert" className="text-[12.5px] text-danger">
                    Checklist change was not saved: {checklistSave.error}
                  </p>}
                  {checklists.map((checklist) => {
                    const done = checklist.items.filter((item) => item.done).length;
                    const percent = checklist.items.length ? Math.round(done / checklist.items.length * 100) : 0;
                    return (
                      <div key={checklist.id} className="rounded-xl border border-line bg-surface p-4 shadow-soft">
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="min-w-0 break-words text-[13px] font-semibold text-ink">{checklist.title}</h4>
                          <span className="shrink-0 rounded-md border border-line bg-surface-alt px-2 py-0.5 text-[11px] font-semibold tabular-nums text-ink-muted shadow-soft">
                            {done}/{checklist.items.length}
                          </span>
                        </div>
                        <div
                          className="mt-2.5 h-2 overflow-hidden rounded-full border border-line/40 bg-sunken"
                          role="progressbar"
                          aria-label={`${checklist.title} progress`}
                          aria-valuenow={percent}
                          aria-valuemin={0}
                          aria-valuemax={100}
                        >
                          <div
                            className={cn(
                              'h-full rounded-full transition-[width] duration-300',
                              percent === 100 ? 'bg-ok' : 'bg-accent'
                            )}
                            style={{ width: `${percent}%` }}
                          />
                        </div>
                        {checklist.items.length > 0 && (
                          <ul className="mt-3 space-y-1">
                            {checklist.items.map((item) => (
                              <li key={item.id} className="flex items-start gap-2.5 rounded-lg px-2 py-1 text-[13px]">
                                <button
                                  type="button"
                                  role="checkbox"
                                  aria-checked={item.done}
                                  aria-label={`${item.done ? 'Uncheck' : 'Check'} ${item.text}`}
                                  disabled={checklistSave.busy}
                                  onClick={() => toggleChecklistItem(checklist.id, item.id)}
                                  className={cn(
                                    'mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-[5px] border shadow-soft focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent disabled:cursor-wait disabled:opacity-60',
                                    item.done
                                      ? 'border-ok bg-ok text-white'
                                      : 'border-line-strong bg-surface'
                                  )}
                                >
                                  {item.done && <CheckIcon className="h-3 w-3" strokeWidth={3} aria-hidden="true" />}
                                </button>
                                <span className={cn(
                                  'min-w-0 break-words text-ink leading-snug',
                                  item.done && 'text-ink-subtle line-through'
                                )}>
                                  {item.text}
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    );
                  })}
                </section>
              )}

              {/* Attachments */}
              {card.attachments.length > 0 && (
                <section>
                  <div className="mb-2 flex items-center gap-2">
                    <PaperclipIcon className="h-4 w-4 text-ink-muted" />
                    <h3 className="text-[13px] font-semibold text-ink">
                      Attachments
                      <span className="ml-1.5 text-ink-muted font-normal">({card.attachments.length})</span>
                    </h3>
                  </div>
                  <ul className="space-y-2">
                    {card.attachments.map((attachment) => (
                      <li
                        key={attachment.id}
                        className="group flex items-center gap-3 rounded-xl border border-line bg-surface px-3.5 py-2.5 shadow-soft transition-all duration-150 hover:border-line-strong"
                      >
                        <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-accent/20 bg-accent-soft text-accent">
                          <PaperclipIcon className="h-3.5 w-3.5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13px] font-medium text-ink">{attachment.name}</p>
                          <p className="text-[11px] text-ink-muted">{formatBytes(attachment.size)}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>

            {/* ── Footer ───────────────────────────────────────────────── */}
            <footer className="flex items-center justify-between gap-3 border-t border-line bg-surface-alt px-6 py-3.5 rounded-b-2xl">
              <div className="text-[11.5px] text-ink-muted">
                Created {format(parseISO(card.createdAt), 'MMM d, yyyy')}
              </div>
              <div className="flex items-center gap-2">
                <Button variant="ghost" size="sm" onClick={onClose}>Close</Button>
                <Button variant="primary" size="sm" onClick={onEdit} disabled={checklistSave.busy}>
                  <PencilIcon className="h-3.5 w-3.5" />
                  Edit card
                </Button>
              </div>
            </footer>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
