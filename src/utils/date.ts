import {
  addDays,
  addMinutes,
  differenceInCalendarDays,
  differenceInCalendarMonths,
  differenceInCalendarWeeks,
  differenceInMinutes,
  endOfDay,
  endOfMonth,
  endOfWeek,
  format,
  getDay,
  isAfter,
  isBefore,
  parseISO,
  startOfDay,
  startOfMonth,
  startOfWeek } from
'date-fns';
import type { CalendarEvent, EventOccurrence } from '../types/calendar';

export const HOUR_HEIGHT = 56;
export const DAY_START_HOUR = 0;

/** Serialise a Date as a zone-less wall-clock string: yyyy-MM-dd'T'HH:mm */
export function localISO(date: Date): string {
  return format(date, "yyyy-MM-dd'T'HH:mm");
}

export function dateKey(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

/** Parse a zone-less wall-clock string into a Date in the runtime's local zone. */
export function parseLocal(value: string): Date {
  return parseISO(value);
}

export function combineDateTime(dateStr: string, timeStr: string): string {
  return `${dateStr}T${timeStr}`;
}

export function splitDateTime(value: string): {date: string;time: string;} {
  const [date, time = '09:00'] = value.split('T');
  return { date, time: time.slice(0, 5) };
}

export function minutesIntoDay(date: Date): number {
  return date.getHours() * 60 + date.getMinutes();
}

export function formatTime(date: Date): string {
  return format(date, date.getMinutes() === 0 ? 'h a' : 'h:mm a').toLowerCase();
}

export function formatTimeRange(start: Date, end: Date): string {
  return `${formatTime(start)} – ${formatTime(end)}`;
}

export function formatDayLabel(date: Date): string {
  return format(date, 'EEE d');
}

/** Minutes a zone is offset from UTC at a given instant. */
export function tzOffsetMinutes(date: Date, timeZone: string): number {
  try {
    const dtf = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
    const parts: Record<string, string> = {};
    for (const part of dtf.formatToParts(date)) {
      if (part.type !== 'literal') parts[part.type] = part.value;
    }
    const asUTC = Date.UTC(
      Number(parts.year),
      Number(parts.month) - 1,
      Number(parts.day),
      Number(parts.hour),
      Number(parts.minute)
    );
    return Math.round((asUTC - date.getTime()) / 60000);
  } catch {
    return 0;
  }
}

/** How far wall-clock time shifts when moving an instant between two zones. */
export function zoneShiftMinutes(date: Date, fromZone: string, toZone: string): number {
  if (!fromZone || !toZone || fromZone === toZone) return 0;
  return tzOffsetMinutes(date, toZone) - tzOffsetMinutes(date, fromZone);
}

export function zoneAbbreviation(timeZone: string): string {
  try {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'short' }).formatToParts(
      new Date()
    );
    return parts.find((p) => p.type === 'timeZoneName')?.value ?? timeZone;
  } catch {
    return timeZone;
  }
}

export function zoneCity(timeZone: string): string {
  const tail = timeZone.split('/').pop() ?? timeZone;
  return tail.replace(/_/g, ' ');
}

export const TIME_ZONES = [
'America/Los_Angeles',
'America/Denver',
'America/Chicago',
'America/New_York',
'Europe/London',
'Europe/Berlin',
'Europe/Lisbon',
'Asia/Dubai',
'Asia/Kolkata',
'Asia/Singapore',
'Asia/Shanghai',
'Asia/Tokyo',
'Australia/Sydney',
'UTC'];


/* ------------------------------------------------------------------ */
/* Grids                                                               */
/* ------------------------------------------------------------------ */

