import type { CalendarEvent } from './api';

export const timeZones = ['Asia/Manila', 'America/Los_Angeles', 'America/Denver', 'America/Chicago', 'America/New_York', 'Europe/London', 'Europe/Berlin', 'Europe/Lisbon', 'Asia/Dubai', 'Asia/Kolkata', 'Asia/Singapore', 'Asia/Shanghai', 'Asia/Tokyo', 'Australia/Sydney', 'UTC'];
export const addDays = (date: Date, days: number) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
const dayNumber = (date: Date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;
export function zoneOffset(date: Date, zone: string) {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(date);
  const values = Object.fromEntries(parts.filter(part => part.type !== 'literal').map(part => [part.type, Number(part.value)]));
  return (Date.UTC(values.year, values.month - 1, values.day, values.hour, values.minute) - date.getTime()) / 60000;
}
export function wallClockToInstant(wall: Date, zone: string) {
  const utc = Date.UTC(wall.getFullYear(), wall.getMonth(), wall.getDate(), wall.getHours(), wall.getMinutes());
  let instant = new Date(utc);
  for (let attempt = 0; attempt < 3; attempt++) instant = new Date(utc - zoneOffset(instant, zone) * 60000);
  return instant;
}
export function calendarDays(anchor: Date, view: string, weekStartsOn: number) {
  if (view === 'day') return [addDays(anchor, 0)];
  const first = view === 'month' ? new Date(anchor.getFullYear(), anchor.getMonth(), 1) : addDays(anchor, 0);
  const start = addDays(first, -(first.getDay() - weekStartsOn + 7) % 7);
  const last = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0);
  const count = view === 'week' ? 7 : Math.ceil((dayNumber(last) - dayNumber(start) + 1) / 7) * 7;
  return Array.from({ length: count }, (_, index) => addDays(start, index));
}
export function wallClockString(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}T${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}
export type Occurrence = { key: string; event: CalendarEvent; start: Date; end: Date; eventStart: string };
export function expandOccurrences(events: CalendarEvent[], from: Date, to: Date, displayZone: string): Occurrence[] {
  const result: Occurrence[] = [];
  for (const event of events) {
    const base = new Date(event.start), end = new Date(event.end);
    if (!Number.isFinite(base.getTime()) || !Number.isFinite(end.getTime())) continue;
    const duration = Math.max(end.getTime() - base.getTime(), event.allDay ? 0 : 900000);
    const rule = event.recurrence;
    const interval = Math.max(1, rule.interval || 1);
    const until = rule.until ? new Date(`${rule.until}T23:59:59`) : null;
    const push = (wall: Date) => {
      // Same wall-clock display model as the web calendar. Reminders use actual instants.
      const shift = zoneOffset(base, displayZone) - zoneOffset(base, event.timeZone || 'UTC');
      const start = new Date(wall.getTime() + shift * 60000), finish = new Date(start.getTime() + duration);
      if (finish >= from && start <= to) result.push({ key: `${event.id}_${start.toISOString()}`, event, start, end: finish, eventStart: wallClockString(wall) });
    };
    if (rule.freq === 'none') { push(base); continue; }
    const unit = rule.freq === 'custom' ? rule.unit ?? 'day' : rule.freq === 'weekly' ? 'week' : rule.freq === 'monthly' ? 'month' : 'day';
    const lookback = Math.ceil(duration / 86400000) + 1;
    for (let day = addDays(from, -lookback), count = 0; day <= addDays(to, 1) && count < 500; day = addDays(day, 1), count++) {
      if (dayNumber(day) < dayNumber(base) || (until && day > until)) continue;
      const matches = unit === 'month' ? day.getDate() === base.getDate() && ((day.getFullYear() - base.getFullYear()) * 12 + day.getMonth() - base.getMonth()) % interval === 0 : unit === 'week' ? (rule.freq === 'weekly' && rule.weekdays?.length ? rule.weekdays : [base.getDay()]).includes(day.getDay()) && ((dayNumber(addDays(day, -day.getDay())) - dayNumber(addDays(base, -base.getDay()))) / 7) % interval === 0 : (dayNumber(day) - dayNumber(base)) % interval === 0;
      if (matches) { const wall = new Date(day); wall.setHours(base.getHours(), base.getMinutes(), 0, 0); push(wall); }
    }
  }
  return result.sort((a, b) => a.start.getTime() - b.start.getTime());
}
