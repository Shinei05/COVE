import { useState } from 'react';
import { LayoutGroup } from 'framer-motion';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeftIcon, KanbanSquareIcon, PencilIcon, PlusIcon, StarIcon, Trash2Icon } from 'lucide-react';
import type { KanbanCard } from '../types/kanban';
import { useWorkspace } from '../contexts/WorkspaceContext';
import { useConfirm } from '../contexts/ConfirmContext';
import { useSession } from '../contexts/SessionContext';
import { recordAccomplishment } from '../utils/activityTracker';
import { PageHeader } from '../components/layout/PageHeader';
import { BoardColumn } from '../components/kanban/BoardColumn';
import { CardDialog } from '../components/kanban/CardDialog';
import { CardViewDialog } from '../components/kanban/CardViewDialog';
import { Button } from '../components/ui/Button';
import { Menu } from '../components/ui/Menu';
import { EmptyState } from '../components/ui/EmptyState';
import { PromptDialog } from '../components/ui/PromptDialog';

function staysInPlace(cards: KanbanCard[], movingCard: KanbanCard, columnId: string, beforeCardId: string | null) {
  if (movingCard.columnId !== columnId) return false;
  if (movingCard.id === beforeCardId) return true;

  const ordered = cards
    .filter((card) => card.columnId === columnId)
    .sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
  const currentIndex = ordered.findIndex((card) => card.id === movingCard.id);
  if (currentIndex < 0) return false;

  const withoutMovingCard = ordered.filter((card) => card.id !== movingCard.id);
  const beforeIndex = beforeCardId === null
    ? -1
    : withoutMovingCard.findIndex((card) => card.id === beforeCardId);
  const nextIndex = beforeIndex < 0 ? withoutMovingCard.length : beforeIndex;
  return currentIndex === nextIndex;
}