export function weekDays(anchor: Date, weekStartsOn: 0 | 1): Date[] {
  const start = startOfWeek(anchor, { weekStartsOn });
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export function monthGrid(anchor: Date, weekStartsOn: 0 | 1): Date[] {
  const start = startOfWeek(startOfMonth(anchor), { weekStartsOn });
  const end = endOfWeek(endOfMonth(anchor), { weekStartsOn });
  const total = differenceInCalendarDays(end, start) + 1;
  return Array.from({ length: total }, (_, i) => addDays(start, i));
}

/* ------------------------------------------------------------------ */
/* Recurrence                                                          */
/* ------------------------------------------------------------------ */

function ruleMatches(candidate: Date, base: Date, event: CalendarEvent): boolean {
  const { recurrence } = event;
  const interval = Math.max(1, recurrence.interval || 1);
  const unit =
  recurrence.freq === 'custom' ? recurrence.unit ?? 'day' : recurrence.freq === 'weekly' ? 'week' : recurrence.freq === 'monthly' ? 'month' : 'day';

  if (unit === 'month') {
    return (
      candidate.getDate() === base.getDate() &&
      differenceInCalendarMonths(candidate, base) % interval === 0);

  }

  if (unit === 'week') {
    const weekdays =
    recurrence.freq === 'weekly' && recurrence.weekdays && recurrence.weekdays.length > 0 ?
    recurrence.weekdays :
    [getDay(base)];
    if (!weekdays.includes(getDay(candidate))) return false;
    return differenceInCalendarWeeks(candidate, base, { weekStartsOn: 0 }) % interval === 0;
  }

  return differenceInCalendarDays(candidate, base) % interval === 0;
}

/**
 * Materialise every instance of `events` that overlaps [rangeStart, rangeEnd],
 * already shifted from each event's own zone into `displayZone`.
 */
export function expandOccurrences(
events: CalendarEvent[],
rangeStart: Date,
rangeEnd: Date,
displayZone: string)
: EventOccurrence[] {
  const out: EventOccurrence[] = [];

  for (const event of events) {
    const base = parseLocal(event.start);
    const baseEnd = parseLocal(event.end);
    const duration = Math.max(differenceInMinutes(baseEnd, base), event.allDay ? 0 : 15);
    const shift = zoneShiftMinutes(base, event.timeZone, displayZone);
    const until = event.recurrence.until ? endOfDay(parseLocal(`${event.recurrence.until}T00:00`)) : null;

    const push = (start: Date, repeated: boolean) => {
      const shifted = addMinutes(start, shift);
      const end = addMinutes(shifted, duration);
      if (isBefore(end, rangeStart) || isAfter(shifted, rangeEnd)) return;
      out.push({
        key: `${event.id}_${localISO(shifted)}`,
        event,
        start: shifted,
        end,
        repeated
      });
    };

    if (event.recurrence.freq === 'none') {
      push(base, false);
      continue;
    }

    let cursor = startOfDay(rangeStart);
    if (isBefore(cursor, startOfDay(base))) cursor = startOfDay(base);
    cursor = addDays(cursor, -1);
    const stop = addDays(endOfDay(rangeEnd), 1);
    let guard = 0;

    while (!isAfter(cursor, stop) && guard < 500) {
      guard += 1;
      if (!isBefore(cursor, startOfDay(base)) && (!until || !isAfter(cursor, until))) {
        if (ruleMatches(cursor, base, event)) {
          const start = new Date(cursor);
          start.setHours(base.getHours(), base.getMinutes(), 0, 0);
          push(start, !(differenceInCalendarDays(cursor, base) === 0));
        }
      }
      cursor = addDays(cursor, 1);
    }
  }

  return out.sort((a, b) => a.start.getTime() - b.start.getTime());
}

export function describeRecurrence(event: CalendarEvent): string {
  const { recurrence } = event;
  const n = Math.max(1, recurrence.interval || 1);
  const every = n === 1 ? '' : ` ${n}`;
  switch (recurrence.freq) {
    case 'none':
      return 'Does not repeat';
    case 'daily':
      return n === 1 ? 'Every day' : `Every${every} days`;
    case 'weekly':{
        const days = (recurrence.weekdays ?? [getDay(parseLocal(event.start))]).
        slice().
        sort().
        map((d) => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d]).
        join(', ');
        return n === 1 ? `Weekly on ${days}` : `Every${every} weeks on ${days}`;
      }
    case 'monthly':
      return n === 1 ?
      `Monthly on day ${parseLocal(event.start).getDate()}` :
      `Every${every} months on day ${parseLocal(event.start).getDate()}`;
    case 'custom':
      return `Every${every} ${recurrence.unit ?? 'day'}${n === 1 ? '' : 's'}`;
    default:
      return 'Custom';
  }
}

export function describeReminder(minutes: number | null): string {
  if (minutes === null) return 'No reminder';
  if (minutes === 0) return 'At start of event';
  if (minutes < 60) return `${minutes} min before`;
  if (minutes < 1440) return `${minutes / 60} hr before`;
  return `${minutes / 1440} day${minutes / 1440 === 1 ? '' : 's'} before`;
}

export const REMINDER_CHOICES: {value: number | null;label: string;}[] = [
{ value: null, label: 'No reminder' },
{ value: 0, label: 'At start of event' },
{ value: 5, label: '5 minutes before' },
{ value: 10, label: '10 minutes before' },
{ value: 30, label: '30 minutes before' },
{ value: 60, label: '1 hour before' },
{ value: 1440, label: '1 day before' }];
