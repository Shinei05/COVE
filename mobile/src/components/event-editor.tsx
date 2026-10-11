import { useAction } from '@/lib/use-action';
import { confirmDelete } from '@/lib/confirm';
import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { DateTimeField } from './date-time-field';
import { CoveButton, CoveField, Notice, Section } from './cove-ui';
import { Choices, FormScreen, MultiChoices, Toggle } from './page-ui';
import { PageTop, localDay } from './task-ui';
import { useWorkspace } from '@/contexts/workspace';
import { useSession } from '@/contexts/session';
import type { CalendarEvent } from '@/lib/api';
import { timeZones } from '@/lib/calendar';

export function EventEditor() {
  const { id, date, hour } = useLocalSearchParams<{ id?: string; date?: string; hour?: string }>();
  const { events, calendars, cards, mutate } = useWorkspace();
  const { user } = useSession();
  const event = events.find(item => item.id === id);
  const [title, setTitle] = useState(event?.title ?? '');
  const [calendarId, setCalendarId] = useState(event?.calendarId ?? calendars[0]?.id ?? '');
  const initialHour = Math.max(0, Math.min(23, Number(hour ?? 9) || 0));
  const [start, setStart] = useState(event?.start ?? `${date ?? localDay()}T${String(initialHour).padStart(2, '0')}:00`);
  const [end, setEnd] = useState(event?.end ?? `${date ?? localDay()}T${String(Math.min(23, initialHour + 1)).padStart(2, '0')}:${initialHour === 23 ? '59' : '00'}`);
  const [allDay, setAllDay] = useState(event?.allDay ?? false);
  const [timeZone, setTimeZone] = useState(event?.timeZone ?? user?.timeZone ?? 'UTC');
  const [recurrence, setRecurrence] = useState<CalendarEvent['recurrence']>(event?.recurrence ?? { freq: 'none', interval: 1 });
  const [interval, setInterval] = useState(String(recurrence.interval));
  const [reminder, setReminder] = useState(String(event?.reminderMinutes ?? 'none'));
  const [location, setLocation] = useState(event?.location ?? '');
  const [notes, setNotes] = useState(event?.notes ?? '');
  const [color, setColor] = useState(event?.color ?? '#2563c9');
  const [linkedCardId, setLinkedCardId] = useState(event?.linkedCardId ?? '');
  const task = useAction();
  return <FormScreen><PageTop back title={id ? 'Edit event' : 'New event'} subtitle={event?.recurrence.freq !== 'none' && event ? 'Changes apply to the entire recurring series.' : undefined} />
    {id && !event ? <Notice danger message="This event could not be found. Go back and refresh." /> : <><Section>
      <CoveField label="Title" value={title} onChangeText={setTitle} maxLength={200} /><Choices label="Calendar" value={calendarId} options={calendars} onChange={setCalendarId} /><Toggle label="All day" value={allDay} onChange={setAllDay} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        <View style={{ flex: 2, minWidth: 150 }}><DateTimeField label="Start date" mode="date" value={start.slice(0, 10)} disabled={task.busy} onChange={day => setStart(`${day}T${start.slice(11, 16)}`)} /></View>
        {!allDay && <View style={{ flex: 1, minWidth: 96 }}><DateTimeField label="Start time" mode="time" value={start.slice(11, 16)} disabled={task.busy} onChange={time => setStart(`${start.slice(0, 10)}T${time}`)} /></View>}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        <View style={{ flex: 2, minWidth: 150 }}><DateTimeField label="End date" mode="date" value={end.slice(0, 10)} disabled={task.busy} onChange={day => setEnd(`${day}T${end.slice(11, 16)}`)} /></View>
        {!allDay && <View style={{ flex: 1, minWidth: 96 }}><DateTimeField label="End time" mode="time" value={end.slice(11, 16)} disabled={task.busy} onChange={time => setEnd(`${end.slice(0, 10)}T${time}`)} /></View>}
      </View>
      <Choices label="Time zone" value={timeZone} options={[...new Set([...timeZones, timeZone])].map(zone => ({ id: zone, name: zone.replace(/_/g, ' ') }))} onChange={setTimeZone} />
      <Choices label="Repeat" value={recurrence.freq} options={['none', 'daily', 'weekly', 'monthly', 'custom'].map(freq => ({ id: freq, name: freq === 'none' ? 'Does not repeat' : freq[0].toUpperCase() + freq.slice(1) }))} onChange={freq => setRecurrence({ ...recurrence, freq: freq as CalendarEvent['recurrence']['freq'] })} />
      {recurrence.freq !== 'none' && <><CoveField label="Repeat every" value={interval} onChangeText={setInterval} keyboardType="number-pad" maxLength={3} />{recurrence.freq === 'custom' && <Choices label="Unit" value={recurrence.unit ?? 'day'} options={['day', 'week', 'month'].map(unit => ({ id: unit, name: unit }))} onChange={unit => setRecurrence({ ...recurrence, unit: unit as 'day' | 'week' | 'month' })} />}{recurrence.freq === 'weekly' && <MultiChoices label="Repeat days" values={(recurrence.weekdays ?? [new Date(start).getDay()]).map(String)} options={['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map((day, index) => ({ id: String(index), name: day }))} onChange={days => setRecurrence({ ...recurrence, weekdays: days.map(Number) })} />}<DateTimeField label="Repeat until" mode="date" value={recurrence.until ?? ''} initialValue={start.slice(0, 10)} placeholder="No end date" disabled={task.busy} onChange={until => setRecurrence({ ...recurrence, until: until || null })} />{recurrence.until && <CoveButton secondary title="Repeat indefinitely" onPress={() => setRecurrence({ ...recurrence, until: null })} />}</>}
      <Choices label="Reminder" value={reminder} options={[{ id: 'none', name: 'None' }, ...[0, 5, 10, 15, 30, 60, 1440].map(value => ({ id: String(value), name: value === 0 ? 'At start' : value === 1440 ? '1 day before' : `${value} min before` }))]} onChange={setReminder} />
      <CoveField label="Color (#RRGGBB)" value={color} onChangeText={setColor} maxLength={7} /><CoveField label="Location" value={location} onChangeText={setLocation} maxLength={200} /><CoveField label="Notes" value={notes} onChangeText={setNotes} multiline maxLength={2000} />
      <Choices label="Linked card" value={linkedCardId} options={[{ id: '', name: 'None' }, ...cards.filter(card => !card.linkedEventId || card.linkedEventId === event?.id).map(card => ({ id: card.id, name: card.title }))]} onChange={setLinkedCardId} />
    </Section>
    <CoveButton title={event ? 'Save event' : 'Create event'} loading={task.busy} onPress={() => { void task.run(async () => {
      if (!title.trim() || !calendarId) throw new Error('Enter a title and choose a calendar.');
      const actualStart = allDay ? `${start.slice(0, 10)}T00:00` : start, actualEnd = allDay ? `${end.slice(0, 10)}T23:59` : end;
      if (actualEnd <= actualStart) throw new Error('End must be after the start.');
      if (!/^#[\da-f]{6}$/i.test(color)) throw new Error('Use a six-digit hex color.');
      if (recurrence.freq !== 'none' && (!Number.isInteger(Number(interval)) || Number(interval) < 1)) throw new Error('Repeat interval must be at least one.');
      if (recurrence.freq === 'weekly' && recurrence.weekdays?.length === 0) throw new Error('Choose at least one repeat day.');
      if (recurrence.until && recurrence.until < start.slice(0, 10)) throw new Error('Repeat end must be on or after the start date.');
      await mutate(event ? `/events/${encodeURIComponent(event.id)}` : '/events', event ? 'PATCH' : 'POST', { title: title.trim(), calendarId, start: actualStart, end: actualEnd, allDay, timeZone, recurrence: { ...recurrence, interval: recurrence.freq === 'none' ? 1 : Number(interval) }, reminderMinutes: reminder === 'none' ? null : Number(reminder), location, notes, color, linkedCardId: linkedCardId || null }); router.back();
    }); }} />
    {event && <CoveButton secondary title="Delete event" disabled={task.busy} onPress={() => confirmDelete('Delete event?', 'Recurring events are deleted as an entire series. Linked cards are kept.', () => { void task.run(async () => { await mutate(`/events/${encodeURIComponent(event.id)}`, 'DELETE'); router.back(); }); })} />}
    </>}{task.error && <Notice danger message={task.error} />}
  </FormScreen>;
}
