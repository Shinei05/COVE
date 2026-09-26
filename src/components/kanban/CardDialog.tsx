import { useEffect, useRef, useState } from 'react';
import { useAsyncTask } from '../../utils/useAsyncTask';
import { format, parseISO } from 'date-fns';
import { CalendarIcon, PaperclipIcon, PlusIcon, Trash2Icon, XIcon } from 'lucide-react';
import type { Board, KanbanCard } from '../../types/kanban';
import { useWorkspace } from '../../contexts/WorkspaceContext';
import { useToast } from '../../contexts/ToastContext';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Field } from '../ui/Field';
import { Input } from '../ui/Input';
import { Textarea } from '../ui/Textarea';
import { Switch } from '../ui/Switch';
import { formatBytes } from '../../utils/files';
import { formatTime } from '../../utils/date';
import { parseLocal } from '../../utils/date';
import { cn } from '../../utils/cn';

const LABEL_COLORS = ['#c0392f', '#a5661a', '#1c7a52', '#0f8f9e', '#2563c9', '#7a5cc4'];

export interface CardDialogProps {
  open: boolean;
  card: KanbanCard | null;
  board: Board;
  /** Column to receive a new card when card is null. */
  columnId?: string | null;
  onCreated?: (id: string) => void;
  onClose: () => void;
}

