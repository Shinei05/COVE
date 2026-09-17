import React, { useState } from 'react';
import { PencilIcon, PlusIcon, Trash2Icon } from 'lucide-react';
import type { Board, BoardColumn as ColumnType, KanbanCard } from '../../types/kanban';
import { CardTile } from './CardTile';
import { Menu } from '../ui/Menu';
import { Input } from '../ui/Input';
import { Button } from '../ui/Button';
import { cn } from '../../utils/cn';

export interface BoardColumnProps {
  board: Board;
  column: ColumnType;
  cards: KanbanCard[];
  onOpenCard: (card: KanbanCard) => void;
  onToggleComplete: (card: KanbanCard) => void;
  onAddCard: (title: string) => void;
  onMoveCard: (cardId: string, beforeCardId: string | null) => void;
  onRename: () => void;
  onDelete: () => void;
}

const DRAG_TYPE = 'application/cove-card';

export function BoardColumn({
  board,
  column,
  cards,
  onOpenCard,
  onToggleComplete,
  onAddCard,
  onMoveCard,
  onRename,
  onDelete
}: BoardColumnProps) {
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState('');
  const [overColumn, setOverColumn] = useState(false);
  const [overCardId, setOverCardId] = useState<string | null>(null);

  const submit = () => {
    const trimmed = title.trim();
    if (!trimmed) {
      setAdding(false);
      return;
    }
    onAddCard(trimmed);
    setTitle('');
  };

  const readId = (event: React.DragEvent) => event.dataTransfer.getData(DRAG_TYPE);

  return (
    <section
      aria-label={column.title}
      onDragOver={(e) => {
        e.preventDefault();
        setOverColumn(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
          setOverColumn(false);
          setOverCardId(null);
        }
      }}
      onDrop={(e) => {
        e.preventDefault();
        setOverColumn(false);
        setOverCardId(null);
        const id = readId(e);
        if (id) onMoveCard(id, null);
      }}
      className={cn(
        'flex w-[288px] shrink-0 flex-col rounded-xl border bg-surface-alt transition-colors duration-150 ease-out',
        'max-h-full',
        overColumn ? 'border-accent' : 'border-line'
      )}>
      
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

      <ul className="flex min-h-[2rem] flex-1 flex-col gap-2 overflow-y-auto px-2.5 pb-2">
        {cards.map((card) =>
        <CardTile
          key={card.id}
          card={card}
          labels={board.labels}
          isDropTarget={overCardId === card.id}
          onOpen={() => onOpenCard(card)}
          onToggleComplete={() => onToggleComplete(card)}
          onDragStart={(e) => {
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData(DRAG_TYPE, card.id);
          }}
          onDragOverCard={(e) => {
            e.preventDefault();
            setOverCardId(card.id);
          }}
          onDropOnCard={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setOverColumn(false);
            setOverCardId(null);
            const id = readId(e);
            if (id && id !== card.id) onMoveCard(id, card.id);
          }} />

        )}
      </ul>

      <div className="px-2.5 pb-2.5">
        {adding ?
        <div className="flex flex-col gap-2 rounded-lg border border-line bg-surface p-2 shadow-soft">
            <Input
            autoFocus
            value={title}
            placeholder="Card title"
            className="h-9"
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') submit();
              if (e.key === 'Escape') {
                setAdding(false);
                setTitle('');
              }
            }} />
          
            <div className="flex gap-2">
              <Button size="sm" variant="primary" onClick={submit}>
                Add card
              </Button>
              <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setAdding(false);
                setTitle('');
              }}>
              
                Cancel
              </Button>
            </div>
          </div> :

        <button
          type="button"
          onClick={() => setAdding(true)}
          className="flex w-full items-center gap-1.5 rounded-lg border border-transparent px-2 py-1.5 text-left text-[12.5px] font-medium text-ink-muted transition-colors duration-150 ease-out hover:border-line hover:bg-surface hover:text-ink">
          
            <PlusIcon className="h-3.5 w-3.5" aria-hidden="true" />
            Add a card
          </button>
        }
      </div>
    </section>);

}