import type { CalendarEvent } from '../types/calendar';

export const DEFAULT_EVENT_COLOR = '#2563c9';

export const EVENT_COLOR_OPTIONS = [
  { name: 'Red', value: '#c0392f' },
  { name: 'Orange', value: '#a5661a' },
  { name: 'Green', value: '#1c7a52' },
  { name: 'Teal', value: '#0f8f9e' },
  { name: 'Blue', value: DEFAULT_EVENT_COLOR },
  { name: 'Purple', value: '#7a5cc4' },
] as const;

export function eventColor(event: CalendarEvent): string {
  return event.color || DEFAULT_EVENT_COLOR;
}
