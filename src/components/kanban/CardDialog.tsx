import { useEffect, useRef, useState } from 'react';
import { useAsyncTask } from '../../utils/useAsyncTask';
import { differenceInCalendarDays, format, parseISO } from 'date-fns';
import {
  AlignLeftIcon,
  CalendarClockIcon,
  CheckIcon,
  CheckSquareIcon,
  ChevronRightIcon,
  LinkIcon,
  Loader2Icon,
  PaletteIcon,
  PaperclipIcon,
  PlusIcon,
  TagIcon,
  Trash2Icon,
  XIcon,
} from 'lucide-react';
import type { Board, CardChecklist, KanbanCard } from '../../types/kanban';
import { useWorkspace } from '../../contexts/WorkspaceContext';
import { useToast } from '../../contexts/ToastContext';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Switch } from '../ui/Switch';
import { formatBytes } from '../../utils/files';
import { formatTime, parseLocal } from '../../utils/date';
import { cn } from '../../utils/cn';
import { CARD_COLOR_OPTIONS } from '../../utils/cardColor';
import { CardChecklists } from './CardChecklists';
import { AnimatePresence, motion } from 'framer-motion';

const LABEL_COLORS = ['#c0392f', '#a5661a', '#1c7a52', '#0f8f9e', '#2563c9', '#7a5cc4'];

/* ── Due date display helper ──────────────────────────────────────────── */

function dueBadge(dueDate: string, completed: boolean) {
  if (completed)
    return { className: 'bg-ok/15 text-ok border-ok/25', label: format(parseISO(dueDate), 'MMM d, yyyy'), icon: 'done' as const };
  const days = differenceInCalendarDays(parseISO(dueDate), new Date());
  if (days < 0)
    return { className: 'bg-danger-soft text-danger border-danger/25', label: `Overdue · ${format(parseISO(dueDate), 'MMM d')}`, icon: 'overdue' as const };
  if (days === 0)
    return { className: 'bg-warn-soft text-warn border-warn/25', label: 'Due today', icon: 'soon' as const };
  if (days <= 2)
    return { className: 'bg-warn-soft/60 text-warn border-warn/15', label: `Due ${format(parseISO(dueDate), 'MMM d')}`, icon: 'soon' as const };
  return { className: 'bg-surface-alt text-ink-muted border-line', label: format(parseISO(dueDate), 'MMM d, yyyy'), icon: 'default' as const };
}

/* ── Types ─────────────────────────────────────────────────────────────── */

export interface CardDialogProps {
  open: boolean;
  card: KanbanCard | null;
  board: Board;
  /** Column to receive a new card when card is null. */
  columnId?: string | null;
  onCreated?: (id: string) => void;
  onClose: () => void;
}

/* ── Main component ────────────────────────────────────────────────────── */

