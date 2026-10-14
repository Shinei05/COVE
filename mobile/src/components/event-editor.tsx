import { useAction } from '@/lib/use-action';
import { confirmDelete } from '@/lib/confirm';
import { useRef, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft, Trash2 } from 'lucide-react-native';
import { DateTimeField } from './date-time-field';
import { CoveButton, CoveField, CoveText, Notice, Section } from './cove-ui';
import { Choices, FormScreen, MultiChoices } from './page-ui';
import { PageTop, localDay } from './task-ui';
import { useWorkspace } from '@/contexts/workspace';
import { useSession } from '@/contexts/session';
import type { CalendarEvent } from '@/lib/api';
import { timeZones } from '@/lib/calendar';
import { colors } from '@/design/tokens';
import { eventColors, initialEventSchedule, moveEventStart, wallMinutes } from '@/lib/event-form';

export function EventEditor() {
  const { id, date, hour } = useLocalSearchParams<{ id?: string; date?: string; hour?: string }>();
  const { events, loaded, error, refresh, loading } = useWorkspace();
  const event = events.find(item => item.id === id);
  if (!loaded || (id && !event)) return <FormScreen>
    <PageTop back title={id ? 'Edit event' : 'New event'} showBrand={false} />
    {!loaded && !error ? <ActivityIndicator color={colors.accent} /> : <>
      <Notice danger message={error || 'This event could not be found. Refresh your workspace and try again.'} />
      <CoveButton title="Refresh" loading={loading} onPress={() => { void refresh(); }} />
    </>}
  </FormScreen>;
  // Initialize only after workspace data is restored; refreshes must not
  // overwrite a draft while someone is typing.
  return <EventForm key={id ?? 'new'} event={event} date={date} hour={hour} />;
}

