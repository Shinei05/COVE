import type { Board, Card, DashboardNote } from './api';
import type { Occurrence } from './calendar';

export type ActivityEntry = { id: string; date: string; category: 'calendar' | 'kanban' | 'checklist'; title: string; detail: string; targetId: string };
export const activityDate = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

export function activityHeatmap(from: Date, to: Date, weekStartsOn: number) {
  const cursor = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  cursor.setDate(cursor.getDate() - (cursor.getDay() - weekStartsOn + 7) % 7);
  const weeks: { date: string; inRange: boolean }[][] = [];
  const months: { label: string; week: number }[] = [];
  const first = activityDate(from), last = activityDate(to);
  let previousMonth = '';
  while (activityDate(cursor) <= last) {
    const week: { date: string; inRange: boolean }[] = [];
    for (let row = 0; row < 7; row++) {
      const key = activityDate(cursor), month = `${cursor.getFullYear()}-${cursor.getMonth()}`;
      const inRange = key >= first && key <= last;
      if (inRange && month !== previousMonth) {
        months.push({ label: cursor.toLocaleDateString('en-GB', { month: 'short' }), week: weeks.length });
        previousMonth = month;
      }
      week.push({ date: key, inRange }); cursor.setDate(cursor.getDate() + 1);
    }
    weeks.push(week);
  }
  return { weeks, months };
}

// Match the web's workspace-derived activity dates; the API has no completion timestamps.
export function workspaceActivity({ occurrences, cards, boards, notes, from, now }: { occurrences: Occurrence[]; cards: Card[]; boards: Board[]; notes: DashboardNote[]; from: Date; now: Date }): ActivityEntry[] {
  const entries: ActivityEntry[] = [];
  for (const item of occurrences) {
    if (item.start > now) continue;
    entries.push({ id: item.key, date: activityDate(item.start), category: 'calendar', title: item.event.title, detail: item.event.allDay ? 'All-day event' : 'Calendar event', targetId: item.event.id });
  }
  for (const card of cards) {
    const board = boards.find(item => item.id === card.boardId);
    const column = board?.columns.find(item => item.id === card.columnId);
    const date = card.dueDate ?? card.createdAt?.slice(0, 10) ?? activityDate(now);
    if (card.completed || /done|closed|shipped|finish|completed/i.test(column?.title ?? '')) entries.push({ id: card.id, date, category: 'kanban', title: card.title, detail: board?.name ?? 'Board', targetId: card.id });
    for (const list of card.checklists ?? []) for (const item of list.items) if (item.done) entries.push({ id: `${card.id}_${item.id}`, date, category: 'kanban', title: item.text, detail: card.title, targetId: card.id });
  }
  for (const note of notes) {
    // Protected contents never participate in the activity preview.
    if (note.locked || note.kind !== 'checklist') continue;
    for (const item of note.items ?? []) if (item.done) entries.push({ id: `${note.id}_${item.id}`, date: (note.updatedAt || note.createdAt).slice(0, 10), category: 'checklist', title: item.text, detail: note.title, targetId: note.id });
  }
  const first = activityDate(from), last = activityDate(now);
  return entries.filter(item => item.date >= first && item.date <= last);
}
