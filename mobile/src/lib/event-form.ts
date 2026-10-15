// Wall-clock arithmetic: event strings belong to the selected time zone,
// so phone time-zone/DST offsets must not alter the entered duration.
export function wallMinutes(value: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!match) return NaN;
  const [, year, month, day, hour, minute] = match.map(Number);
  const date = new Date(Date.UTC(year, month - 1, day, hour, minute));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day || hour > 23 || minute > 59) return NaN;
  return date.getTime() / 60000;
}

export function moveEventStart(start: string, end: string, next: string) {
  const duration = wallMinutes(end) - wallMinutes(start);
  const nextMinutes = wallMinutes(next);
  return { start: next, end: Number.isFinite(nextMinutes) ? new Date((nextMinutes + (duration > 0 ? duration : 60)) * 60000).toISOString().slice(0, 16) : end };
}

export function initialEventSchedule(day: string, hour: number) {
  const start = `${day}T${String(hour).padStart(2, '0')}:00`;
  return moveEventStart(start, start, start);
}

// Keep the same palette as the web calendar; labels make color selection
// usable without having to distinguish the preview dots.
export const eventColors = [
  { id: '#c0392f', name: 'Red', color: '#c0392f' },
  { id: '#a5661a', name: 'Orange', color: '#a5661a' },
  { id: '#1c7a52', name: 'Green', color: '#1c7a52' },
  { id: '#0f8f9e', name: 'Teal', color: '#0f8f9e' },
  { id: '#2563c9', name: 'Blue', color: '#2563c9' },
  { id: '#7a5cc4', name: 'Purple', color: '#7a5cc4' },
];
