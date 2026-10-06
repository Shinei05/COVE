import React, { useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { PencilIcon, PlusIcon, Trash2Icon } from 'lucide-react';
import type { Board, BoardColumn as ColumnType, KanbanCard } from '../../types/kanban';
import { CardTile } from './CardTile';
import { Menu } from '../ui/Menu';
import { cn } from '../../utils/cn';

export interface BoardColumnProps {
  board: Board;
  column: ColumnType;
  cards: KanbanCard[];
  draggingCard: { id: string; height: number } | null;
  pendingCardIds: ReadonlySet<string>;
  onDragCardStart: (id: string, height: number) => void;
  onDragCardEnd: () => void;
  onOpenCard: (card: KanbanCard) => void;
  onEditCard: (card: KanbanCard) => void;
  onToggleComplete: (card: KanbanCard) => void;
  onAddCard: () => void;
  onMoveCard: (cardId: string, beforeCardId: string | null) => void;
  onRename: () => void;
  onDelete: () => void;
}

const DRAG_TYPE = 'application/cove-card';

export function BoardColumn({
  board,
  column,
  cards,
  draggingCard,
  pendingCardIds,
  onDragCardStart,
  onDragCardEnd,
  onOpenCard,
  onEditCard,
  onToggleComplete,
  onAddCard,
  onMoveCard,
  onRename,
  onDelete
}: BoardColumnProps) {
  const [overColumn, setOverColumn] = useState(false);
  const [previewBeforeId, setPreviewBeforeId] = useState<string | null | undefined>(undefined);
  const dragStartFrame = useRef<number | null>(null);
  const reduceMotion = useReducedMotion();

  const readId = (event: React.DragEvent) => event.dataTransfer.getData(DRAG_TYPE);
  const clearPreview = () => {
    setOverColumn(false);
    setPreviewBeforeId(undefined);
  };
  const dropCard = (event: React.DragEvent, beforeId: string | null) => {
    event.preventDefault();
    event.stopPropagation();
    const id = readId(event);
    clearPreview();
    onDragCardEnd();
    if (id && id !== beforeId) onMoveCard(id, beforeId);
  };
  const dropPreview = (beforeId: string | null) => (
    <motion.li
      key={`preview-${beforeId ?? 'end'}`}
      aria-hidden="true"
      className="shrink-0 rounded-lg border-2 border-dashed border-accent/60 bg-accent-soft/70"
      initial={reduceMotion ? false : { height: 0, opacity: 0 }}
      animate={{ height: draggingCard?.height ?? 72, opacity: 1 }}
      exit={reduceMotion ? undefined : { height: 0, opacity: 0 }}
      transition={{ duration: reduceMotion ? 0 : 0.18, ease: 'easeOut' }}
      onDragOver={(event) => { event.preventDefault(); event.stopPropagation(); }}
      onDrop={(event) => dropCard(event, beforeId)}
    />
  );
  const showPreview = Boolean(draggingCard && overColumn && previewBeforeId !== undefined);

  return (
    <motion.section
      aria-label={column.title}
      onDragOver={(e) => {
        if (!draggingCard) return;
        e.preventDefault();
        setOverColumn(true);
        if (!(e.target as HTMLElement).closest('[data-kanban-card]')) setPreviewBeforeId(null);
      }}
      onDragLeave={(e) => {
        const bounds = e.currentTarget.getBoundingClientRect();
        if (e.clientX < bounds.left || e.clientX > bounds.right ||
            e.clientY < bounds.top || e.clientY > bounds.bottom) {
          clearPreview();
        }
      }}
      onDragEndCapture={() => {
        if (dragStartFrame.current !== null) cancelAnimationFrame(dragStartFrame.current);
        dragStartFrame.current = null;
        clearPreview();
        onDragCardEnd();
      }}
      onDrop={(e) => dropCard(e, null)}
      className={cn(
        'flex w-[288px] shrink-0 flex-col rounded-xl border bg-surface-alt transition-colors duration-150 ease-out',
        'max-h-full',
        draggingCard && overColumn ? 'border-accent' : 'border-line'
      )}
      animate={{ backgroundColor: draggingCard && overColumn ? 'var(--cove-accent-soft)' : 'var(--cove-surface-alt)' }}
      transition={{ duration: reduceMotion ? 0 : 0.16 }}>
      
      <header className="flex items-center gap-2 px-3 py-2.5">
        <h3 className="min-w-0 flex-1 truncate text-[13px] font-semibold text-ink">{column.title}</h3>
        <span className="rounded-md bg-sunken px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-ink-muted">
          {cards.length}
        </span>
        <Menu
          label={`${column.title} column options`}
          items={[
          { label: 'Rename column', icon: PencilIcon, onSelect: onRename },
          { label: 'Delete column', icon: Trash2Icon, onSelect: onDelete, destructive: true }]
          } />
        
      </header>

      <ul className="relative flex min-h-[2rem] flex-1 flex-col gap-2 overflow-y-auto px-2.5 pb-2">
        <AnimatePresence initial={false}>
        {cards.flatMap((card) => [
        ...(showPreview && previewBeforeId === card.id ? [dropPreview(card.id)] : []),
        <CardTile
          key={card.id}
          card={card}
          labels={board.labels}
          isDropTarget={showPreview && previewBeforeId === card.id}
          isLifted={draggingCard?.id === card.id || pendingCardIds.has(card.id)}
          onOpen={() => onOpenCard(card)}
          onEdit={() => onEditCard(card)}
          onToggleComplete={() => onToggleComplete(card)}
          onDragStart={(e) => {
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData(DRAG_TYPE, card.id);
            const height = e.currentTarget.getBoundingClientRect().height;
            // Let the browser capture its native drag image before lifting the source.
            dragStartFrame.current = requestAnimationFrame(() => {
              dragStartFrame.current = null;
              onDragCardStart(card.id, height);
            });
          }}
          onDragOverCard={(e) => {
            if (!draggingCard) return;
            e.preventDefault();
            setPreviewBeforeId(draggingCard.id === card.id ? undefined : card.id);
          }}
          onDropOnCard={(e) => dropCard(e, card.id)} />

        ])}
        {showPreview && previewBeforeId === null && dropPreview(null)}
        </AnimatePresence>
      </ul>

      <div className="px-2.5 pb-2.5">
        <button
          type="button"
          onClick={onAddCard}
          className="flex w-full items-center gap-1.5 rounded-lg border border-transparent px-2 py-1.5 text-left text-[12.5px] font-medium text-ink-muted transition-colors duration-150 ease-out hover:border-line hover:bg-surface hover:text-ink">
          
          <PlusIcon className="h-3.5 w-3.5" aria-hidden="true" />
          Add a card
        </button>
      </div>
    </motion.section>);

}