function EventForm({ event, date, hour }: { event?: CalendarEvent; date?: string; hour?: string }) {
  const { calendars, cards, mutate, notificationSettings, configureNotifications, reminderError } = useWorkspace();
  const { user } = useSession();
  const initialDay = date && Number.isFinite(wallMinutes(`${date}T00:00`)) ? date : localDay();
  const initialHour = Math.max(0, Math.min(23, Math.floor(Number(hour ?? 9) || 0)));
  const initialSchedule = initialEventSchedule(initialDay, initialHour);
  const [title, setTitle] = useState(event?.title ?? '');
  const [calendarId, setCalendarId] = useState(event?.calendarId ?? calendars[0]?.id ?? '');
  const [schedule, setSchedule] = useState({ start: event?.start.slice(0, 16) ?? initialSchedule.start, end: event?.end.slice(0, 16) ?? initialSchedule.end });
  const { start, end } = schedule;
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
  const scroll = useRef<ScrollView>(null);
  const calendar = calendars.find(item => item.id === calendarId);
  const colorOptions = [
    ...eventColors,
    ...(event?.color && !eventColors.some(item => item.id === event.color) && /^#[\da-f]{6}$/i.test(event.color) ? [{ id: event.color, name: 'Saved event color', color: event.color }] : []),
  ];
  const changeStart = (next: string) => {
    if (allDay) {
      // Move the inclusive date range by the same number of days.
      const delta = wallMinutes(`${next.slice(0, 10)}T00:00`) - wallMinutes(`${start.slice(0, 10)}T00:00`);
      setSchedule({ start: next, end: new Date((wallMinutes(end) + delta) * 60000).toISOString().slice(0, 16) });
    } else setSchedule(moveEventStart(start, end, next));
  };
  function save() {
    Keyboard.dismiss();
    void task.run(async () => {
      try {
        if (!title.trim()) throw new Error('Enter an event title.');
        if (!calendar) throw new Error('Choose a calendar. Create one on the Calendar page if needed.');
        const actualStart = allDay ? `${start.slice(0, 10)}T00:00` : start;
        const actualEnd = allDay ? `${end.slice(0, 10)}T23:59` : end;
        if (!Number.isFinite(wallMinutes(actualStart)) || !Number.isFinite(wallMinutes(actualEnd))) throw new Error('Choose valid start and end dates.');
        if (actualEnd <= actualStart) throw new Error('End must be after the start.');
        if (!/^#[\da-f]{6}$/i.test(color)) throw new Error('Choose an event color.');
        if (recurrence.freq !== 'none' && (!Number.isInteger(Number(interval)) || Number(interval) < 1 || Number(interval) > 999)) throw new Error('Repeat interval must be between 1 and 999.');
        if (recurrence.freq === 'weekly' && recurrence.weekdays?.length === 0) throw new Error('Choose at least one repeat day.');
        if (recurrence.freq !== 'none' && recurrence.until && recurrence.until < start.slice(0, 10)) throw new Error('Repeat end must be on or after the start date.');
        if (linkedCardId && !cards.some(card => card.id === linkedCardId && (!card.linkedEventId || card.linkedEventId === event?.id))) throw new Error('That card is already linked or no longer available. Choose another card.');
        await mutate(event ? `/events/${encodeURIComponent(event.id)}` : '/events', event ? 'PATCH' : 'POST', {
          title: title.trim(), calendarId, start: actualStart, end: actualEnd, allDay, timeZone,
          recurrence: recurrence.freq === 'none' ? { freq: 'none', interval: 1 } : { ...recurrence, interval: Number(interval), ...(recurrence.freq === 'weekly' ? { weekdays: recurrence.weekdays ?? [new Date(`${start.slice(0, 10)}T12:00`).getDay()] } : {}) },
          reminderMinutes: reminder === 'none' ? null : Number(reminder), location: location.trim(), notes: notes.trim(), color, linkedCardId: linkedCardId || null,
        });
        router.back();
      } catch (reason) {
        scroll.current?.scrollTo({ y: 0, animated: false });
        throw reason;
      }
    });
  }
  return <SafeAreaView style={s.screen}>
    <View style={s.header}>
      <Pressable accessibilityRole="button" accessibilityLabel="Go back" disabled={task.busy} onPress={() => router.back()} style={s.icon}><ArrowLeft size={23} color={colors.ink} /></Pressable>
      <CoveText kind="heading" style={{ flex: 1 }}>{event ? 'Edit event' : 'New event'}</CoveText>
      <CoveButton title="Save" loading={task.busy} disabled={!calendars.length} onPress={save} style={s.save} />
    </View>
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={s.content}>
        {task.error && <Notice danger message={task.error} />}
        {event && event.recurrence.freq !== 'none' && <Notice message="Changes apply to the entire recurring series." />}
        {!calendars.length && <Notice danger message="Create a calendar on the Calendar page before adding an event." />}
        <Section style={s.section}>
          <CoveField label="Event title" placeholder="Add a title" value={title} onChangeText={setTitle} maxLength={200} autoCapitalize="sentences" returnKeyType="done" editable={!task.busy} />
          <Choices label="Calendar" value={calendarId} options={calendars} onChange={setCalendarId} disabled={task.busy} />
          <Choices label="Event color" value={color} options={colorOptions} onChange={setColor} disabled={task.busy} />
        </Section>
        <Section style={s.section}>
          <CoveText kind="heading">Date and time</CoveText>
          <View style={s.switchRow}><CoveText kind="label" style={{ flex: 1 }}>All day</CoveText><Switch accessibilityLabel="All day" value={allDay} onValueChange={setAllDay} disabled={task.busy} trackColor={{ false: colors.borderStrong, true: colors.accent }} /></View>
          <View style={s.dateRow}>
            <View style={s.date}><DateTimeField label="Starts" mode="date" value={start.slice(0, 10)} disabled={task.busy} onChange={day => changeStart(`${day}T${start.slice(11, 16)}`)} /></View>
            {!allDay && <View style={s.time}><DateTimeField label="Start time" mode="time" value={start.slice(11, 16)} disabled={task.busy} onChange={time => changeStart(`${start.slice(0, 10)}T${time}`)} /></View>}
          </View>
          <View style={s.dateRow}>
            <View style={s.date}><DateTimeField label="Ends" mode="date" value={end.slice(0, 10)} disabled={task.busy} onChange={day => setSchedule({ start, end: `${day}T${end.slice(11, 16)}` })} /></View>
            {!allDay && <View style={s.time}><DateTimeField label="End time" mode="time" value={end.slice(11, 16)} disabled={task.busy} onChange={time => setSchedule({ start, end: `${end.slice(0, 10)}T${time}` })} /></View>}
          </View>
          <Choices label="Time zone" value={timeZone} options={[...new Set([...timeZones, timeZone])].map(zone => ({ id: zone, name: zone.replace(/_/g, ' ') }))} onChange={setTimeZone} disabled={task.busy} />
        </Section>
        <Section style={s.section}>
          <CoveText kind="heading">Repeat and reminder</CoveText>
          <Choices label="Repeat" value={recurrence.freq} options={['none', 'daily', 'weekly', 'monthly', 'custom'].map(freq => ({ id: freq, name: freq === 'none' ? 'Does not repeat' : freq[0].toUpperCase() + freq.slice(1) }))} onChange={freq => setRecurrence({ ...recurrence, freq: freq as CalendarEvent['recurrence']['freq'] })} disabled={task.busy} />
          {recurrence.freq !== 'none' && <>
            <CoveField label={`Repeat every (${recurrence.freq === 'custom' ? (recurrence.unit ?? 'day') + 's' : recurrence.freq === 'weekly' ? 'weeks' : recurrence.freq === 'monthly' ? 'months' : 'days'})`} value={interval} onChangeText={setInterval} keyboardType="number-pad" maxLength={3} editable={!task.busy} />
            {recurrence.freq === 'custom' && <Choices label="Repeat unit" value={recurrence.unit ?? 'day'} options={['day', 'week', 'month'].map(unit => ({ id: unit, name: unit[0].toUpperCase() + unit.slice(1) }))} onChange={unit => setRecurrence({ ...recurrence, unit: unit as 'day' | 'week' | 'month' })} disabled={task.busy} />}
            {recurrence.freq === 'weekly' && <MultiChoices label="Repeat on" values={(recurrence.weekdays ?? [new Date(`${start.slice(0, 10)}T12:00`).getDay()]).map(String)} options={['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map((day, index) => ({ id: String(index), name: day }))} onChange={days => setRecurrence({ ...recurrence, weekdays: days.map(Number) })} disabled={task.busy} />}
            <DateTimeField label="Repeat until" mode="date" value={recurrence.until ?? ''} initialValue={start.slice(0, 10)} placeholder="No end date" disabled={task.busy} onChange={until => setRecurrence({ ...recurrence, until: until || null })} />
            {recurrence.until && <CoveButton secondary title="Remove repeat end date" disabled={task.busy} onPress={() => setRecurrence({ ...recurrence, until: null })} />}
          </>}
          <Choices label="Reminder" value={reminder} options={[{ id: 'none', name: 'No reminder' }, ...[0, 5, 10, 15, 30, 60, 1440].map(value => ({ id: String(value), name: value === 0 ? 'At start' : value === 1440 ? '1 day before' : value === 60 ? '1 hour before' : `${value} minutes before` })), ...(!['none', '0', '5', '10', '15', '30', '60', '1440'].includes(reminder) ? [{ id: reminder, name: `${reminder} minutes before` }] : [])]} onChange={setReminder} disabled={task.busy} />
          {reminder !== 'none' && !notificationSettings.enabled && <><Notice message="Enable phone notifications to receive this reminder while Cove is closed." /><CoveButton secondary title="Enable notifications" loading={task.busy} onPress={() => { void task.run(async () => { await configureNotifications({ ...notificationSettings, enabled: true }); }); }} /></>}
          {reminder !== 'none' && reminderError && <Notice danger message={reminderError} />}
        </Section>
        <Section style={s.section}>
          <CoveText kind="heading">More details</CoveText>
          <CoveField label="Location (optional)" placeholder="Add a place or meeting link" value={location} onChangeText={setLocation} maxLength={200} editable={!task.busy} />
          <CoveField label="Notes (optional)" placeholder="Add details about this event" value={notes} onChangeText={setNotes} multiline maxLength={2000} editable={!task.busy} />
          <Choices label="Linked card (optional)" value={linkedCardId} options={[{ id: '', name: 'No linked card' }, ...cards.filter(card => !card.linkedEventId || card.linkedEventId === event?.id).map(card => ({ id: card.id, name: card.title }))]} onChange={setLinkedCardId} disabled={task.busy} />
          {linkedCardId && <CoveText kind="small" color={colors.muted}>Saving also updates the linked card’s title and due date.</CoveText>}
        </Section>
        {event && <Pressable accessibilityRole="button" disabled={task.busy} onPress={() => confirmDelete('Delete event?', 'Recurring events are deleted as an entire series. Linked cards are kept.', () => { void task.run(async () => { await mutate(`/events/${encodeURIComponent(event.id)}`, 'DELETE'); router.back(); }); })} style={s.delete}>
          <Trash2 size={19} color={colors.danger} /><CoveText kind="label" color={colors.danger}>Delete event</CoveText>
        </Pressable>}
      </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  header: { minHeight: 64, paddingHorizontal: 8, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.surface, borderBottomWidth: 1, borderColor: colors.border },
  icon: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  save: { minWidth: 72, marginRight: 8 },
  content: { width: '100%', maxWidth: 620, alignSelf: 'center', padding: 16, paddingBottom: 28, gap: 16 },
  section: { gap: 16 },
  switchRow: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12 },
  dateRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  date: { flex: 2, minWidth: 145 },
  time: { flex: 1, minWidth: 100 },
  delete: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
});
