import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { differenceInCalendarDays, format, isThisMonth, parseISO } from 'date-fns';
import {
  AlertTriangleIcon,
  CalendarIcon,
  CheckSquareIcon,
  FileTextIcon,
  NotebookPenIcon } from
'lucide-react';
import { useWorkspace } from '../contexts/WorkspaceContext';
import { useSession } from '../contexts/SessionContext';
import { PageHeader } from '../components/layout/PageHeader';
import { StatTile } from '../components/dashboard/StatTile';
import { UpNextPanel } from '../components/dashboard/UpNextPanel';
import { Panel } from '../components/ui/Panel';
import { buildAgenda } from '../utils/agenda';

export function DashboardPage() {
  const { events, calendars, cards, boards, notes } = useWorkspace();
  const { user } = useSession();
  const timeZone = user?.timeZone ?? 'UTC';

  const agenda = useMemo(
    () => buildAgenda({ events, calendars, cards, boards, timeZone }),
    [events, calendars, cards, boards, timeZone]
  );

  const openCards = cards.filter((card) => !card.completed && card.dueDate);
  const dueToday = openCards.filter(
    (card) => differenceInCalendarDays(parseISO(card.dueDate!), new Date()) === 0
  );
  const overdue = openCards.
  filter((card) => differenceInCalendarDays(parseISO(card.dueDate!), new Date()) < 0).
  sort((a, b) => (a.dueDate ?? '').localeCompare(b.dueDate ?? ''));
  const upcomingEvents = agenda.filter((item) => item.kind === 'event');
  const notesThisMonth = notes.filter((note) => isThisMonth(parseISO(note.createdAt)));
  const recentNotes = [...notes].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 4);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const firstName = (user?.name ?? '').split(' ')[0];

  return (
    <div className="mx-auto w-full max-w-[1300px]">
      <PageHeader
        title={`${greeting}${firstName ? `, ${firstName}` : ''}`}
        description={format(new Date(), 'EEEE d MMMM yyyy')} />
      

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          label="Due today"
          value={dueToday.length}
          detail={dueToday.length === 0 ? 'Nothing due today' : 'Across your boards'}
          icon={CheckSquareIcon}
          color="bg-blue-50 text-blue-500 dark:bg-blue-500/10 dark:text-blue-400"
          to="/boards" />

        <StatTile
          label="Overdue"
          value={overdue.length}
          detail={overdue.length === 0 ? 'All caught up' : 'Needs attention first'}
          icon={AlertTriangleIcon}
          color="bg-orange-50 text-orange-500 dark:bg-orange-500/10 dark:text-orange-400"
          to="/boards"
          alert={overdue.length > 0} />

        <StatTile
          label="Events this week"
          value={upcomingEvents.length}
          detail="Next seven days"
          icon={CalendarIcon}
          color="bg-teal-50 text-teal-500 dark:bg-teal-500/10 dark:text-teal-400"
          to="/calendar" />

        <StatTile
          label="Notes this month"
          value={notesThisMonth.length}
          detail={`${notes.length} total notes`}
          icon={NotebookPenIcon}
          color="bg-violet-50 text-violet-500 dark:bg-violet-500/10 dark:text-violet-400"
          to="/notes" />

      </div>


      <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <UpNextPanel items={agenda.slice(0, 9)} />

        <div className="flex flex-col gap-4">
          <Panel padded={false}>
            <h2 className="px-5 py-4 text-[14px] font-semibold text-ink">Needs attention</h2>
            {overdue.length === 0 ?
            <p className="border-t border-line px-5 py-4 text-[12.5px] text-ink-muted">
                Nothing is overdue right now.
              </p> :

            <ul className="divide-y divide-line border-t border-line">
                {overdue.slice(0, 4).map((card) =>
              <li key={card.id}>
                    <Link
                  to={`/boards/${card.boardId}`}
                  className="block px-5 py-3 transition-colors duration-150 ease-out hover:bg-surface-alt">
                  
                      <p className="truncate text-[13px] font-medium text-ink">{card.title}</p>
                      <p className="text-[11.5px] text-danger">
                        {Math.abs(differenceInCalendarDays(parseISO(card.dueDate!), new Date()))} days
                        overdue · {boards.find((b) => b.id === card.boardId)?.name}
                      </p>
                    </Link>
                  </li>
              )}
              </ul>
            }
          </Panel>

          <Panel padded={false}>
            <div className="flex items-baseline justify-between px-5 py-4">
              <h2 className="text-[14px] font-semibold text-ink">Recent notes</h2>
              <Link
                to="/notes"
                className="text-[12.5px] font-medium text-accent transition-colors duration-150 ease-out hover:text-accent-hover">
                
                All notes
              </Link>
            </div>
            <ul className="divide-y divide-line border-t border-line">
              {recentNotes.map((note) =>
              <li key={note.id}>
                  <Link
                  to="/notes"
                  className="flex items-center gap-2.5 px-5 py-3 transition-colors duration-150 ease-out hover:bg-surface-alt">
                  
                    {note.kind === 'checklist' ?
                  <CheckSquareIcon className="h-3.5 w-3.5 shrink-0 text-ink-subtle" aria-hidden="true" /> :

                  <FileTextIcon className="h-3.5 w-3.5 shrink-0 text-ink-subtle" aria-hidden="true" />
                  }
                    <span className="min-w-0 flex-1 truncate text-[13px] text-ink">{note.title}</span>
                    <span className="shrink-0 text-[11.5px] text-ink-subtle">
                      {format(parseISO(note.updatedAt), 'd MMM')}
                    </span>
                  </Link>
                </li>
              )}
            </ul>
          </Panel>
        </div>
      </div>
    </div>);

}