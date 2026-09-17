import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeftIcon, KanbanSquareIcon, PencilIcon, PlusIcon, Trash2Icon } from 'lucide-react';
import type { KanbanCard } from '../types/kanban';
import { useWorkspace } from '../contexts/WorkspaceContext';
import { PageHeader } from '../components/layout/PageHeader';
import { BoardColumn } from '../components/kanban/BoardColumn';
import { CardDialog } from '../components/kanban/CardDialog';
import { Button } from '../components/ui/Button';
import { Menu } from '../components/ui/Menu';
import { EmptyState } from '../components/ui/EmptyState';
import { PromptDialog } from '../components/ui/PromptDialog';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';

export function BoardPage() {
  const { boardId } = useParams<{boardId: string;}>();
  const navigate = useNavigate();
  const {
    boards,
    cards,
    createCard,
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
  const [addingColumn, setAddingColumn] = useState(false);
  const [renamingColumn, setRenamingColumn] = useState<string | null>(null);
  const [deletingColumn, setDeletingColumn] = useState<string | null>(null);
  const [renamingBoard, setRenamingBoard] = useState(false);
  const [deletingBoard, setDeletingBoard] = useState(false);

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
              onSelect: () => setDeletingBoard(true),
              destructive: true
            }]
            } />
          
          </>
        } />
      

      {/* Kanban scroll area — bleeds through main's padding so the scrollbar sits at the true viewport bottom */}
      <div className="-mx-4 -mb-6 flex min-h-0 flex-1 overflow-x-auto px-4 pb-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:-mb-8 lg:px-8">
        <div className="flex items-start gap-3">
          {board.columns.map((column) =>
          <BoardColumn
            key={column.id}
            board={board}
            column={column}
            cards={boardCards.filter((c) => c.columnId === column.id)}
            onOpenCard={(card) => setOpenCardId(card.id)}
            onToggleComplete={(card) => updateCard(card.id, { completed: !card.completed })}
            onAddCard={(title) => createCard(board.id, column.id, title)}
            onMoveCard={(cardId, beforeCardId) => moveCard(cardId, column.id, beforeCardId)}
            onRename={() => setRenamingColumn(column.id)}
            onDelete={() => setDeletingColumn(column.id)} />

          )}

          <button
            type="button"
            onClick={() => setAddingColumn(true)}
            className="flex w-[288px] shrink-0 items-center gap-1.5 rounded-xl border border-dashed border-line-strong bg-surface-alt px-3 py-3 text-[13px] font-medium text-ink-muted transition-colors duration-150 ease-out hover:border-accent hover:text-ink">
            
            <PlusIcon className="h-4 w-4" />
            Add another column
          </button>
        </div>
      </div>

      <CardDialog
        open={Boolean(openCard)}
        card={openCard}
        board={board}
        onClose={() => setOpenCardId(null)} />
      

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
        onSubmit={(name) => {
          if (renamingColumn) renameColumn(board.id, renamingColumn, name);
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
      

      <ConfirmDialog
        open={Boolean(deletingColumn)}
        title="Delete this column?"
        body="Cards in the column will be deleted with it."
        confirmLabel="Delete column"
        onClose={() => setDeletingColumn(null)}
        onConfirm={() => {
          if (deletingColumn) deleteColumn(board.id, deletingColumn);
        }} />
      

      <ConfirmDialog
        open={deletingBoard}
        title="Delete this board?"
        body="Every card on the board will be removed. Linked calendar events stay, but lose their card."
        confirmLabel="Delete board"
        onClose={() => setDeletingBoard(false)}
        onConfirm={() => {
          deleteBoard(board.id);
          navigate('/boards');
        }} />
      
    </div>);

}