export function CardDialog({ open, card, board, columnId, onCreated, onClose }: CardDialogProps) {
  const { events, createCard, updateCard, deleteCard, attachToCard, removeAttachment: removeLocalAttachment, setCardCalendarLink, addLabel } = useWorkspace();
  const { warning, info } = useToast();
  const task = useAsyncTask();
  const { clearError } = task;
  const [title, setTitle] = useState(card?.title ?? '');
  const [description, setDescription] = useState(card?.description ?? '');
  const [dueDate, setDueDate] = useState(card?.dueDate ?? '');
  const [completed, setCompleted] = useState(card?.completed ?? false);
  const [labelIds, setLabelIds] = useState(card?.labelIds ?? []);
  const [linkCalendar, setLinkCalendar] = useState(Boolean(card?.linkedEventId));
  const [stagedFiles, setStagedFiles] = useState<File[]>([]);
  const [validationError, setValidationError] = useState('');
  const draftTarget = card?.id ?? `new:${board.id}:${columnId ?? ''}`;
  const initializedTarget = useRef<string | null>(null);
  useEffect(() => {
    if (!open) { initializedTarget.current = null; return; }
    if (initializedTarget.current === draftTarget) return;
    initializedTarget.current = draftTarget;
    setTitle(card?.title ?? '');
    setDescription(card?.description ?? '');
    setDueDate(card?.dueDate ?? '');
    setCompleted(card?.completed ?? false);
    setLabelIds(card?.labelIds ?? []);
    setLinkCalendar(Boolean(card?.linkedEventId));
    setStagedFiles([]);
    setNewLabel('');
    setValidationError('');
    clearError();
  }, [open, draftTarget, card?.title, card?.description, card?.dueDate,
    card?.completed, card?.labelIds, card?.linkedEventId, clearError]);
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (open && card && (title !== card.title || description !== card.description)) {
        event.preventDefault(); event.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [open, card, title, description]);
  const fileInput = useRef<HTMLInputElement>(null);
  const [newLabel, setNewLabel] = useState('');

  if (!card && !columnId) return null;

  const linkedEvent = card ? events.find((e) => e.id === card.linkedEventId) : undefined;

  const toggleLabel = (labelId: string) => {
    const current = card ? card.labelIds : labelIds;
    const next = current.includes(labelId) ? current.filter((id) => id !== labelId) : [...current, labelId];
    if (card) void updateCard(card.id, { labelIds: next });
    else setLabelIds(next);
  };

  const createLabel = () => {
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

  const saveAndClose = () => task.run(async () => {
    const trimmed = title.trim();
    if (!trimmed) { setValidationError('Give the card a title.'); return; }
    setValidationError('');
    if (card) {
      if (trimmed !== card.title || description !== card.description)
        await updateCard(card.id, { title: trimmed, description });
    } else if (columnId) {
      const created = await createCard(board.id, columnId, trimmed, {
        description, dueDate: dueDate || null, labelIds, completed,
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

  return (
    <Modal
      open={open}
      onClose={() => { if (!task.busy) { if (card) void saveAndClose(); else onClose(); } }}
      title={card ? 'Card' : 'New card'}
      description={card ? board.name : `${board.name} · ${board.columns.find((column) => column.id === columnId)?.title ?? ''}`}
      footer={
      <>
          {card && <Button
          variant="danger"
          size="sm"
          className="mr-auto"
          disabled={task.busy}
          onClick={() => task.run(async () => {
            await deleteCard(card.id);
            onClose();
          })}>
          
            <Trash2Icon className="h-3.5 w-3.5" />
            Delete card
          </Button>}
          {!card && <Button variant="ghost" size="sm" onClick={onClose} disabled={task.busy}>Cancel</Button>}
          <Button variant="primary" size="sm" onClick={saveAndClose} disabled={task.busy}>
            {task.busy ? 'Saving…' : card ? 'Save and close' : 'Create card'}
          </Button>
        </>
      }>
      
      <div className="flex flex-col gap-4">
        {(task.error || validationError) && <p role="alert" className="text-danger">{task.error || validationError}</p>}
        <Field label="Title" htmlFor="card-title">
          <Input
            id="card-title"
            autoFocus={!card}
            value={title}
            disabled={task.busy}
            onChange={(e) => { setTitle(e.target.value); setValidationError(''); }} />
          
        </Field>

        <Field label="Description" htmlFor="card-description">
          <Textarea
            id="card-description"
            rows={3}
            value={description}
            disabled={task.busy}
            placeholder="Add more detail"
            onChange={(e) => setDescription(e.target.value)} />
          
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Due date" htmlFor="card-due">
            <Input
              id="card-due"
              type="date"
              value={card ? card.dueDate ?? '' : dueDate}
              disabled={task.busy}
              onChange={(e) => {
                if (card) void updateCard(card.id, { dueDate: e.target.value || null });
                else setDueDate(e.target.value);
              }} />
            
          </Field>
          <div className="flex items-end pb-1">
            <Switch
              checked={card ? card.completed : completed}
              disabled={task.busy}
              onChange={(next) => { if (card) void updateCard(card.id, { completed: next }); else setCompleted(next); }}
              label="Mark as done" />
            
          </div>
        </div>

        <div>
          <p className="mb-1.5 text-[12px] font-medium text-ink-muted">Labels</p>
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
                    'rounded-md border px-2 py-1 text-[12px] font-medium transition-colors duration-150 ease-out',
                    !active && 'border-line bg-surface text-ink-muted hover:border-line-strong'
                  )}
                  style={
                  active ?
                  { backgroundColor: `${label.color}22`, borderColor: label.color, color: label.color } :
                  undefined
                  }>
                  
                  {label.name}
                </button>);

            })}
          </div>
          <div className="mt-2 flex gap-2">
            <Input
              value={newLabel}
              placeholder="New label"
              className="h-9 max-w-[12rem]"
              onChange={(e) => setNewLabel(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  createLabel();
                }
              }} />
            
            <Button size="sm" variant="secondary" onClick={createLabel}>
              <PlusIcon className="h-3.5 w-3.5" />
              Add label
            </Button>
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <p className="text-[12px] font-medium text-ink-muted">Attachments</p>
            <Button size="sm" variant="secondary" disabled={task.busy} onClick={() => fileInput.current?.click()}>
              <PaperclipIcon className="h-3.5 w-3.5" />
              Attach file
            </Button>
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
              }} />
            
          </div>
          {(card ? card.attachments.length : stagedFiles.length) === 0 ?
          <p className="rounded-lg border border-dashed border-line-strong px-3 py-3 text-[12.5px] text-ink-subtle">
              Nothing attached yet.
            </p> :

          <ul className="flex flex-col gap-1.5">
              {(card ? card.attachments : stagedFiles.map((file, index) => ({
                id: String(index), name: file.name, size: file.size, url: '',
              }))).map((attachment) =>
            <li
              key={attachment.id}
              className="flex items-center gap-2 rounded-lg border border-line bg-surface-alt px-3 py-2">
              
                  <PaperclipIcon className="h-3.5 w-3.5 shrink-0 text-ink-subtle" aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate text-[12.5px] text-ink">{attachment.name}</span>
                  <span className="shrink-0 text-[11.5px] text-ink-subtle">
                    {formatBytes(attachment.size)}
                  </span>
                  <button
                type="button"
                onClick={() => removeAttachment(attachment.id)}
                aria-label={`Remove ${attachment.name}`}
                className="grid h-6 w-6 shrink-0 place-items-center rounded-md text-ink-subtle transition-colors duration-150 ease-out hover:bg-sunken hover:text-danger">
                
                    <XIcon className="h-3.5 w-3.5" />
                  </button>
                </li>
            )}
            </ul>
          }
        </div>

        <div className="rounded-lg border border-line bg-surface-alt p-3.5">
          <Switch
            checked={card ? Boolean(card.linkedEventId) : linkCalendar}
            disabled={task.busy}
            onChange={(next) => { if (card) void setCardCalendarLink(card.id, next); else setLinkCalendar(next); }}
            label="Show this card on the calendar"
            description="Creates a linked event. Move either one and the other follows." />
          
          {linkedEvent &&
          <p className="mt-2 flex items-center gap-1.5 pl-12 text-[12px] text-accent">
              <CalendarIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {format(parseISO(linkedEvent.start.split('T')[0]), 'EEE d MMM')} ·{' '}
              {formatTime(parseLocal(linkedEvent.start))}
            </p>
          }
        </div>
      </div>
    </Modal>);

}
