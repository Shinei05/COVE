import type { CalendarEvent } from './api';

export function eventSchedule(event: CalendarEvent, occurrenceStart?: string) {
  const base = new Date(event.start), end = new Date(event.end);
  const selected = occurrenceStart ? new Date(occurrenceStart) : base;
  const start = Number.isFinite(selected.getTime()) ? selected : base;
  const finish = new Date(start.getTime() + Math.max(0, end.getTime() - base.getTime()));
  if (!Number.isFinite(start.getTime()) || !Number.isFinite(finish.getTime())) return { date: 'Date unavailable', time: '' };
  const date = (value: Date) => value.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const time = (value: Date) => value.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
  const sameDay = start.getFullYear() === finish.getFullYear() && start.getMonth() === finish.getMonth() && start.getDate() === finish.getDate();
  return { date: sameDay ? date(start) : `${date(start)} – ${date(finish)}`, time: event.allDay ? 'All day' : `${time(start)} – ${time(finish)}` };
}

export function repeatDescription(rule: CalendarEvent['recurrence']) {
  if (rule.freq === 'none') return 'Does not repeat';
  const unit = rule.freq === 'custom' ? rule.unit ?? 'day' : rule.freq === 'daily' ? 'day' : rule.freq === 'weekly' ? 'week' : 'month';
  const interval = Math.max(1, rule.interval);
  let result = interval === 1 ? `Every ${unit}` : `Every ${interval} ${unit}s`;
  if (rule.freq === 'weekly' && rule.weekdays?.length) result += ' on ' + [...rule.weekdays].sort((a, b) => a - b).map(day => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][day]).join(', ');
  if (rule.until) result += ` · Until ${new Date(rule.until + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`;
  return result;
}
