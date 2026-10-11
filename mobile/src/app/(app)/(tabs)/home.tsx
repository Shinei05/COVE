import { useCallback, useEffect, useMemo, useState } from 'react';
import { useFocusEffect, router } from 'expo-router';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AlertTriangle, CalendarDays, CheckSquare2, NotebookPen } from 'lucide-react-native';
import { CoveButton, CoveText, Notice } from '@/components/cove-ui';
import { AttentionPanel, DashboardStat, RecentNotesPanel, UpNextPanel } from '@/components/dashboard-ui';
import { useSession } from '@/contexts/session';
import { useWorkspace } from '@/contexts/workspace';
import { colors, fonts } from '@/design/tokens';
import { buildMobileAgenda, calendarDaysBetween } from '@/lib/dashboard';
import { useWorkspaceFocus } from '@/lib/use-workspace-focus';

export default function HomeScreen() {
  const { user } = useSession();
  const { cards, boards, calendars, events, notes, loading, loaded, error, refresh } = useWorkspace();
  const [clock, setClock] = useState(() => new Date());
  useWorkspaceFocus();
  useFocusEffect(useCallback(() => { setClock(new Date()); }, []));
  useEffect(() => {
    const timer = setInterval(() => setClock(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);

  const dashboard = useMemo(() => {
    const now = clock;
    const openCards = cards.filter((card) => !card.completed && card.dueDate);
    const dueToday = openCards.filter((card) => calendarDaysBetween(new Date(`${card.dueDate}T12:00`), now) === 0);
    const overdue = openCards.filter((card) => calendarDaysBetween(new Date(`${card.dueDate}T12:00`), now) < 0).sort((a, b) => (a.dueDate ?? '').localeCompare(b.dueDate ?? ''));
    const agenda = buildMobileAgenda({ events, calendars, cards, boards, timeZone: user?.timeZone ?? 'UTC', now });
    const notesThisMonth = notes.filter((note) => {
      const created = new Date(note.createdAt);
      return created.getFullYear() === now.getFullYear() && created.getMonth() === now.getMonth();
    });
    const recentNotes = [...notes].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 4);
    return { now, dueToday, overdue, agenda, notesThisMonth, recentNotes };
  }, [cards, boards, calendars, events, notes, user?.timeZone, clock]);

  const hour = clock.getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const firstName = user?.name.split(' ')[0];
  const date = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(clock);

  return <SafeAreaView style={s.safe} edges={['left', 'right']}>
    <ScrollView contentContainerStyle={s.content} refreshControl={<RefreshControl refreshing={loading} onRefresh={() => { void refresh(); }} tintColor={colors.accent} />}>
      <View style={s.pageHeader}>
        <Text style={s.greeting}>{greeting}{firstName ? `, ${firstName}` : ''}</Text>
        <Text style={s.date}>{date}</Text>
      </View>
      {error ? <Notice message={error} danger /> : null}
      {!loaded && loading ? <CoveText kind="small" color={colors.muted}>Loading dashboard…</CoveText> : null}
      {!loaded && error ? <CoveButton title="Try again" secondary onPress={() => { void refresh(); }} /> : null}
      {loaded ? <>
        <View style={s.stats}>
          <View style={s.statRow}>
          <DashboardStat label="Due today" value={dashboard.dueToday.length} detail={dashboard.dueToday.length === 0 ? 'Nothing due today' : 'Across your boards'} icon={CheckSquare2} tone="blue" onPress={() => router.push('/(app)/(tabs)/boards')} />
          <DashboardStat label="Overdue" value={dashboard.overdue.length} detail={dashboard.overdue.length === 0 ? 'All caught up' : 'Needs attention first'} icon={AlertTriangle} tone="orange" alert={dashboard.overdue.length > 0} onPress={() => router.push('/(app)/(tabs)/boards')} />
          </View><View style={s.statRow}>
          <DashboardStat label="Events this week" value={dashboard.agenda.filter((item) => item.kind === 'event').length} detail="Next seven days" icon={CalendarDays} tone="teal" onPress={() => router.push('/(app)/(tabs)/calendar')} />
          <DashboardStat label="Notes this month" value={dashboard.notesThisMonth.length} detail={`${notes.length} total notes`} icon={NotebookPen} tone="violet" onPress={() => router.push('/(app)/(tabs)/notes')} />
          </View>
        </View>
        <UpNextPanel items={dashboard.agenda.slice(0, 9)} />
        <AttentionPanel overdue={dashboard.overdue} boards={boards} now={dashboard.now} />
        <RecentNotesPanel notes={dashboard.recentNotes} />
      </> : null}
    </ScrollView>
  </SafeAreaView>;
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.canvas },
  content: { paddingHorizontal: 16, paddingTop: 24, paddingBottom: 32, gap: 16 },
  pageHeader: { marginBottom: 8, gap: 4 },
  greeting: { fontFamily: fonts.semibold, fontSize: 22, lineHeight: 29, color: colors.ink, letterSpacing: -0.4 },
  date: { fontFamily: fonts.regular, fontSize: 13.5, lineHeight: 21, color: colors.muted },
  stats: { gap: 12 },
  statRow: { flexDirection: 'row', gap: 12, alignItems: 'stretch' },
});