export function BoardPage() {
  const { boardId } = useParams<{boardId: string;}>();
  const navigate = useNavigate();
  const { confirm } = useConfirm();
  const { user } = useSession();
  const {
    boards,
    cards,
    updateCard,
    moveCard,
    addColumn,
    renameColumn,
    deleteColumn,
    updateBoard,
    deleteBoard
  } = useWorkspace();

  const board = boards.find((b) => b.id === boardId);
  const [openCardId, setOpenCardId] = useState<string | null>(null);
  const [cardMode, setCardMode] = useState<'view' | 'edit'>('view');
  const [creatingColumnId, setCreatingColumnId] = useState<string | null>(null);
  const [addingColumn, setAddingColumn] = useState(false);
  const [renamingColumn, setRenamingColumn] = useState<string | null>(null);
  const [renamingBoard, setRenamingBoard] = useState(false);
  const [draggingCard, setDraggingCard] = useState<{ id: string; height: number } | null>(null);
  const [pendingCardIds, setPendingCardIds] = useState<Set<string>>(() => new Set());

  if (!board) {
    return (
      <div className="mx-auto w-full max-w-[900px]">
        <EmptyState
          icon={KanbanSquareIcon}
          title="This board is gone"
          body="It may have been deleted. Head back to see the boards you still have."
          action={
          <Link
            to="/boards"
            className="inline-flex h-8 items-center rounded-lg border border-accent bg-accent px-3 text-[13px] font-medium text-accent-ink shadow-soft transition-colors duration-150 ease-out hover:bg-accent-hover">
            
              Back to boards
            </Link>
          } />
        
      </div>);

  }

  const boardCards = cards.filter((c) => c.boardId === board.id);
  const openCard: KanbanCard | null = boardCards.find((c) => c.id === openCardId) ?? null;
  const columnBeingRenamed = board.columns.find((c) => c.id === renamingColumn);
  const clearPendingCard = (cardId: string) => setPendingCardIds((current) => {
    const next = new Set(current);
    next.delete(cardId);
    return next;
  });

  return (
    <div className="mx-auto flex h-full w-full max-w-[1500px] flex-col">
      <Link
        to="/boards"
        className="mb-3 inline-flex items-center gap-1.5 text-[12.5px] font-medium text-ink-muted transition-colors duration-150 ease-out hover:text-ink">
        
        <ArrowLeftIcon className="h-3.5 w-3.5" />
        All boards
      </Link>

      <PageHeader
        title={board.name}
        description={board.description || undefined}
        actions={
        <>
            <Button size="sm" variant="secondary" aria-pressed={Boolean(board.starred)}
              onClick={() => { void updateBoard(board.id, { starred: !board.starred }); }}>
              <StarIcon className="h-4 w-4" fill={board.starred ? 'currentColor' : 'none'}
                color={board.starred ? '#a5661a' : undefined} />
              {board.starred ? 'Starred' : 'Star board'}
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setAddingColumn(true)}>
              <PlusIcon className="h-4 w-4" />
              Add column
            </Button>
            <Menu
            label="Board options"
            items={[
            { label: 'Rename board', icon: PencilIcon, onSelect: () => setRenamingBoard(true) },
            {
              label: 'Delete board',
              icon: Trash2Icon,
              onSelect: () => { void confirm({
                title: 'Delete this board?',
                message: 'Every card on the board will be removed. Linked calendar events stay, but lose their card.',
                confirmLabel: 'Delete board',
                onConfirm: async () => { await deleteBoard(board.id); navigate('/boards'); },
              }); },
              destructive: true
            }]
            } />
          
          </>
        } />
      

      {/* Kanban scroll area — bleeds through main's padding so the scrollbar sits at the true viewport bottom */}
      <div className="-mx-4 -mb-6 flex min-h-0 flex-1 overflow-x-auto px-4 pb-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:-mb-8 lg:px-8">
        <LayoutGroup id={`board-${board.id}`}>
        <div className="flex items-start gap-3">
          {board.columns.map((column) =>
          <BoardColumn
            key={column.id}
            board={board}
            column={column}
            cards={boardCards.filter((c) => c.columnId === column.id)}
            draggingCard={draggingCard}
            pendingCardIds={pendingCardIds}
            onDragCardStart={(id, height) => setDraggingCard({ id, height })}
            onDragCardEnd={() => setDraggingCard(null)}
            onOpenCard={(card) => { setOpenCardId(card.id); setCardMode('view'); }}
            onEditCard={(card) => { setOpenCardId(card.id); setCardMode('edit'); }}
            onToggleComplete={(card) => {
              const nextCompleted = !card.completed;
              if (nextCompleted && user?.id) {
                recordAccomplishment(user.id, {
                  category: 'kanban',
                  title: `Completed card: ${card.title}`,
                  detail: `Board: ${board.name}`,
                  link: `/boards/${board.id}`,
                });
              }
              void updateCard(card.id, { completed: nextCompleted });
            }}
            onAddCard={() => setCreatingColumnId(column.id)}
            onMoveCard={(cardId, beforeCardId) => {
              const movingCard = cards.find((c) => c.id === cardId);
              if (!movingCard || staysInPlace(boardCards, movingCard, column.id, beforeCardId)) return;
              const colTitle = column.title.toLowerCase();
              if (
                user?.id &&
                (colTitle.includes('done') || colTitle.includes('shipped') || colTitle.includes('closed'))
              ) {
                recordAccomplishment(user.id, {
                  category: 'kanban',
                  title: `Moved to ${column.title}: ${movingCard.title}`,
                  detail: `Board: ${board.name}`,
                  link: `/boards/${board.id}`,
                });
              }
              setPendingCardIds((current) => new Set(current).add(cardId));
              void moveCard(cardId, column.id, beforeCardId).then(
                () => clearPendingCard(cardId),
                () => clearPendingCard(cardId)
              );
            }}
            onRename={() => setRenamingColumn(column.id)}
            onDelete={() => { void confirm({
              title: 'Delete this column?',
              message: 'Cards in the column will be deleted with it.',
              confirmLabel: 'Delete column',
              onConfirm: () => deleteColumn(board.id, column.id),
            }); }} />

          )}

          <button
            type="button"
            onClick={() => setAddingColumn(true)}
            className="flex w-[288px] shrink-0 items-center gap-1.5 rounded-xl border border-dashed border-line-strong bg-surface-alt px-3 py-3 text-[13px] font-medium text-ink-muted transition-colors duration-150 ease-out hover:border-accent hover:text-ink">
            
            <PlusIcon className="h-4 w-4" />
            Add another column
          </button>
        </div>
        </LayoutGroup>
      </div>

      <CardViewDialog key={openCard?.id ?? 'closed'} open={Boolean(openCard && cardMode === 'view')} card={openCard}
        board={board} onEdit={() => setCardMode('edit')} onClose={() => setOpenCardId(null)} />

      <CardDialog
        open={Boolean((openCard && cardMode === 'edit') || creatingColumnId)}
        card={cardMode === 'edit' ? openCard : null}
        board={board}
        columnId={creatingColumnId}
        onCreated={(id) => { setCreatingColumnId(null); setOpenCardId(id); setCardMode('edit'); }}
        onClose={() => { setOpenCardId(null); setCreatingColumnId(null); }} />
      

      <PromptDialog
        open={addingColumn}
        title="Add a column"
        label="Column name"
        placeholder="e.g. Blocked"
        submitLabel="Add column"
        onClose={() => setAddingColumn(false)}
        onSubmit={(name) => addColumn(board.id, name)} />
      

      <PromptDialog
        open={Boolean(columnBeingRenamed)}
        title="Rename column"
        label="Column name"
        initialValue={columnBeingRenamed?.title ?? ''}
        onClose={() => setRenamingColumn(null)}
        onSubmit={async (name) => {
          if (renamingColumn) await renameColumn(board.id, renamingColumn, name);
        }} />
      

      <PromptDialog
        open={renamingBoard}
        title="Rename board"
        label="Board name"
        secondaryLabel="Description"
        initialValue={board.name}
        initialSecondary={board.description}
        onClose={() => setRenamingBoard(false)}
        onSubmit={(name, description) => updateBoard(board.id, { name, description })} />
      

    </div>);

}
