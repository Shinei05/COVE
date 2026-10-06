import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { differenceInCalendarDays, format, parseISO } from 'date-fns';
import { AlignLeftIcon, CalendarClockIcon, CheckIcon, CheckSquareIcon, LinkIcon, PaperclipIcon, PencilIcon } from 'lucide-react';
import type { BoardLabel, KanbanCard } from '../../types/kanban';
import { cn } from '../../utils/cn';

export interface CardTileProps {
  card: KanbanCard;
  labels: BoardLabel[];
  onOpen: () => void;
  onEdit: () => void;
  onToggleComplete: () => void;
  onDragStart: (event: React.DragEvent<HTMLElement>) => void;
  onDragOverCard: (event: React.DragEvent<HTMLElement>) => void;
  onDropOnCard: (event: React.DragEvent<HTMLElement>) => void;
  isDropTarget: boolean;
  isLifted: boolean;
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
  onEdit,
  onToggleComplete,
  onDragStart,
  onDragOverCard,
  onDropOnCard,
  isDropTarget,
  isLifted
}: CardTileProps) {
  const reduceMotion = useReducedMotion();
  const cardLabels = labels.filter((label) => card.labelIds.includes(label.id));
  const due = card.dueDate ? dueTone(card.dueDate, card.completed) : null;
  const hasDescription = Boolean(card.description.trim());
  const checklists = card.checklists ?? [];
  const checklistTotal = checklists.reduce((total, checklist) => total + checklist.items.length, 0);
  const checklistDone = checklists.reduce((total, checklist) => total + checklist.items.filter((item) => item.done).length, 0);
  const checklistsComplete = checklistTotal > 0 && checklistDone === checklistTotal;

  return (
    <motion.li
      data-kanban-card={card.id}
      aria-hidden={isLifted || undefined}
      layout={!reduceMotion && !isLifted}
      layoutId={reduceMotion || isLifted ? undefined : `kanban-card-${card.id}`}
      initial={reduceMotion ? false : { opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={reduceMotion ? undefined : { opacity: 0, scale: 0.98 }}
      transition={{ layout: { type: 'spring', stiffness: 420, damping: 36 }, opacity: { duration: 0.14 }, scale: { duration: 0.14 } }}
      draggable
      onDragStartCapture={onDragStart}
      onDragOver={onDragOverCard}
      onDrop={onDropOnCard}
      onClick={(event) => {
        if (!(event.target as HTMLElement).closest('button')) onOpen();
      }}
      className={cn(
        'group cursor-pointer rounded-lg border border-line bg-surface p-3 shadow-soft transition-colors duration-150 ease-out hover:border-line-strong active:cursor-grabbing',
        isDropTarget && 'border-accent',
        isLifted && 'invisible pointer-events-none absolute',
        card.completed && 'opacity-70'
      )}>

      {card.color && <div className="mb-2 h-1.5 w-10 rounded-full" style={{ backgroundColor: card.color }} aria-label="Card color" />}
      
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
        <button type="button" onClick={onEdit} aria-label={`Edit ${card.title}`} title="Edit card"
          className="grid h-6 w-6 shrink-0 place-items-center rounded-md text-ink-muted transition-opacity hover:bg-sunken hover:text-ink focus-visible:opacity-100 sm:opacity-0 sm:group-hover:opacity-100">
          <PencilIcon className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {(hasDescription || checklists.length > 0 || due || card.attachments.length > 0 || card.linkedEventId) &&
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 pl-6 text-[11.5px]">
          {hasDescription &&
        <span className="inline-flex items-center text-ink-muted" aria-label="Has description" title="Has description">
              <AlignLeftIcon className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
        }
          {checklists.length > 0 &&
        <span className={cn('inline-flex items-center gap-1 rounded px-1 py-0.5 tabular-nums',
          checklistsComplete ? 'bg-ok-soft text-ok' : 'text-ink-muted')}
          aria-label={`Checklist: ${checklistDone} of ${checklistTotal} items complete`}
          title={`${checklistDone} of ${checklistTotal} checklist items complete`}>
              <CheckSquareIcon className="h-3.5 w-3.5" aria-hidden="true" />
              {checklistDone}/{checklistTotal}
            </span>
        }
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
    </motion.li>);

}
