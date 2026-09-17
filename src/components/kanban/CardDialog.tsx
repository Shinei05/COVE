import React, { useRef, useState } from 'react';
import { format, parseISO } from 'date-fns';
import { CalendarIcon, PaperclipIcon, PlusIcon, Trash2Icon, XIcon } from 'lucide-react';
import type { Board, KanbanCard } from '../../types/kanban';
import { useWorkspace } from '../../contexts/WorkspaceContext';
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
  onClose: () => void;
}

export function CardDialog({ open, card, board, onClose }: CardDialogProps) {
  const { events, updateCard, deleteCard, attachToCard, setCardCalendarLink, addLabel } = useWorkspace();
  const fileInput = useRef<HTMLInputElement>(null);
  const [newLabel, setNewLabel] = useState('');

  if (!card) return null;

  const linkedEvent = events.find((e) => e.id === card.linkedEventId);

  const toggleLabel = (labelId: string) => {
    const next = card.labelIds.includes(labelId) ?
    card.labelIds.filter((id) => id !== labelId) :
    [...card.labelIds, labelId];
    updateCard(card.id, { labelIds: next });
  };

  const createLabel = () => {
    const name = newLabel.trim();
    if (!name) return;
    addLabel(board.id, { name, color: LABEL_COLORS[board.labels.length % LABEL_COLORS.length] });
    setNewLabel('');
  };

  const removeAttachment = (attachmentId: string) =>
  updateCard(card.id, { attachments: card.attachments.filter((a) => a.id !== attachmentId) });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Card"
      description={board.name}
      footer={
      <>
          <Button
          variant="danger"
          size="sm"
          className="mr-auto"
          onClick={() => {
            deleteCard(card.id);
            onClose();
          }}>
          
            <Trash2Icon className="h-3.5 w-3.5" />
            Delete card
          </Button>
          <Button variant="primary" size="sm" onClick={onClose}>
            Done
          </Button>
        </>
      }>
      
      <div className="flex flex-col gap-4">
        <Field label="Title" htmlFor="card-title">
          <Input
            id="card-title"
            value={card.title}
            onChange={(e) => updateCard(card.id, { title: e.target.value })} />
          
        </Field>

        <Field label="Description" htmlFor="card-description">
          <Textarea
            id="card-description"
            rows={3}
            value={card.description}
            placeholder="Add more detail"
            onChange={(e) => updateCard(card.id, { description: e.target.value })} />
          
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Due date" htmlFor="card-due">
            <Input
              id="card-due"
              type="date"
              value={card.dueDate ?? ''}
              onChange={(e) => updateCard(card.id, { dueDate: e.target.value || null })} />
            
          </Field>
          <div className="flex items-end pb-1">
            <Switch
              checked={card.completed}
              onChange={(next) => updateCard(card.id, { completed: next })}
              label="Mark as done" />
            
          </div>
        </div>

        <div>
          <p className="mb-1.5 text-[12px] font-medium text-ink-muted">Labels</p>
          <div className="flex flex-wrap gap-1.5">
            {board.labels.map((label) => {
              const active = card.labelIds.includes(label.id);
              return (
                <button
                  key={label.id}
                  type="button"
                  aria-pressed={active}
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
            <Button size="sm" variant="secondary" onClick={() => fileInput.current?.click()}>
              <PaperclipIcon className="h-3.5 w-3.5" />
              Attach file
            </Button>
            <input
              ref={fileInput}
              type="file"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files) attachToCard(card.id, e.target.files);
                e.target.value = '';
              }} />
            
          </div>
          {card.attachments.length === 0 ?
          <p className="rounded-lg border border-dashed border-line-strong px-3 py-3 text-[12.5px] text-ink-subtle">
              Nothing attached yet.
            </p> :

          <ul className="flex flex-col gap-1.5">
              {card.attachments.map((attachment) =>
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
            checked={Boolean(card.linkedEventId)}
            onChange={(next) => setCardCalendarLink(card.id, next)}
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