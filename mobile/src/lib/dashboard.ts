import type { Board, CalendarEvent, CalendarSource, Card } from './api';
import { wallClockString } from './calendar';

export type AgendaItem = {
  id: string;
  kind: 'event' | 'card';
  title: string;
  when: Date;
  dayLabel: string;
  timeLabel: string;
  source: string;
  color: string;
  overdue: boolean;
  today: boolean;
  cardId?: string;
  eventId?: string;
  eventBaseStart?: string;
  eventOccurrenceStart?: string;
  displayZone?: string;
};

const dayMs = 86_400_000;
const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());
const addDays = (date: Date, days: number) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
const dayNumber = (date: Date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / dayMs;

export function calendarDaysBetween(date: Date, now: Date) {
  return dayNumber(date) - dayNumber(now);
}

function weekNumber(date: Date) {
  return dayNumber(addDays(date, -date.getDay())) / 7;
}

function zoneOffset(date: Date, timeZone: string) {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
    }).formatToParts(date);
    const values: Record<string, string> = {};
    for (const part of parts) if (part.type !== 'literal') values[part.type] = part.value;
    const utc = Date.UTC(+values.year, +values.month - 1, +values.day, +values.hour, +values.minute);
    return Math.round((utc - date.getTime()) / 60_000);
  } catch { return 0; }
}

function matchesRule(date: Date, base: Date, event: CalendarEvent) {
  const { recurrence } = event;
  const interval = Math.max(1, recurrence.interval || 1);
  const unit = recurrence.freq === 'custom' ? recurrence.unit ?? 'day' : recurrence.freq === 'weekly' ? 'week' : recurrence.freq === 'monthly' ? 'month' : 'day';
  if (unit === 'month') {
    const months = (date.getFullYear() - base.getFullYear()) * 12 + date.getMonth() - base.getMonth();
    return date.getDate() === base.getDate() && months % interval === 0;
  }
  if (unit === 'week') {
    const weekdays = recurrence.freq === 'weekly' && recurrence.weekdays?.length ? recurrence.weekdays : [base.getDay()];
    return weekdays.includes(date.getDay()) && (weekNumber(date) - weekNumber(base)) % interval === 0;
  }
  return calendarDaysBetween(date, base) % interval === 0;
}

function dayLabel(date: Date, now: Date) {
  const days = calendarDaysBetween(date, now);
  if (days < 0) return `${Math.abs(days)} day${days === -1 ? '' : 's'} ago`;
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  return new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }).format(date);
}

function timeLabel(date: Date) {
  return new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: date.getMinutes() === 0 ? undefined : '2-digit', hour12: true }).format(date).toLowerCase();
}

export function buildMobileAgenda({ events, calendars, cards, boards, timeZone, now = new Date() }: {
  events: CalendarEvent[]; calendars: CalendarSource[]; cards: Card[]; boards: Board[]; timeZone: string; now?: Date;
}): AgendaItem[] {
  const visible = new Set(calendars.filter((calendar) => calendar.visible).map((calendar) => calendar.id));
  const calendarById = new Map(calendars.map((calendar) => [calendar.id, calendar]));
  const boardById = new Map(boards.map((board) => [board.id, board]));
  const horizon = addDays(now, 7);
  const horizonEnd = new Date(horizon.getFullYear(), horizon.getMonth(), horizon.getDate(), 23, 59, 59, 999);
  const eventItems: AgendaItem[] = [];

  for (const event of events) {
    if (!visible.has(event.calendarId)) continue;
    const base = new Date(event.start);
    const baseEnd = new Date(event.end);
    if (Number.isNaN(base.getTime()) || Number.isNaN(baseEnd.getTime())) continue;
    const duration = Math.max(baseEnd.getTime() - base.getTime(), event.allDay ? 0 : 15 * 60_000);
    const shift = event.timeZone && event.timeZone !== timeZone ? zoneOffset(base, timeZone) - zoneOffset(base, event.timeZone) : 0;
    const until = event.recurrence.until ? new Date(`${event.recurrence.until}T23:59:59`) : null;
    const addOccurrence = (date: Date) => {
      const start = new Date(date.getTime() + shift * 60_000);
      const end = new Date(start.getTime() + duration);
      if (end < now || start > horizonEnd) return;
      eventItems.push({
        id: `${event.id}_${start.toISOString()}`, eventId: event.id, eventBaseStart: event.start, eventOccurrenceStart: wallClockString(date), displayZone: timeZone, kind: 'event', title: event.title, when: start,
        dayLabel: dayLabel(date, now), timeLabel: event.allDay ? 'All day' : `${timeLabel(date)}${event.timeZone !== timeZone ? ` (${event.timeZone.replace(/_/g, ' ')})` : ''}`,
        source: calendarById.get(event.calendarId)?.name ?? 'Calendar', color: event.color || '#2563c9',
        overdue: false, today: calendarDaysBetween(date, now) === 0,
      });
    };
    if (event.recurrence.freq === 'none') {
      addOccurrence(base);
      continue;
    }
    for (let cursor = addDays(startOfDay(now), -1); cursor <= addDays(horizon, 1); cursor = addDays(cursor, 1)) {
      if (calendarDaysBetween(cursor, base) < 0 || (until && cursor > until) || !matchesRule(cursor, base, event)) continue;
      const occurrence = new Date(cursor);
      occurrence.setHours(base.getHours(), base.getMinutes(), 0, 0);
      addOccurrence(occurrence);
    }
  }

  const cardItems: AgendaItem[] = cards.flatMap((card) => {
    if (card.completed || !card.dueDate) return [];
    const due = new Date(`${card.dueDate}T17:00`);
    if (Number.isNaN(due.getTime())) return [];
    const days = calendarDaysBetween(due, now);
    if (days > 7) return [];
    return [{
      id: card.id, kind: 'card' as const, title: card.title, when: due,
      dayLabel: dayLabel(due, now), timeLabel: 'due',
      source: boardById.get(card.boardId)?.name ?? 'Board', color: '#8b96a5',
      overdue: days < 0, today: days === 0, cardId: card.id,
    }];
  });
  return [...eventItems, ...cardItems].sort((a, b) => a.overdue === b.overdue ? a.when.getTime() - b.when.getTime() : a.overdue ? -1 : 1);
}
