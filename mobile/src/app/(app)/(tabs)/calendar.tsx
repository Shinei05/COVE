import { useMemo, useState } from 'react';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { ChevronLeft, ChevronRight, Pencil, Plus, SlidersHorizontal, Trash2 } from 'lucide-react-native';
import { CoveButton, CoveField, CoveText, Notice } from '@/components/cove-ui';
import { Choices, MultiChoices, WorkspacePage } from '@/components/page-ui';
import { MobileSheet } from '@/components/mobile-sheet';
import { CalendarTimeGrid } from '@/components/calendar-time-grid';
import { localDay } from '@/components/task-ui';
import { useWorkspace } from '@/contexts/workspace';
import { useSession } from '@/contexts/session';
import { colors } from '@/design/tokens';
import { addDays, calendarDays, expandOccurrences } from '@/lib/calendar';
import { confirmDelete } from '@/lib/confirm';
import { enableReminders } from '@/lib/reminders';
import { useAction } from '@/lib/use-action';

const calendarColors = [
  { id: colors.accent, name: 'Harbor blue', color: colors.accent },
  { id: '#1c7a52', name: 'Green', color: '#1c7a52' },
  { id: '#a5661a', name: 'Amber', color: '#a5661a' },
  { id: '#c0392f', name: 'Red', color: '#c0392f' },
  { id: '#8056b3', name: 'Purple', color: '#8056b3' },
  { id: '#157b8a', name: 'Teal', color: '#157b8a' },
];

