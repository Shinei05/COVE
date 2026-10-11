import { useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { useSession } from '@/contexts/session';
import { useWorkspace } from '@/contexts/workspace';
import { expandOccurrences } from '@/lib/calendar';
import { activityDate, activityHeatmap, workspaceActivity } from '@/lib/activity';
import { colors } from '@/design/tokens';
import { CoveText, Notice, Section } from './cove-ui';
import { Choices } from './page-ui';

export function ActivityCalendar() {
  const { user } = useSession();
  const { events, cards, boards, notes, loaded, error } = useWorkspace();
  const [months, setMonths] = useState('12');
  const scroller = useRef<ScrollView>(null);
  const [selected, setSelected] = useState(() => activityDate(new Date()));
  const [category, setCategory] = useState('all');
  const now = new Date();
  const todayKey = activityDate(now);
  const from = useMemo(() => (() => { const date = new Date(todayKey + 'T12:00'); return new Date(date.getFullYear(), date.getMonth() - Number(months) + 1, 1); })(), [months, todayKey]);
  const grid = useMemo(() => activityHeatmap(from, new Date(todayKey + 'T12:00'), user?.weekStartsOn ?? 1), [from, todayKey, user?.weekStartsOn]);
  const entries = useMemo(() => {
    const cutoff = new Date(Math.min(Date.now(), new Date(todayKey + 'T23:59:59').getTime()));
    return workspaceActivity({ occurrences: expandOccurrences(events, from, cutoff, user?.timeZone ?? 'UTC'), cards, boards, notes, from, now: cutoff });
  }, [events, cards, boards, notes, from, todayKey, user?.timeZone]);
  const filtered = entries.filter(item => category === 'all' || item.category === category);
  const counts = new Map<string, number>();
  for (const item of filtered) counts.set(item.date, (counts.get(item.date) ?? 0) + 1);
  const inspectedDate = selected >= activityDate(from) ? selected : todayKey;
  const inspected = filtered.filter(item => item.date === inspectedDate);
  const labels = user?.weekStartsOn === 0 ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const palettes = { calendar: ['#bfdbfe', '#60a5fa', '#2563eb', '#1e3a8a'], kanban: ['#e9d5ff', '#c084fc', '#9333ea', '#581c87'], checklist: ['#a7f3d0', '#34d399', '#059669', '#064e3b'] };
  const dominant = new Map<string, keyof typeof palettes>();
  const totalsByDate = new Map<string, { calendar: number; kanban: number; checklist: number }>();
  for (const item of filtered) {
    const totals = totalsByDate.get(item.date) ?? { calendar: 0, kanban: 0, checklist: 0 };
    totals[item.category]++; totalsByDate.set(item.date, totals);
  }
  for (const [date, totals] of totalsByDate) dominant.set(date, totals.calendar >= totals.kanban && totals.calendar >= totals.checklist ? 'calendar' : totals.kanban >= totals.checklist ? 'kanban' : 'checklist');
  const cellColor = (date: string) => {
    const count = counts.get(date) ?? 0;
    if (!count) return colors.sunken;
    return palettes[dominant.get(date) ?? 'calendar'][count >= 7 ? 3 : count >= 5 ? 2 : count >= 3 ? 1 : 0];
  };
  return <Section>
    <CoveText kind="heading">Activity calendar</CoveText>
    <CoveText kind="small" color={colors.muted}>Events and completed tasks from your workspace.</CoveText>
    {!loaded ? <CoveText color={colors.muted}>{error ? 'Activity unavailable. Refresh when connected.' : 'Loading activityâ€¦'}</CoveText> : <>
      {error && <Notice danger message={error} />}
      <Choices label="Activity" value={category} onChange={setCategory} options={[{ id: 'all', name: 'All activity' }, { id: 'calendar', name: 'Calendar events' }, { id: 'kanban', name: 'Boards' }, { id: 'checklist', name: 'Checklists' }]} />
      <Choices label="Period" value={months} onChange={setMonths} options={[{ id: '3', name: 'Last 3 months' }, { id: '6', name: 'Last 6 months' }, { id: '12', name: 'Last 12 months' }]} />
      <View style={s.heatmap}>
        <View style={s.dayLabels}>{labels.map((label, row) => <View key={row} style={s.dayLabel}><CoveText kind="small" color={colors.muted}>{row % 2 === 1 ? label : ''}</CoveText></View>)}</View>
        <ScrollView ref={scroller} horizontal showsHorizontalScrollIndicator onContentSizeChange={() => scroller.current?.scrollToEnd({ animated: false })}>
          <View>
            <View style={s.months}>{grid.months.map(item => <CoveText key={`${item.label}-${item.week}`} kind="small" color={colors.muted} style={{ position: 'absolute', left: item.week * 26 }}>{item.label}</CoveText>)}</View>
            <View style={s.weeks}>{grid.weeks.map((week, index) => <View key={index} style={s.week}>{week.map(day => <Pressable key={day.date} accessibilityRole="button" accessibilityLabel={`${day.date}, ${counts.get(day.date) ?? 0} activities`} accessibilityState={{ selected: inspectedDate === day.date, disabled: !day.inRange }} disabled={!day.inRange} onPress={() => setSelected(day.date)} style={[s.cell, { backgroundColor: day.inRange ? cellColor(day.date) : 'transparent', borderColor: inspectedDate === day.date ? colors.ink : day.inRange ? colors.border : 'transparent', borderWidth: inspectedDate === day.date ? 2 : 1 }]} />)}</View>)}</View>
          </View>
        </ScrollView>
      </View>
      <View style={s.legend}><CoveText kind="small" color={colors.muted}>Less</CoveText>{[colors.sunken, ...palettes[category === 'kanban' ? 'kanban' : category === 'checklist' ? 'checklist' : 'calendar']].map(color => <View key={color} style={[s.swatch, { backgroundColor: color }]} />)}<CoveText kind="small" color={colors.muted}>More</CoveText></View>
      <CoveText kind="small" color={colors.muted}>{filtered.length} activities · {counts.size} active days over {months} months</CoveText>
      <View style={s.inspector}><CoveText kind="label">{new Date(inspectedDate + 'T12:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' })}</CoveText>{!inspected.length ? <CoveText kind="small" color={colors.muted}>No activity for this day.</CoveText> : inspected.map(item => <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={`Open ${item.title}`} style={s.entry} onPress={() => router.push({ pathname: item.category === 'calendar' ? '/(app)/event/[id]' : item.category === 'kanban' ? '/(app)/card/[id]' : '/(app)/note/[id]', params: { id: item.targetId } })}><View style={{ flex: 1 }}><CoveText kind="label">{item.title}</CoveText><CoveText kind="small" color={colors.muted}>{item.detail}</CoveText></View><ChevronRight size={18} color={colors.subtle} /></Pressable>)}</View>
      <CoveText kind="small" color={colors.subtle}>Based on current workspace data. Web-only activity logs are stored in your browser and are not synced.</CoveText>
    </>}
  </Section>;
}

const s = StyleSheet.create({
  heatmap: { flexDirection: 'row', gap: 6 },
  dayLabels: { paddingTop: 24 },
  dayLabel: { height: 26, justifyContent: 'center' },
  months: { height: 24 },
  weeks: { flexDirection: 'row', gap: 4, paddingBottom: 8 },
  week: { gap: 4 },
  cell: { width: 22, height: 22, borderRadius: 4 },
  legend: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 4 },
  swatch: { width: 12, height: 12, borderRadius: 2 },
  inspector: { borderTopWidth: 1, borderColor: colors.border, paddingTop: 14, gap: 8 },
  entry: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8 },
});
