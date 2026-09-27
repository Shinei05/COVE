import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { differenceInCalendarDays, parseISO } from 'date-fns';
import { ChevronRightIcon, KanbanSquareIcon, PencilIcon, PlusIcon, StarIcon, Trash2Icon } from 'lucide-react';
import { useWorkspace } from '../contexts/WorkspaceContext';
import { useConfirm } from '../contexts/ConfirmContext';
import { PageHeader } from '../components/layout/PageHeader';
import { Panel } from '../components/ui/Panel';
import { Button } from '../components/ui/Button';
import { Menu } from '../components/ui/Menu';
import { Badge } from '../components/ui/Badge';
import { EmptyState } from '../components/ui/EmptyState';
import { PromptDialog } from '../components/ui/PromptDialog';

export function BoardsPage() {
  const { boards, cards, createBoard, updateBoard, deleteBoard } = useWorkspace();
  const { confirm } = useConfirm();
  const navigate = useNavigate();
  const [creating, setCreating] = useState(false);
  const [renaming, setRenaming] = useState<string | null>(null);

  const stats = useMemo(
    () =>
    boards.map((board) => {
      const boardCards = cards.filter((c) => c.boardId === board.id);
      const open = boardCards.filter((c) => !c.completed);
      const overdue = open.filter(
        (c) => c.dueDate && differenceInCalendarDays(parseISO(c.dueDate), new Date()) < 0
      ).length;
      const dueSoon = open.filter((c) => {
        if (!c.dueDate) return false;
        const days = differenceInCalendarDays(parseISO(c.dueDate), new Date());
        return days >= 0 && days <= 2;
      }).length;
      return {
        board,
        total: boardCards.length,
        done: boardCards.length - open.length,
        overdue,
        dueSoon,
        columns: board.columns.map((column) => ({
          title: column.title,
          count: boardCards.filter((c) => c.columnId === column.id).length
        }))
      };
    }).sort((a, b) => Number(Boolean(b.board.starred)) - Number(Boolean(a.board.starred))),
    [boards, cards]
  );

  const renamingBoard = boards.find((b) => b.id === renaming);

  return (
    <div className="mx-auto w-full max-w-[1100px]">
      <PageHeader
        title="Boards"
        description="One board per project, with columns you name yourself."
        actions={
        <Button variant="primary" size="sm" onClick={() => setCreating(true)}>
            <PlusIcon className="h-4 w-4" />
            New board
          </Button>
        } />
      

      {boards.length === 0 ?
      <EmptyState
        icon={KanbanSquareIcon}
        title="No boards yet"
        body="Create a board for each project you are tracking — work, side projects, or the household admin."
        action={
        <Button variant="primary" size="sm" onClick={() => setCreating(true)}>
              <PlusIcon className="h-4 w-4" />
              New board
            </Button>
        } /> :


      <Panel padded={false}>
          <ul className="divide-y divide-line">
            {stats.map(({ board, total, done, overdue, dueSoon, columns }) =>
          <li key={board.id} className="group flex items-center gap-4 px-4 py-4 sm:px-5">
                <Link
              to={`/boards/${board.id}`}
              className="min-w-0 flex-1 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-accent/40">
              
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate text-[15px] font-semibold text-ink">{board.name}</h2>
                    {overdue > 0 && <Badge tone="danger">{overdue} overdue</Badge>}
                    {overdue === 0 && dueSoon > 0 && <Badge tone="warn">{dueSoon} due soon</Badge>}
                  </div>
                  {board.description &&
              <p className="mt-0.5 truncate text-[13px] text-ink-muted">{board.description}</p>
              }
                  <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-ink-muted">
                    {columns.map((column) =>
                <span key={column.title} className="whitespace-nowrap">
                        <span className="font-medium tabular-nums text-ink">{column.count}</span>{' '}
                        {column.title}
                      </span>
                )}
                    <span className="whitespace-nowrap text-ink-subtle">
                      {done} of {total} done
                    </span>
                  </div>
                </Link>
                <button type="button" aria-pressed={Boolean(board.starred)}
                  aria-label={board.starred ? `Remove ${board.name} from favorites` : `Add ${board.name} to favorites`}
                  title={board.starred ? 'Remove from favorites' : 'Add to favorites'}
                  onClick={() => { void updateBoard(board.id, { starred: !board.starred }); }}
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-ink-muted hover:bg-sunken hover:text-warn focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent">
                  <StarIcon className="h-4 w-4" fill={board.starred ? 'currentColor' : 'none'}
                    color={board.starred ? '#a5661a' : undefined} aria-hidden="true" />
                </button>
                <Menu
              label={`${board.name} options`}
              items={[
              { label: 'Rename board', icon: PencilIcon, onSelect: () => setRenaming(board.id) },
              {
                label: 'Delete board',
                icon: Trash2Icon,
                onSelect: () => { void confirm({
                  title: 'Delete this board?',
                  message: 'Every card on the board will be removed. Linked calendar events stay, but lose their card.',
                  confirmLabel: 'Delete board',
                  onConfirm: () => deleteBoard(board.id),
                }); },
                destructive: true
              }]
              } />
            
                <Link
              to={`/boards/${board.id}`}
              aria-label={`Open ${board.name}`}
              className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-ink-subtle transition-colors duration-150 ease-out hover:bg-sunken hover:text-ink">
              
                  <ChevronRightIcon className="h-4 w-4" />
                </Link>
              </li>
          )}
          </ul>
        </Panel>
      }

      <PromptDialog
        open={creating}
        title="New board"
        label="Board name"
        secondaryLabel="Description"
        placeholder="e.g. Home renovation"
        submitLabel="Create board"
        onClose={() => setCreating(false)}
        onSubmit={async (name, description) => {
          const board = await createBoard(name, description);
          navigate(`/boards/${board.id}`);
        }} />
      

      <PromptDialog
        open={Boolean(renamingBoard)}
        title="Rename board"
        label="Board name"
        secondaryLabel="Description"
        initialValue={renamingBoard?.name ?? ''}
        initialSecondary={renamingBoard?.description ?? ''}
        onClose={() => setRenaming(null)}
        onSubmit={async (name, description) => {
          if (renaming) await updateBoard(renaming, { name, description });
        }} />
      

    </div>);

}
