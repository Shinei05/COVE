import { addDays, differenceInCalendarDays, endOfDay, format, parseISO, startOfDay } from 'date-fns';
import type { CalendarEvent, CalendarSource } from '../types/calendar';
import type { Board, KanbanCard } from '../types/kanban';
import { expandOccurrences, formatTime } from './date';

export interface AgendaItem {
  id: string;
  kind: 'event' | 'card';
  title: string;
  when: Date;
  timeLabel: string;
  dayLabel: string;
  source: string;
  color: string;
  overdue: boolean;
  today: boolean;
  href: string;
}

function dayLabelFor(date: Date): string {
  const days = differenceInCalendarDays(date, new Date());
  if (days < 0) return `${Math.abs(days)} day${Math.abs(days) === 1 ? '' : 's'} ago`;
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  return format(date, 'EEE d MMM');
}

export interface AgendaInput {
  events: CalendarEvent[];
  calendars: CalendarSource[];
  cards: KanbanCard[];
  boards: Board[];
  timeZone: string;
  /** How many days forward to look. */
  horizon?: number;
}

export function buildAgenda({
  events,
  calendars,
  cards,
  boards,
  timeZone,
  horizon = 7
}: AgendaInput): AgendaItem[] {
  const now = new Date();
  const visible = new Set(calendars.filter((c) => c.visible).map((c) => c.id));

  const eventItems: AgendaItem[] = expandOccurrences(
    events.filter((event) => visible.has(event.calendarId)),
    startOfDay(now),
    endOfDay(addDays(now, horizon)),
    timeZone
  ).
  filter((occ) => occ.end >= now).
  map((occ) => ({
    id: occ.key,
    kind: 'event' as const,
    title: occ.event.title,
    when: occ.start,
    timeLabel: formatTime(occ.start),
    dayLabel: dayLabelFor(occ.start),
    source: calendars.find((c) => c.id === occ.event.calendarId)?.name ?? 'Calendar',
    color: calendars.find((c) => c.id === occ.event.calendarId)?.color ?? '#2563c9',
    overdue: false,
    today: differenceInCalendarDays(occ.start, now) === 0,
    href: '/calendar'
  }));

  const cardItems: AgendaItem[] = cards.
  filter((card) => !card.completed && card.dueDate).
  map((card) => {
    const due = parseISO(`${card.dueDate}T17:00`);
    const days = differenceInCalendarDays(due, now);
    return {
      id: card.id,
      kind: 'card' as const,
      title: card.title,
      when: due,
      timeLabel: 'Due',
      dayLabel: dayLabelFor(due),
      source: boards.find((b) => b.id === card.boardId)?.name ?? 'Board',
      color: '#8b96a5',
      overdue: days < 0,
      today: days === 0,
      href: `/boards/${card.boardId}`
    };
  }).
  filter((item) => item.overdue || differenceInCalendarDays(item.when, now) <= horizon);

  return [...eventItems, ...cardItems].sort((a, b) => {
    if (a.overdue !== b.overdue) return a.overdue ? -1 : 1;
    return a.when.getTime() - b.when.getTime();
  });
}