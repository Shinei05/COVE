export type ReminderEvent = {
  id: string; title: string; start: string; end: string; timeZone: string; allDay: boolean; reminderMinutes: number | null;
  recurrence: { freq: string; interval: number; unit?: string; weekdays?: number[]; until?: string | null };
};
export type ReminderPreferences = { starts: boolean; ends: boolean };
export type PlannedReminder = { eventId: string; title: string; body: string; phase: 'reminder' | 'start' | 'end'; at: Date; occurrenceStart: string; baseStart: string };

function offset(date: Date, zone: string) {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(date);
  const values = Object.fromEntries(parts.filter(part => part.type !== 'literal').map(part => [part.type, Number(part.value)]));
  return Date.UTC(values.year, values.month - 1, values.day, values.hour, values.minute) - date.getTime();
}
// A UTC Date is used only as a container for wall-clock fields here.
function instant(wall: Date, zone: string) {
  let result = new Date(wall);
  for (let i = 0; i < 4; i++) result = new Date(wall.getTime() - offset(result, zone));
  return result;
}
function wall(value: string) { return new Date(value.slice(0, 16) + ':00Z'); }
const dayMs = 86400000;
const dayNumber = (date: Date) => Math.floor(date.getTime() / dayMs);

export function planReminders(events: ReminderEvent[], from: Date, to: Date, preferences: ReminderPreferences): PlannedReminder[] {
  const result: PlannedReminder[] = [];
  for (const event of events) {
    if (event.reminderMinutes == null || !Number.isInteger(event.reminderMinutes) || event.reminderMinutes < 0 || event.reminderMinutes > 525600) continue;
    const minutes = event.reminderMinutes;
    try {
      const base = wall(event.start), end = wall(event.end);
      if (!Number.isFinite(base.getTime()) || !Number.isFinite(end.getTime()) || end <= base) continue;
      const duration = end.getTime() - base.getTime();
      const rule = event.recurrence;
      if (!rule || !['none', 'daily', 'weekly', 'monthly', 'custom'].includes(rule.freq)) continue;
      const interval = Math.max(1, rule.interval || 1);
      const unit = rule.freq === 'custom' ? rule.unit ?? 'day' : rule.freq === 'weekly' ? 'week' : rule.freq === 'monthly' ? 'month' : 'day';
      const add = (startWall: Date) => {
        const start = instant(startWall, event.timeZone || 'UTC');
        const finish = instant(new Date(startWall.getTime() + duration), event.timeZone || 'UTC');
        const occurrenceStart = startWall.toISOString().slice(0, 16);
        const push = (phase: PlannedReminder['phase'], at: Date, title: string) => {
          if (at >= from && at <= to) result.push({ eventId: event.id, title, body: event.title, phase, at, occurrenceStart, baseStart: event.start });
        };
        push('reminder', new Date(start.getTime() - minutes * 60000), minutes === 0 ? 'Event starting now' : minutes === 1440 ? 'Event tomorrow' : `Event in ${minutes >= 60 && minutes % 60 === 0 ? `${minutes / 60} hour${minutes === 60 ? '' : 's'}` : `${minutes} minutes`}`);
        if (preferences.starts && event.reminderMinutes !== 0) push('start', start, 'Event starting now');
        if (preferences.ends) push('end', finish, 'Event ended');
      };
      if (rule.freq === 'none') { add(base); continue; }
      // Include long events ending now and future starts with advance reminders.
      const firstDay = dayNumber(new Date(from.getTime() - duration - 2 * dayMs));
      const lastDay = dayNumber(new Date(to.getTime() + event.reminderMinutes * 60000 + 2 * dayMs));
      for (let day = Math.max(dayNumber(base), firstDay), count = 0; day <= lastDay && count < 1100; day++, count++) {
        const candidate = new Date(day * dayMs);
        if (rule.until && candidate.toISOString().slice(0, 10) > rule.until.slice(0, 10)) break;
        const months = (candidate.getUTCFullYear() - base.getUTCFullYear()) * 12 + candidate.getUTCMonth() - base.getUTCMonth();
        const weeks = Math.floor((day - candidate.getUTCDay() - (dayNumber(base) - base.getUTCDay())) / 7);
        const matches = unit === 'month' ? candidate.getUTCDate() === base.getUTCDate() && months % interval === 0 : unit === 'week' ? (rule.freq === 'weekly' && rule.weekdays?.length ? rule.weekdays : [base.getUTCDay()]).includes(candidate.getUTCDay()) && weeks % interval === 0 : (day - dayNumber(base)) % interval === 0;
        if (matches) { candidate.setUTCHours(base.getUTCHours(), base.getUTCMinutes()); add(candidate); }
      }
    } catch { /* Invalid legacy time zones or rules must not block other events. */ }
  }
  return result.sort((a, b) => a.at.getTime() - b.at.getTime());
}
