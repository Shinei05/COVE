import { addDays, format, startOfDay } from 'date-fns';
import { localISO } from './date';

const today = startOfDay(new Date());

/** Wall-clock timestamp N days from today at HH:mm — keeps seed data always current. */
export function at(dayOffset: number, hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number);
  const d = addDays(today, dayOffset);
  d.setHours(h, m, 0, 0);
  return localISO(d);
}

/** yyyy-MM-dd, N days from today. */
export function on(dayOffset: number): string {
  return format(addDays(today, dayOffset), 'yyyy-MM-dd');
}