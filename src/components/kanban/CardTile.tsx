import React from 'react';
import { differenceInCalendarDays, format, parseISO } from 'date-fns';
import { CalendarClockIcon, CheckIcon, LinkIcon, PaperclipIcon } from 'lucide-react';
import type { BoardLabel, KanbanCard } from '../../types/kanban';
import { cn } from '../../utils/cn';

export interface CardTileProps {
  card: KanbanCard;
  labels: BoardLabel[];
  onOpen: () => void;
  onToggleComplete: () => void;
  onDragStart: (event: React.DragEvent<HTMLElement>) => void;
  onDragOverCard: (event: React.DragEvent<HTMLElement>) => void;
  onDropOnCard: (event: React.DragEvent<HTMLElement>) => void;
  isDropTarget: boolean;
}

function dueTone(dueDate: string, completed: boolean) {
  if (completed) return { className: 'text-ink-subtle', label: format(parseISO(dueDate), 'd MMM') };
  const days = differenceInCalendarDays(parseISO(dueDate), new Date());
  if (days < 0) return { className: 'text-danger font-medium', label: `Overdue · ${format(parseISO(dueDate), 'd MMM')}` };
  if (days === 0) return { className: 'text-warn font-medium', label: 'Due today' };
  if (days === 1) return { className: 'text-ink-muted', label: 'Due tomorrow' };
  return { className: 'text-ink-muted', label: `Due ${format(parseISO(dueDate), 'd MMM')}` };
}

export function CardTile({
  card,
  labels,
  onOpen,
  onToggleComplete,
  onDragStart,
  onDragOverCard,
  onDropOnCard,
  isDropTarget
}: CardTileProps) {
  const cardLabels = labels.filter((label) => card.labelIds.includes(label.id));
  const due = card.dueDate ? dueTone(card.dueDate, card.completed) : null;

  return (
    <li
      draggable
      onDragStart={onDragStart}
      onDragOver={onDragOverCard}
      onDrop={onDropOnCard}
      className={cn(
        'group cursor-grab rounded-lg border border-line bg-surface p-3 shadow-soft transition-colors duration-150 ease-out hover:border-line-strong active:cursor-grabbing',
        isDropTarget && 'border-accent',
        card.completed && 'opacity-70'
      )}>
      
      {cardLabels.length > 0 &&
      <div className="mb-2 flex flex-wrap gap-1">
          {cardLabels.map((label) =>
        <span
          key={label.id}
          className="rounded-[5px] px-1.5 py-0.5 text-[10.5px] font-medium"
          style={{ backgroundColor: `${label.color}22`, color: label.color }}>
          
              {label.name}
            </span>
        )}
        </div>
      }

      <div className="flex items-start gap-2">
        <button
          type="button"
          role="checkbox"
          aria-checked={card.completed}
          aria-label={card.completed ? 'Mark as not done' : 'Mark as done'}
          onClick={onToggleComplete}
          className={cn(
            'mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-[5px] border transition-colors duration-150 ease-out',
            card.completed ?
            'border-ok bg-ok text-white' :
            'border-line-strong text-transparent hover:border-accent'
          )}>
          
          <CheckIcon className="h-3 w-3" strokeWidth={3} />
        </button>
        <button
          type="button"
          onClick={onOpen}
          className="min-w-0 flex-1 text-left text-[13.5px] font-medium leading-snug text-ink">
          
          <span className={cn(card.completed && 'line-through')}>{card.title}</span>
        </button>
      </div>

      {(due || card.attachments.length > 0 || card.linkedEventId) &&
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 pl-6 text-[11.5px]">
          {due &&
        <span className={cn('inline-flex items-center gap-1', due.className)}>
              <CalendarClockIcon className="h-3 w-3" aria-hidden="true" />
              {due.label}
            </span>
        }
          {card.attachments.length > 0 &&
        <span className="inline-flex items-center gap-1 text-ink-muted">
              <PaperclipIcon className="h-3 w-3" aria-hidden="true" />
              {card.attachments.length}
            </span>
        }
          {card.linkedEventId &&
        <span className="inline-flex items-center gap-1 text-accent" title="Linked to a calendar event">
              <LinkIcon className="h-3 w-3" aria-hidden="true" />
              On calendar
            </span>
        }
        </div>
      }
    </li>);

}