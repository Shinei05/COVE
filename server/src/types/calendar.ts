// Shared types used in route handlers — mirrors src/types/calendar.ts on the frontend.

export type RecurrenceFreq = 'none' | 'daily' | 'weekly' | 'monthly' | 'custom';
export type RecurrenceUnit = 'day' | 'week' | 'month';

export interface Recurrence {
  freq: RecurrenceFreq;
  interval: number;
  unit?: RecurrenceUnit;
  weekdays?: number[];
  until?: string | null;
}
