import { useEffect, useRef } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { CoveText } from './cove-ui';
import { localDay } from './task-ui';
import { useSession } from '@/contexts/session';
import { colors } from '@/design/tokens';
import type { Occurrence } from '@/lib/calendar';

const hourHeight = 56;
function placeEvents(items: Occurrence[]) {
  const sorted = [...items].sort((a, b) => a.start.getTime() - b.start.getTime());
  const placed: { item: Occurrence; lane: number; lanes: number }[] = [];
  let cluster: Occurrence[] = [], clusterEnd = 0;
  const flush = () => {
    const ends: number[] = [];
    const assignments = cluster.map(item => {
      let lane = ends.findIndex(end => end <= item.start.getTime());
      if (lane < 0) lane = ends.length;
      ends[lane] = item.end.getTime();
      return { item, lane };
    });
    assignments.forEach(item => placed.push({ ...item, lanes: ends.length }));
    cluster = []; clusterEnd = 0;
  };
  for (const item of sorted) { if (cluster.length && item.start.getTime() >= clusterEnd) flush(); cluster.push(item); clusterEnd = Math.max(clusterEnd, item.end.getTime()); }
  flush();
  return placed;
}

export function CalendarTimeGrid({ days, occurrences }: { days: Date[]; occurrences: Occurrence[] }) {
  const { user } = useSession();
  const scroller = useRef<ScrollView>(null);
  useEffect(() => { scroller.current?.scrollTo({ y: 7 * hourHeight - 12, animated: false }); }, []);
  const width = days.length === 1 ? 240 : 110;
  const open = (item: Occurrence) => router.push({ pathname: '/(app)/event/[id]', params: { id: item.event.id, occurrenceStart: item.start.toISOString(), baseStart: item.event.start, displayZone: user?.timeZone ?? 'UTC' } });
  return <View style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 12, overflow: 'hidden', backgroundColor: colors.surface }}><ScrollView horizontal showsHorizontalScrollIndicator={days.length > 1}>
    <View style={{ width: 54 + days.length * width }}>
      <View style={{ flexDirection: 'row', paddingLeft: 54, backgroundColor: colors.surfaceAlt }}>{days.map(day => <View key={localDay(day)} style={{ width, minHeight: 64, borderLeftWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}><CoveText kind="small" color={colors.muted}>{day.toLocaleDateString('en-GB', { weekday: 'short' })}</CoveText><CoveText kind="heading" color={localDay(day) === localDay() ? colors.accent : colors.ink}>{day.getDate()}</CoveText></View>)}</View>
      <View style={{ flexDirection: 'row', paddingLeft: 54, borderTopWidth: 1, borderColor: colors.border }}>{days.map(day => <View key={localDay(day)} style={{ width, minHeight: 44, borderLeftWidth: 1, borderColor: colors.border, padding: 4 }}>{occurrences.filter(item => item.event.allDay && localDay(item.start) <= localDay(day) && localDay(item.end) >= localDay(day)).map(item => <Pressable key={item.key} accessibilityRole="button" onPress={() => open(item)} style={{ minHeight: 44, backgroundColor: colors.accentSoft, padding: 5, borderRadius: 5 }}><CoveText kind="small">{item.event.title}</CoveText></Pressable>)}</View>)}</View>
      <ScrollView ref={scroller} style={{ height: 420 }} nestedScrollEnabled contentContainerStyle={{ flexDirection: 'row' }}>
        <View style={{ width: 54 }}>{Array.from({ length: 24 }, (_, hour) => <View key={hour} style={{ height: hourHeight, paddingTop: 2, alignItems: 'center' }}><CoveText kind="small" color={colors.subtle} style={{ fontSize: 10 }}>{hour === 0 ? '' : `${hour % 12 || 12}${hour < 12 ? 'am' : 'pm'}`}</CoveText></View>)}</View>
        {days.map(day => {
          const start = day.getTime(), finish = start + 86400000;
          const placed = placeEvents(occurrences.filter(item => !item.event.allDay && item.end.getTime() > start && item.start.getTime() < finish));
          return <View key={localDay(day)} style={{ width, height: hourHeight * 24, borderLeftWidth: 1, borderColor: colors.border }}>{Array.from({ length: 24 }, (_, hour) => <Pressable key={hour} accessibilityRole="button" accessibilityLabel={`Add event ${day.toDateString()} at ${hour}:00`} onPress={() => router.push({ pathname: '/(app)/event/new', params: { date: localDay(day), hour: String(hour) } })} style={{ height: hourHeight, borderTopWidth: 1, borderColor: colors.border }} />)}{placed.map(({ item, lane, lanes }) => {
            const top = Math.max(0, (item.start.getTime() - start) / 3600000 * hourHeight);
            return <Pressable key={item.key} accessibilityRole="button" accessibilityLabel={item.event.title} onPress={() => open(item)} style={{ position: 'absolute', top, left: lane / lanes * width + 2, width: width / lanes - 4, minHeight: 44, height: Math.min(hourHeight * 24 - top, Math.max(44, (Math.min(finish, item.end.getTime()) - Math.max(start, item.start.getTime())) / 3600000 * hourHeight)), borderLeftWidth: 3, borderColor: item.event.color ?? colors.accent, borderRadius: 5, backgroundColor: colors.accentSoft, padding: 4, overflow: 'hidden' }}><CoveText kind="small" style={{ fontSize: 10, lineHeight: 14 }}>{item.event.title}</CoveText></Pressable>;
          })}</View>;
        })}
      </ScrollView>
    </View>
  </ScrollView></View>;
}