export function CardDialog({ open, card, board, columnId, onCreated, onClose }: CardDialogProps) {
  const {
    events, createCard, updateCard, deleteCard,
    attachToCard, removeAttachment: removeLocalAttachment,
    setCardCalendarLink, addLabel,
  } = useWorkspace();
  const { warning, info } = useToast();
  const task = useAsyncTask();
  const { clearError } = task;

  /* ── Local state ─────────────────────────────────────────────────────── */
  const [title, setTitle] = useState(card?.title ?? '');
  const [description, setDescription] = useState(card?.description ?? '');
  const [color, setColor] = useState<string | null>(card?.color ?? null);
  const [checklists, setChecklists] = useState<CardChecklist[]>(card?.checklists ?? []);
  const [dueDate, setDueDate] = useState(card?.dueDate ?? '');
  const [completed, setCompleted] = useState(card?.completed ?? false);
  const [labelIds, setLabelIds] = useState(card?.labelIds ?? []);
  const [linkCalendar, setLinkCalendar] = useState(Boolean(card?.linkedEventId));
  const [stagedFiles, setStagedFiles] = useState<File[]>([]);
  const [validationError, setValidationError] = useState('');
  const [newLabel, setNewLabel] = useState('');
  const [editingDescription, setEditingDescription] = useState(false);
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [showLabelManager, setShowLabelManager] = useState(false);

  const draftTarget = card?.id ?? `new:${board.id}:${columnId ?? ''}`;
  const initializedTarget = useRef<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const descriptionRef = useRef<HTMLTextAreaElement>(null);

  const isNew = !card;

  /* ── Sync state on open / card change ────────────────────────────────── */

  useEffect(() => {
    if (!open) { initializedTarget.current = null; return; }
    if (initializedTarget.current === draftTarget) return;
    initializedTarget.current = draftTarget;
    setTitle(card?.title ?? '');
    setDescription(card?.description ?? '');
    setColor(card?.color ?? null);
    setChecklists(card?.checklists ?? []);
    setDueDate(card?.dueDate ?? '');
    setCompleted(card?.completed ?? false);
    setLabelIds(card?.labelIds ?? []);
    setLinkCalendar(Boolean(card?.linkedEventId));
    setStagedFiles([]);
    setNewLabel('');
    setValidationError('');
    setEditingDescription(false);
    setShowColorPicker(false);
    setShowLabelManager(false);
    clearError();
  }, [open, draftTarget, card?.title, card?.description, card?.color, card?.checklists, card?.dueDate,
    card?.completed, card?.labelIds, card?.linkedEventId, clearError]);

  /* ── Unsaved changes guard ───────────────────────────────────────────── */

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (open && card && (title !== card.title || description !== card.description || color !== (card.color ?? null)
        || JSON.stringify(checklists) !== JSON.stringify(card.checklists ?? []))) {
        event.preventDefault(); event.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [open, card, title, description, color, checklists]);

  /* ── Escape key / backdrop close ─────────────────────────────────────── */

  useEffect(() => {
    if (!open) return undefined;
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
    document.body.style.overflow = 'hidden';
    document.body.style.paddingRight = `${scrollbarWidth}px`;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !task.busy) handleClose(); };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      document.body.style.paddingRight = '';
    };
  }, [open, task.busy]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ── Derived ─────────────────────────────────────────────────────────── */

  const column = board.columns.find((c) => c.id === (card?.columnId ?? columnId));
  const linkedEvent = card ? events.find((e) => e.id === card.linkedEventId) : undefined;
  const activeLabels = board.labels.filter((l) => (card ? card.labelIds : labelIds).includes(l.id));
  const effectiveDueDate = card ? card.dueDate : dueDate;
  const effectiveCompleted = card ? card.completed : completed;

  if (!card && !columnId) return null;

  /* ── Actions ─────────────────────────────────────────────────────────── */

  const toggleLabel = (labelId: string) => {
    const current = card ? card.labelIds : labelIds;
    const next = current.includes(labelId) ? current.filter((id) => id !== labelId) : [...current, labelId];
    if (card) void updateCard(card.id, { labelIds: next });
    else setLabelIds(next);
  };

  const createLabelAction = () => {
    const name = newLabel.trim();
    if (!name) return;
    void task.run(async () => {
      const updatedBoard = await addLabel(board.id, { name, color: LABEL_COLORS[board.labels.length % LABEL_COLORS.length] });
      if (!card) {
        const added = updatedBoard.labels.find((label) => !board.labels.some((existing) => existing.id === label.id));
        if (added) setLabelIds((previous) => [...previous, added.id]);
      }
      setNewLabel('');
    });
  };

  const removeAttachment = (attachmentId: string) => {
    if (card) removeLocalAttachment(card.id, attachmentId);
    else setStagedFiles((files) => files.filter((_, index) => String(index) !== attachmentId));
    info('Attachment removed', 'This change only affects this session.');
  };

  const saveDescription = () => {
    if (card && description !== card.description) {
      void updateCard(card.id, { description });
    }
    setEditingDescription(false);
  };

  const handleClose = () => {
    if (task.busy) return;
    if (card) {
      // Auto-save pending changes
      const cleanChecklists = checklists.map((checklist) => ({
        ...checklist, title: checklist.title.trim() || 'Checklist',
        items: checklist.items.map((item) => ({ ...item, text: item.text.trim() })).filter((item) => item.text),
      }));
      const patch: Partial<KanbanCard> = {};
      const trimmed = title.trim();
      if (trimmed && trimmed !== card.title) patch.title = trimmed;
      if (description !== card.description) patch.description = description;
      if (color !== (card.color ?? null)) patch.color = color;
      if (JSON.stringify(cleanChecklists) !== JSON.stringify(card.checklists ?? [])) patch.checklists = cleanChecklists;
      if (Object.keys(patch).length) void updateCard(card.id, patch);
    }
    onClose();
  };

  const saveAndClose = () => task.run(async () => {
    const trimmed = title.trim();
    if (!trimmed) { setValidationError('Give the card a title.'); return; }
    setValidationError('');
    if (card) {
      const cleanChecklists = checklists.map((checklist) => ({
        ...checklist, title: checklist.title.trim() || 'Checklist',
        items: checklist.items.map((item) => ({ ...item, text: item.text.trim() })).filter((item) => item.text),
      }));
      const patch: Partial<KanbanCard> = {};
      if (trimmed !== card.title) patch.title = trimmed;
      if (description !== card.description) patch.description = description;
      if (color !== (card.color ?? null)) patch.color = color;
      if (JSON.stringify(cleanChecklists) !== JSON.stringify(card.checklists ?? [])) patch.checklists = cleanChecklists;
      if (Object.keys(patch).length) await updateCard(card.id, patch);
    } else if (columnId) {
      const created = await createCard(board.id, columnId, trimmed, {
        description, dueDate: dueDate || null, labelIds, completed, color,
      });
      if (stagedFiles.length) {
        attachToCard(created.id, stagedFiles);
        warning('Attachments are temporary', 'File storage is not configured yet.');
      }
      if (linkCalendar) {
        try { await setCardCalendarLink(created.id, true); }
        catch { onCreated?.(created.id); return; }
      }
    }
    onClose();
  });

  /* ── Sidebar action button ───────────────────────────────────────────── */

  const SidebarButton = ({ icon: Icon, label, active, onClick, className: cls }: {
    icon: typeof PaperclipIcon; label: string; active?: boolean; onClick: () => void; className?: string;
  }) => (
    <button type="button" onClick={onClick} className={cn(
      'flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13px] font-medium transition-all duration-150 shadow-soft',
      active
        ? 'bg-accent-soft text-accent border border-accent/40 font-semibold'
        : 'bg-surface text-ink border border-line hover:bg-surface-alt hover:border-line-strong',
      cls
    )}>
      <Icon className="h-4 w-4 shrink-0" />
      <span className="flex-1">{label}</span>
    </button>
  );

  /* ── Render ──────────────────────────────────────────────────────────── */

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
            onClick={handleClose}
            aria-hidden="true"
          />

          {/* Dialog */}
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={card ? card.title : 'New card'}
            className="pointer-events-auto relative my-auto w-full max-w-4xl rounded-2xl border border-line bg-surface shadow-pop"
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
          >
            {/* ── Color cover banner ───────────────────────────────────── */}
            {color && (
              <div
                className="h-20 w-full rounded-t-2xl transition-colors duration-300"
                style={{ backgroundColor: color }}
              />
            )}

            {/* ── Close button ─────────────────────────────────────────── */}
            <button
              type="button"
              onClick={handleClose}
              aria-label="Close"
              className={cn(
                'absolute right-3 z-10 grid h-8 w-8 place-items-center rounded-full transition-colors duration-150',
                color
                  ? 'top-3 bg-black/20 text-white hover:bg-black/35'
                  : 'top-3.5 text-ink-subtle hover:bg-sunken hover:text-ink'
              )}
            >
              <XIcon className="h-4 w-4" />
            </button>

            {/* ── Header ───────────────────────────────────────────────── */}
            <div className={cn('px-6 pb-0', color ? 'pt-4' : 'pt-5')}>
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

              {/* Title — inline editable */}
              <input
                value={title}
                onChange={(e) => { setTitle(e.target.value); setValidationError(''); }}
                placeholder={isNew ? 'Card title' : 'Untitled'}
                autoFocus={isNew}
                disabled={task.busy}
                className={cn(
                  'w-full border-0 bg-transparent text-[20px] font-bold leading-tight text-ink placeholder:text-ink-subtle/50',
                  'focus:outline-none focus:ring-0',
                  'pb-1'
                )}
              />

              {/* Labels bar — Trello-style colored pill chips */}
              {activeLabels.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {activeLabels.map((label) => (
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

              {/* Validation / error */}
              {(task.error || validationError) && (
                <p role="alert" className="mt-2 rounded-lg border border-danger/30 bg-danger-soft px-3 py-2 text-[13px] text-danger shadow-soft">
                  {task.error || validationError}
                </p>
              )}
            </div>

            {/* ── Two-column body ──────────────────────────────────────── */}
            <div className="grid gap-0 px-6 pb-6 pt-5 lg:grid-cols-[minmax(0,1fr)_220px] lg:gap-6">

              {/* ── LEFT: Main content ─────────────────────────────────── */}
              <div className="min-w-0 space-y-6">

                {/* Description section */}
                <section>
                  <div className="mb-2 flex items-center gap-2">
                    <AlignLeftIcon className="h-4 w-4 text-ink-muted" />
                    <h3 className="text-[13px] font-semibold text-ink">Description</h3>
                    {card && !editingDescription && description && (
                      <button
                        type="button"
                        onClick={() => { setEditingDescription(true); setTimeout(() => descriptionRef.current?.focus(), 50); }}
                        className="ml-auto rounded-md border border-line bg-surface px-2.5 py-1 text-[11.5px] font-medium text-ink-muted shadow-soft hover:bg-surface-alt hover:border-line-strong hover:text-ink transition-colors"
                      >
                        Edit
                      </button>
                    )}
                  </div>

                  {(editingDescription || isNew || !description) ? (
                    <div>
                      <textarea
                        ref={descriptionRef}
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        onBlur={card ? saveDescription : undefined}
                        placeholder="Add a more detailed description…"
                        disabled={task.busy}
                        rows={isNew ? 3 : 5}
                        className={cn(
                          'w-full resize-y rounded-xl border border-line bg-surface px-4 py-3 text-[13.5px] leading-relaxed text-ink shadow-soft',
                          'placeholder:text-ink-subtle/60 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent/30',
                          'transition-colors duration-150'
                        )}
                      />
                      {card && editingDescription && (
                        <div className="mt-2 flex gap-2">
                          <Button size="sm" variant="primary" onClick={saveDescription}>Save</Button>
                          <Button size="sm" variant="ghost" onClick={() => {
                            setDescription(card.description);
                            setEditingDescription(false);
                          }}>Cancel</Button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => { setEditingDescription(true); setTimeout(() => descriptionRef.current?.focus(), 50); }}
                      className="w-full rounded-xl border border-line bg-surface px-4 py-3 text-left text-[13.5px] leading-relaxed text-ink whitespace-pre-wrap break-words shadow-soft hover:border-line-strong hover:bg-surface-alt transition-colors"
                    >
                      {description}
                    </button>
                  )}
                </section>

                {/* Due date badge — inline display */}
                {effectiveDueDate && (
                  <div className="flex items-center gap-2">
                    <CalendarClockIcon className="h-4 w-4 text-ink-muted" />
                    <span className={cn(
                      'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[12px] font-semibold shadow-soft',
                      dueBadge(effectiveDueDate, effectiveCompleted).className
                    )}>
                      {effectiveCompleted && <CheckIcon className="h-3 w-3" />}
                      {dueBadge(effectiveDueDate, effectiveCompleted).label}
                    </span>
                  </div>
                )}

                {/* Checklists section */}
                {(card || checklists.length > 0) && (
                  <CardChecklists checklists={checklists} onChange={setChecklists} disabled={task.busy} />
                )}

                {/* Attachments — inline cards */}
                {((card ? card.attachments.length : stagedFiles.length) > 0) && (
                  <section>
                    <div className="mb-2 flex items-center gap-2">
                      <PaperclipIcon className="h-4 w-4 text-ink-muted" />
                      <h3 className="text-[13px] font-semibold text-ink">
                        Attachments
                        <span className="ml-1.5 text-ink-muted font-normal">
                          ({card ? card.attachments.length : stagedFiles.length})
                        </span>
                      </h3>
                    </div>
                    <ul className="space-y-2">
                      {(card ? card.attachments : stagedFiles.map((file, index) => ({
                        id: String(index), name: file.name, size: file.size, url: '',
                      }))).map((attachment) => (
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
                          <button
                            type="button"
                            onClick={() => removeAttachment(attachment.id)}
                            aria-label={`Remove ${attachment.name}`}
                            className="grid h-7 w-7 shrink-0 place-items-center rounded-md text-ink-subtle opacity-0 transition-all group-hover:opacity-100 hover:bg-danger-soft hover:text-danger"
                          >
                            <XIcon className="h-3.5 w-3.5" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

                {/* Calendar link display */}
                {linkedEvent && (
                  <div className="flex items-center gap-2.5 rounded-xl border border-accent/25 bg-accent-soft/40 px-3.5 py-2.5 shadow-soft">
                    <LinkIcon className="h-4 w-4 shrink-0 text-accent" />
                    <div className="min-w-0 flex-1">
                      <p className="text-[12.5px] font-semibold text-accent">Linked to calendar</p>
                      <p className="text-[11.5px] text-ink-muted">
                        {format(parseISO(linkedEvent.start.split('T')[0]), 'EEE d MMM')} · {formatTime(parseLocal(linkedEvent.start))}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* ── RIGHT: Sidebar actions ─────────────────────────────── */}
              <aside className="mt-6 space-y-2 lg:mt-0">
                <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                  Actions
                </p>

                {/* Mark as done */}
                <SidebarButton
                  icon={CheckSquareIcon}
                  label={effectiveCompleted ? 'Completed' : 'Mark as done'}
                  active={effectiveCompleted}
                  onClick={() => {
                    if (card) void updateCard(card.id, { completed: !card.completed });
                    else setCompleted(!completed);
                  }}
                />

                {/* Due date */}
                <div className="relative">
                  <SidebarButton icon={CalendarClockIcon} label="Due date" active={Boolean(effectiveDueDate)}
                    onClick={() => {
                      const input = document.getElementById('card-due-hidden') as HTMLInputElement | null;
                      input?.showPicker?.();
                      input?.focus();
                    }}
                  />
                  <input
                    id="card-due-hidden"
                    type="date"
                    value={card ? card.dueDate ?? '' : dueDate}
                    disabled={task.busy}
                    className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                    onChange={(e) => {
                      if (card) void updateCard(card.id, { dueDate: e.target.value || null });
                      else setDueDate(e.target.value);
                    }}
                  />
                </div>

                {/* Labels toggle */}
                <SidebarButton
                  icon={TagIcon}
                  label={`Labels (${activeLabels.length})`}
                  active={activeLabels.length > 0}
                  onClick={() => setShowLabelManager(!showLabelManager)}
                />

                {/* Labels dropdown */}
                {showLabelManager && (
                  <div className="rounded-xl border border-line bg-surface p-3.5 shadow-soft space-y-2.5">
                    <div className="flex flex-wrap gap-1.5">
                      {board.labels.map((label) => {
                        const active = (card ? card.labelIds : labelIds).includes(label.id);
                        return (
                          <button
                            key={label.id}
                            type="button"
                            aria-pressed={active}
                            disabled={task.busy}
                            onClick={() => toggleLabel(label.id)}
                            className={cn(
                              'rounded-md border px-2.5 py-1 text-[11px] font-semibold shadow-soft transition-all duration-150',
                              !active && 'border-line bg-surface-alt text-ink-muted hover:border-line-strong hover:bg-sunken'
                            )}
                            style={active ? { backgroundColor: `${label.color}22`, borderColor: label.color, color: label.color } : undefined}
                          >
                            {label.name}
                          </button>
                        );
                      })}
                    </div>
                    <div className="flex gap-1.5">
                      <Input
                        value={newLabel}
                        placeholder="New label"
                        className="h-8 text-[11.5px]"
                        onChange={(e) => setNewLabel(e.target.value)}
                        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); createLabelAction(); } }}
                      />
                      <Button size="sm" variant="secondary" onClick={createLabelAction} className="h-8 px-2.5 text-[11.5px]">
                        <PlusIcon className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                )}

                {/* Color picker */}
                <SidebarButton
                  icon={PaletteIcon}
                  label="Cover color"
                  active={Boolean(color)}
                  onClick={() => setShowColorPicker(!showColorPicker)}
                />

                {showColorPicker && (
                  <div className="rounded-xl border border-line bg-surface p-3.5 shadow-soft">
                    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Card color">
                      <button
                        type="button"
                        disabled={task.busy}
                        aria-label="No card color"
                        aria-pressed={color === null}
                        onClick={() => setColor(null)}
                        className={cn(
                          'grid h-6 w-6 place-items-center rounded-full border bg-surface text-[10px] text-ink-muted shadow-soft',
                          color === null ? 'border-accent ring-2 ring-accent/25' : 'border-line-strong'
                        )}
                      >
                        <XIcon className="h-3 w-3" />
                      </button>
                      {CARD_COLOR_OPTIONS.map((option) => (
                        <button
                          key={option.value}
                          type="button"
                          disabled={task.busy}
                          aria-label={`${option.name} card color`}
                          aria-pressed={color === option.value}
                          title={option.name}
                          onClick={() => setColor(option.value)}
                          className={cn(
                            'h-6 w-6 rounded-full border-2 border-surface shadow-soft transition-transform hover:scale-110',
                            color === option.value && 'ring-2 ring-accent ring-offset-1 ring-offset-surface'
                          )}
                          style={{ backgroundColor: option.value }}
                        />
                      ))}
                    </div>
                  </div>
                )}

                {/* Attachments */}
                <SidebarButton
                  icon={PaperclipIcon}
                  label="Attach file"
                  onClick={() => fileInput.current?.click()}
                />
                <input
                  ref={fileInput}
                  type="file"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    const selected = e.target.files;
                    if (selected?.length) {
                      if (card) {
                        attachToCard(card.id, selected);
                        warning('Attachment is temporary', 'File storage is not configured yet.');
                      } else setStagedFiles((files) => [...files, ...Array.from(selected)]);
                    }
                    e.target.value = '';
                  }}
                />

                {/* Calendar link */}
                <div className="rounded-xl border border-line bg-surface p-3.5 shadow-soft">
                  <Switch
                    checked={card ? Boolean(card.linkedEventId) : linkCalendar}
                    disabled={task.busy}
                    onChange={(next) => { if (card) void setCardCalendarLink(card.id, next); else setLinkCalendar(next); }}
                    label="Calendar event"
                    description="Sync with calendar"
                  />
                </div>

                {/* Divider */}
                <div className="my-2 border-t border-line" />

                {/* Delete card */}
                {card && (
                  <button
                    type="button"
                    disabled={task.busy}
                    onClick={() => task.run(async () => { await deleteCard(card.id); onClose(); })}
                    className="flex w-full items-center gap-2.5 rounded-lg border border-line bg-surface px-3 py-2 text-left text-[13px] font-medium text-danger shadow-soft transition-all duration-150 hover:border-danger/30 hover:bg-danger-soft hover:text-danger"
                  >
                    <Trash2Icon className="h-4 w-4 shrink-0" />
                    Delete card
                  </button>
                )}
              </aside>
            </div>

            {/* ── Footer ───────────────────────────────────────────────── */}
            <footer className="flex items-center justify-between gap-3 border-t border-line bg-surface-alt px-6 py-3.5 rounded-b-2xl">
              <div className="text-[11.5px] text-ink-muted">
                {card && (
                  <>Created {format(parseISO(card.createdAt), 'MMM d, yyyy')}</>
                )}
              </div>
              <div className="flex items-center gap-2">
                {isNew && <Button variant="ghost" size="sm" onClick={onClose} disabled={task.busy}>Cancel</Button>}
                <Button variant="primary" size="sm" onClick={saveAndClose} disabled={task.busy}>
                  {task.busy ? (
                    <><Loader2Icon className="h-3.5 w-3.5 animate-spin" /> Saving…</>
                  ) : isNew ? (
                    <><PlusIcon className="h-3.5 w-3.5" /> Create card</>
                  ) : (
                    'Save & close'
                  )}
                </Button>
              </div>
            </footer>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