export default function CalendarScreen() {
  const { events, calendars, mutate, refresh, reminderError } = useWorkspace();
  const { user } = useSession();
  const [view, setView] = useState('month');
  const [anchor, setAnchor] = useState(new Date());
  const [selected, setSelected] = useState(localDay());
  const [manageOpen, setManageOpen] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [color, setColor] = useState<string>(colors.accent);
  const [reminderMessage, setReminderMessage] = useState('');
  const task = useAction();
  const days = useMemo(() => calendarDays(anchor, view, user?.weekStartsOn ?? 1), [anchor, view, user?.weekStartsOn]);
  const occurrences = useMemo(() => expandOccurrences(
    events.filter(event => calendars.some(calendar => calendar.id === event.calendarId && calendar.visible)),
    days[0], new Date(addDays(days[days.length - 1], 1).getTime() - 1), user?.timeZone ?? 'UTC',
  ), [events, calendars, days, user?.timeZone]);
  const entriesByDay = useMemo(() => new Map(days.map(day => {
    const key = localDay(day);
    return [key, occurrences.filter(item => localDay(item.start) <= key && localDay(item.end) >= key)];
  })), [days, occurrences]);
  const shown = view === 'month' ? entriesByDay.get(selected) ?? [] : occurrences;
  const today = localDay();
  const periodTitle = anchor.toLocaleDateString('en-GB', { month: 'long', year: 'numeric', ...(view === 'day' ? { day: 'numeric' } : {}) });

  function step(direction: number) {
    const next = view === 'month' ? new Date(anchor.getFullYear(), anchor.getMonth() + direction, 1) : addDays(anchor, direction * (view === 'week' ? 7 : 1));
    setAnchor(next);
    setSelected(localDay(next));
  }
  function changeView(next: string) {
    setAnchor(new Date(`${selected}T12:00`));
    setView(next);
  }
  function newEvent() { router.push({ pathname: '/(app)/event/new', params: { date: selected } }); }
  function closeManagement() {
    if (task.busy) return;
    setManageOpen(false);
    setEditing(null);
    task.setError('');
  }
  function saveCalendar() {
    if (!editing) return;
    const calendarId = editing;
    void task.run(async () => {
      if (!name.trim() || !/^#[\da-f]{6}$/i.test(color)) throw new Error('Enter a name and a six-digit hex color.');
      await mutate(calendarId === 'new' ? '/calendars' : `/calendars/${encodeURIComponent(calendarId)}`, calendarId === 'new' ? 'POST' : 'PATCH', { name: name.trim(), color });
      setEditing(null);
    });
  }
  const header = <View style={s.header}>
    <View style={s.title}><CoveText kind="title" style={{ fontSize: 22, lineHeight: 30 }}>Calendar</CoveText></View>
    <Pressable accessibilityRole="button" accessibilityLabel="New event" onPress={newEvent} style={({ pressed }) => [s.create, pressed && { opacity: 0.8 }]}>
      <Plus size={18} color={colors.surface} /><CoveText kind="label" color={colors.surface}>Event</CoveText>
    </Pressable>
  </View>;

  return <WorkspacePage title="Calendar" header={header} contentStyle={{ paddingHorizontal: 12, gap: 12 }}>
    <View style={{ gap: 4 }}>
      <View style={s.viewRow}>
        <View style={{ flex: 1 }}><Choices label="View" value={view} onChange={changeView} options={['day', 'week', 'month'].map(option => ({ id: option, name: option[0].toUpperCase() + option.slice(1) }))} /></View>
        <Pressable accessibilityRole="button" accessibilityLabel={`Manage calendars, ${calendars.filter(item => item.visible).length} visible`} onPress={() => setManageOpen(true)} style={s.filter}>
          <SlidersHorizontal size={18} color={colors.accent} /><CoveText kind="small" color={colors.accent}>Calendars</CoveText>
        </Pressable>
      </View>
      <View style={s.periodRow}>
        <Pressable accessibilityRole="button" accessibilityLabel="Previous period" onPress={() => step(-1)} style={s.iconButton}><ChevronLeft size={21} color={colors.muted} /></Pressable>
        <CoveText kind="heading" style={{ flex: 1, textAlign: 'center', fontSize: 15 }}>{periodTitle}</CoveText>
        <Pressable accessibilityRole="button" accessibilityLabel="Next period" onPress={() => step(1)} style={s.iconButton}><ChevronRight size={21} color={colors.muted} /></Pressable>
        <Pressable accessibilityRole="button" onPress={() => { setAnchor(new Date()); setSelected(localDay()); }} style={s.today}><CoveText kind="label" color={colors.accent}>Today</CoveText></Pressable>
      </View>
    </View>

    {view === 'month' ? <View style={s.month}>
      <View style={s.weekdays}>{Array.from({ length: 7 }, (_, index) => <View key={index} style={s.weekday}><CoveText kind="small" color={colors.muted}>{['S', 'M', 'T', 'W', 'T', 'F', 'S'][(index + (user?.weekStartsOn ?? 1)) % 7]}</CoveText></View>)}</View>
      <View style={s.dates}>{days.map(day => {
        const key = localDay(day);
        const entries = entriesByDay.get(key) ?? [];
        const active = selected === key;
        return <Pressable key={key} accessibilityRole="button" accessibilityLabel={`${day.toDateString()}, ${entries.length} events${key === today ? ', today' : ''}`} accessibilityState={{ selected: active }} onPress={() => setSelected(key)} style={s.date}>
          <View style={[s.dateNumber, active && { backgroundColor: colors.accent }, key === today && !active && { borderWidth: 1, borderColor: colors.accent }]}>
            <CoveText kind="label" color={active ? colors.surface : day.getMonth() === anchor.getMonth() ? colors.ink : colors.subtle}>{day.getDate()}</CoveText>
          </View>
          <View style={s.dots}>{entries.slice(0, 3).map(item => <View key={item.key} style={[s.dot, { backgroundColor: item.event.color ?? calendars.find(calendar => calendar.id === item.event.calendarId)?.color ?? colors.accent }]} />)}{entries.length > 3 && <CoveText kind="small" style={{ fontSize: 10, lineHeight: 12 }}>+</CoveText>}</View>
        </Pressable>;
      })}</View>
    </View> : <CalendarTimeGrid days={days} occurrences={occurrences} />}

    <View style={s.agenda}>
      <View style={{ gap: 3 }}>
        <CoveText kind="heading">{view === 'month' ? new Date(`${selected}T12:00`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' }) : 'Events'}</CoveText>
        <CoveText kind="small" color={colors.muted}>{shown.length} {shown.length === 1 ? 'event' : 'events'} · {user?.timeZone ?? 'UTC'}</CoveText>
      </View>
      {shown.map(item => <Pressable key={item.key} accessibilityRole="button" accessibilityLabel={`View ${item.event.title}`} onPress={() => router.push({ pathname: '/(app)/event/[id]', params: { id: item.event.id, occurrenceStart: item.start.toISOString(), baseStart: item.event.start, displayZone: user?.timeZone ?? 'UTC' } })} style={s.event}>
        <View style={[s.eventBar, { backgroundColor: item.event.color ?? calendars.find(calendar => calendar.id === item.event.calendarId)?.color ?? colors.accent }]} />
        <View style={{ flex: 1, gap: 3 }}>
          <CoveText kind="label">{item.event.title}</CoveText>
          <CoveText kind="small" color={colors.muted}>{item.event.allDay ? 'All day' : `${item.start.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} – ${item.end.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`} · {calendars.find(calendar => calendar.id === item.event.calendarId)?.name}</CoveText>
          {view !== 'month' && <CoveText kind="small" color={colors.muted}>{item.start.toLocaleDateString()}</CoveText>}
        </View>
        <ChevronRight size={18} color={colors.subtle} />
      </Pressable>)}
      {!shown.length && <View style={s.empty}><CoveText color={colors.muted}>{view === 'month' ? 'No events for this day.' : 'No events in this period.'}</CoveText><Pressable accessibilityRole="button" accessibilityLabel="Add event" onPress={newEvent} style={s.emptyAction}><Plus size={18} color={colors.accent} /><CoveText kind="label" color={colors.accent}>Add event</CoveText></Pressable></View>}
    </View>

    <MobileSheet visible={manageOpen} title={editing ? editing === 'new' ? 'New calendar' : 'Edit calendar' : 'Calendars'} onClose={closeManagement}>
      {editing ? <>
        <CoveField label="Calendar name" value={name} onChangeText={setName} maxLength={60} autoFocus />
        <Choices label="Color" value={color} onChange={setColor} options={calendarColors.some(option => option.id === color) ? calendarColors : [...calendarColors, { id: color, name: 'Custom', color: /^#[\da-f]{6}$/i.test(color) ? color : colors.muted }]} />
        <CoveField label="Custom color (#RRGGBB)" value={color} onChangeText={setColor} maxLength={7} autoCapitalize="none" />
        <CoveButton title="Save calendar" disabled={!name.trim()} loading={task.busy} onPress={saveCalendar} />
        <CoveButton secondary title="Cancel" disabled={task.busy} onPress={() => { setEditing(null); task.setError(''); }} />
      </> : <>
        <CoveText kind="small" color={colors.muted}>Choose which calendars appear.</CoveText>
        <MultiChoices label="Visible calendars" values={calendars.filter(calendar => calendar.visible).map(calendar => calendar.id)} options={calendars} disabled={task.busy} onChange={ids => {
          const changed = calendars.find(calendar => calendar.visible !== ids.includes(calendar.id));
          if (changed) void task.run(async () => { await mutate(`/calendars/${encodeURIComponent(changed.id)}`, 'PATCH', { visible: ids.includes(changed.id) }); });
        }} />
        {!calendars.length && <CoveText color={colors.muted}>Create a calendar to organize your events.</CoveText>}
        {calendars.map(calendar => <View key={calendar.id} style={s.calendarRow}>
          <View style={{ width: 6, height: 24, borderRadius: 3, backgroundColor: calendar.color }} />
          <CoveText kind="label" style={{ flex: 1 }}>{calendar.name}</CoveText>
          <Pressable disabled={task.busy} accessibilityRole="button" accessibilityLabel={`Edit ${calendar.name}`} onPress={() => { setEditing(calendar.id); setName(calendar.name); setColor(calendar.color); task.setError(''); }} style={s.iconButton}><Pencil size={18} color={colors.muted} /></Pressable>
          <Pressable disabled={task.busy} accessibilityRole="button" accessibilityLabel={`Delete ${calendar.name}`} onPress={() => confirmDelete('Delete calendar?', 'All its events will be removed. Linked cards will be kept.', () => { void task.run(async () => { await mutate(`/calendars/${encodeURIComponent(calendar.id)}`, 'DELETE'); }); })} style={s.iconButton}><Trash2 size={18} color={colors.danger} /></Pressable>
        </View>)}
        <CoveButton secondary title="Add calendar" disabled={task.busy} onPress={() => { setEditing('new'); setName(''); setColor(colors.accent); task.setError(''); }} />
        <View style={s.reminders}><CoveText kind="heading">Phone reminders</CoveText><CoveText kind="small" color={colors.muted}>Get event alerts on this phone. Open Cove to keep them up to date.</CoveText><CoveButton secondary title="Enable reminders" loading={task.busy} onPress={() => { void task.run(async () => { await enableReminders(); await refresh(); setReminderMessage('Reminders enabled on this phone.'); }); }} /></View>
        {reminderMessage ? <Notice message={reminderMessage} /> : null}
        {reminderError ? <Notice danger message={reminderError} /> : null}
      </>}
      {task.error ? <Notice danger message={task.error} /> : null}
    </MobileSheet>
  </WorkspacePage>;
}

const s = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 48 },
  title: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  create: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 48, paddingHorizontal: 14, borderRadius: 10, backgroundColor: colors.accent },
  viewRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  filter: { minHeight: 48, marginTop: 26, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 6 },
  iconButton: { width: 48, height: 48, justifyContent: 'center', alignItems: 'center' },
  periodRow: { flexDirection: 'row', alignItems: 'center' },
  today: { minHeight: 48, minWidth: 48, paddingHorizontal: 8, justifyContent: 'center' },
  month: { marginHorizontal: -12, paddingVertical: 6, backgroundColor: colors.surface, borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.border },
  weekdays: { flexDirection: 'row' },
  weekday: { width: '14.2857%', alignItems: 'center', paddingVertical: 5 },
  dates: { flexDirection: 'row', flexWrap: 'wrap' },
  date: { width: '14.2857%', minHeight: 52, alignItems: 'center', justifyContent: 'center', gap: 3 },
  dateNumber: { minWidth: 32, minHeight: 32, paddingHorizontal: 5, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  dots: { height: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3 },
  dot: { width: 5, height: 5, borderRadius: 3 },
  agenda: { paddingHorizontal: 4, gap: 10 },
  event: { minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderColor: colors.border },
  eventBar: { width: 4, height: 36, borderRadius: 2 },
  empty: { gap: 4, paddingVertical: 8 },
  emptyAction: { minHeight: 48, flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 6, paddingRight: 12 },
  calendarRow: { flexDirection: 'row', alignItems: 'center', gap: 8, borderBottomWidth: 1, borderColor: colors.border },
  reminders: { borderTopWidth: 1, borderColor: colors.border, paddingTop: 16, gap: 10 },
});
