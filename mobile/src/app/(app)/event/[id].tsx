import { router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft, Bell, CalendarDays, Clock3, FileText, KanbanSquare, MapPin, Pencil, Repeat2 } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { CoveButton, CoveText, Notice } from '@/components/cove-ui';
import { useWorkspace } from '@/contexts/workspace';
import { useWorkspaceFocus } from '@/lib/use-workspace-focus';
import { colors } from '@/design/tokens';
import { eventSchedule, repeatDescription } from '@/lib/event-details';

export default function EventDetailsScreen() {
  const { id, occurrenceStart, displayZone, baseStart } = useLocalSearchParams<{ id: string; occurrenceStart?: string; displayZone?: string; baseStart?: string }>();
  const { events, calendars, cards, loaded, loading, error, refresh } = useWorkspace();
  useWorkspaceFocus();
  const event = events.find(item => item.id === id);
  const calendar = calendars.find(item => item.id === event?.calendarId);
  const card = cards.find(item => item.id === event?.linkedCardId);
  // Use the display-wall-clock occurrence from Calendar/Up next. Discard it if the series start changes.
  const selectedStart = event && baseStart === event.start ? occurrenceStart : undefined;
  const schedule = event ? eventSchedule(event, selectedStart) : null;
  const zone = selectedStart ? displayZone ?? event?.timeZone : event?.timeZone;
  const reminder = event?.reminderMinutes;
  return <SafeAreaView style={s.screen}>
    <View style={s.header}>
      <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => router.back()} style={s.icon}><ArrowLeft size={23} color={colors.ink} /></Pressable>
      <CoveText kind="label" color={colors.muted} style={{ flex: 1 }}>Event details</CoveText>
      {event && <Pressable accessibilityRole="button" accessibilityLabel="Edit event" onPress={() => router.push({ pathname: '/(app)/event/edit/[id]', params: { id } })} style={s.edit}><Pencil size={18} color={colors.accent} /><CoveText kind="label" color={colors.accent}>Edit</CoveText></Pressable>}
    </View>
    <ScrollView contentContainerStyle={s.content} refreshControl={<RefreshControl refreshing={loading} onRefresh={() => { void refresh(); }} tintColor={colors.accent} />}>
      {error && <Notice danger message={error} />}
      {!event ? <View style={s.empty}>{!loaded && !error && <ActivityIndicator color={colors.accent} />}<CoveText color={colors.muted}>{!loaded ? 'Loading event…' : 'This event is no longer available.'}</CoveText><CoveButton secondary title="Refresh" onPress={() => { void refresh(); }} /></View> : <>
        <View style={s.hero}>
          <View style={s.calendar}><View style={[s.dot, { backgroundColor: event.color ?? calendar?.color ?? colors.accent }]} /><CoveText kind="small" color={colors.muted}>{calendar?.name ?? 'Calendar'}</CoveText></View>
          <CoveText kind="title" style={{ fontSize: 26, lineHeight: 35 }}>{event.title}</CoveText>
          {event.recurrence.freq !== 'none' && <CoveText kind="small" color={colors.muted}>Recurring event · Editing updates the entire series</CoveText>}
        </View>
        <View style={s.details}>
          <Detail icon={Clock3} label="When" value={schedule?.date ?? 'Date unavailable'} secondary={schedule?.time} />
          <Detail icon={CalendarDays} label="Time zone" value={(zone ?? 'UTC').replace(/_/g, ' ')} />
          {event.location?.trim() && <Detail icon={MapPin} label="Location" value={event.location} />}
          {event.recurrence.freq !== 'none' && <Detail icon={Repeat2} label="Repeats" value={repeatDescription(event.recurrence)} />}
          <Detail icon={Bell} label="Reminder" value={reminder == null ? 'No reminder' : reminder === 0 ? 'At event start' : reminder === 1440 ? '1 day before' : `${reminder} minutes before`} />
          {event.notes?.trim() && <Detail icon={FileText} label="Notes" value={event.notes} />}
          {card && <Pressable accessibilityRole="button" accessibilityLabel={`Open linked card ${card.title}`} onPress={() => router.push({ pathname: '/(app)/card/[id]', params: { id: card.id } })}><Detail icon={KanbanSquare} label="Linked card" value={card.title} secondary="Open card" /></Pressable>}
        </View>
      </>}
    </ScrollView>
  </SafeAreaView>;
}

function Detail({ icon: Icon, label, value, secondary }: { icon: LucideIcon; label: string; value: string; secondary?: string }) {
  return <View style={s.row}><Icon size={21} color={colors.muted} /><View style={s.body}><CoveText kind="small" color={colors.muted}>{label}</CoveText><CoveText>{value}</CoveText>{secondary && <CoveText kind="small" color={colors.muted}>{secondary}</CoveText>}</View></View>;
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  header: { minHeight: 56, paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderColor: colors.border },
  icon: { width: 48, height: 48, justifyContent: 'center', alignItems: 'center' },
  edit: { minHeight: 48, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 8 },
  content: { padding: 20, paddingBottom: 32, gap: 16 },
  hero: { gap: 10, paddingTop: 8, paddingBottom: 12 },
  calendar: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 9, height: 9, borderRadius: 5 },
  details: { borderTopWidth: 1, borderColor: colors.border },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 16, paddingVertical: 16, borderBottomWidth: 1, borderColor: colors.border },
  body: { flex: 1, gap: 4 },
  empty: { alignItems: 'center', paddingVertical: 40, gap: 16 },
});
