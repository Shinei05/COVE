import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { CalendarDays, CheckCircle2, CheckSquare2, FileText, KanbanSquare } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { CoveText } from './cove-ui';
import { colors, fonts } from '@/design/tokens';
import { calendarDaysBetween, type AgendaItem } from '@/lib/dashboard';
import type { Board, Card, DashboardNote } from '@/lib/api';

const shadow = { shadowColor: colors.ink, shadowOpacity: 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 1 } as const;

export function DashboardPanel({ children }: { children: ReactNode }) {
  return <View style={s.panel}>{children}</View>;
}

export function DashboardStat({ label, value, detail, icon: Icon, tone, alert, onPress }: {
  label: string; value: number; detail: string; icon: LucideIcon; tone: 'blue' | 'teal' | 'violet' | 'orange'; alert?: boolean; onPress?: () => void;
}) {
  const hue = alert ? colors.danger : tone === 'blue' ? colors.accent : tone === 'teal' ? '#0f8f9e' : tone === 'violet' ? '#7a5cc4' : colors.warn;
  const background = alert ? colors.dangerSoft : tone === 'blue' ? '#eff6ff' : tone === 'teal' ? '#f0fdfa' : tone === 'violet' ? '#f5f3ff' : colors.warnSoft;
  const content = <>
    <View style={s.statMain}>
      <View style={[s.statIcon, { backgroundColor: background }]}><Icon size={20} color={hue} /></View>
        <Text style={[s.statValue, alert && { color: colors.danger }]}>{value}</Text>
    </View>
    <Text style={s.statLabel}>{label}</Text>
    <View style={s.statDivider} />
    <Text style={s.statDetail}>{detail}</Text>
  </>;
  const style = [s.stat, alert && { borderColor: '#e9bdb9' }];
  return onPress ? <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${value}. ${detail}`} onPress={onPress} style={style}>{content}</Pressable> : <View style={style}>{content}</View>;
}

export function UpNextPanel({ items }: { items: AgendaItem[] }) {
  return <DashboardPanel>
    <View style={s.panelHeader}>
      <CoveText kind="heading" style={{ fontSize: 15 }}>Up next</CoveText>
      <CoveText kind="small" color={colors.muted} style={{ fontSize: 12.5 }}>Events and card due dates for the week, most pressing first.</CoveText>
    </View>
    {items.length === 0 ? <View style={s.empty}>
      <CheckCircle2 size={24} color={colors.ok} />
      <CoveText kind="label">Nothing on the horizon</CoveText>
      <CoveText kind="small" color={colors.muted} style={{ textAlign: 'center' }}>No events or due dates in the next seven days. Enjoy the quiet.</CoveText>
    </View> : items.map((item) => <AgendaRow key={item.id} item={item} />)}
  </DashboardPanel>;
}

function AgendaRow({ item }: { item: AgendaItem }) {
  const cardId = item.cardId;
  const contents = <>
    <View style={[s.agendaIcon, item.overdue ? { backgroundColor: colors.dangerSoft, borderColor: '#e9bdb9' } : undefined]}>
      {item.kind === 'event' ? <CalendarDays size={15} color={item.overdue ? colors.danger : colors.muted} /> : <KanbanSquare size={15} color={item.overdue ? colors.danger : colors.muted} />}
    </View>
    <View style={s.agendaBody}>
      <View style={s.agendaTitleLine}>
        <Text numberOfLines={1} style={s.rowTitle}>{item.title}</Text>
        {item.overdue ? <Text style={s.badge}>Overdue</Text> : null}
      </View>
      <View style={s.sourceLine}><View style={[s.sourceDot, { backgroundColor: item.color }]} /><Text numberOfLines={1} style={s.sourceText}>{item.source}</Text></View>
    </View>
    <View style={s.agendaWhen}>
      <Text style={[s.dayLabel, { color: item.overdue ? colors.danger : item.today ? colors.warn : colors.ink }]}>{item.dayLabel}</Text>
      <Text style={s.timeLabel}>{item.timeLabel}</Text>
    </View>
  </>;
  return <Pressable accessibilityRole="button" accessibilityLabel={`Open ${item.title}`} onPress={() => cardId ? router.push({ pathname: '/(app)/card/[id]', params: { id: cardId } }) : item.eventId ? router.push({ pathname: '/(app)/event/[id]', params: { id: item.eventId, occurrenceStart: item.when.toISOString(), baseStart: item.eventBaseStart, displayZone: item.displayZone } }) : router.push('/(app)/(tabs)/calendar')} style={s.listRow}>{contents}</Pressable>;
}

export function AttentionPanel({ overdue, boards, now }: { overdue: Card[]; boards: Board[]; now: Date }) {
  const boardById = new Map(boards.map((board) => [board.id, board.name]));
  return <DashboardPanel>
    <View style={s.panelHeader}><CoveText kind="heading" style={{ fontSize: 14 }}>Needs attention</CoveText></View>
    {overdue.length === 0 ? <View style={s.messageRow}><CoveText kind="small" color={colors.muted}>Nothing is overdue right now.</CoveText></View> : overdue.slice(0, 4).map((card) => {
      const days = Math.abs(calendarDaysBetween(new Date(`${card.dueDate}T12:00`), now));
      return <Pressable key={card.id} accessibilityRole="button" accessibilityLabel={`Open ${card.title}`} onPress={() => router.push({ pathname: '/(app)/card/[id]', params: { id: card.id } })} style={s.attentionRow}>
        <Text numberOfLines={1} style={s.rowTitle}>{card.title}</Text>
        <Text style={s.attentionDetail}>{days} day{days === 1 ? '' : 's'} overdue · {boardById.get(card.boardId) ?? 'Board'}</Text>
      </Pressable>;
    })}
  </DashboardPanel>;
}

export function RecentNotesPanel({ notes }: { notes: DashboardNote[] }) {
  return <DashboardPanel>
    <View style={s.panelHeader}><CoveText kind="heading" style={{ fontSize: 14 }}>Recent notes</CoveText></View>
    {notes.length === 0 ? <View style={s.messageRow}><CoveText kind="small" color={colors.muted}>No notes yet.</CoveText></View> : notes.map((note) => <Pressable key={note.id} accessibilityRole="button" accessibilityLabel={`Open ${note.title}`} onPress={() => router.push({ pathname: '/(app)/note/[id]', params: { id: note.id } })} style={s.noteRow}>
      {note.kind === 'checklist' ? <CheckSquare2 size={15} color={colors.subtle} /> : <FileText size={15} color={colors.subtle} />}
      <Text numberOfLines={1} style={s.noteTitle}>{note.title}</Text>
      <Text style={s.noteDate}>{new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' }).format(new Date(note.updatedAt))}</Text>
    </Pressable>)}
  </DashboardPanel>;
}

const s = StyleSheet.create({
  panel: { borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, overflow: 'hidden', ...shadow },
  stat: { flex: 1, minWidth: 0, borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, ...shadow },
  statMain: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingTop: 14, paddingBottom: 8 },
  statIcon: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  statValue: { fontFamily: fonts.bold, fontSize: 28, lineHeight: 31, color: colors.ink },
  statLabel: { fontFamily: fonts.semibold, fontSize: 12, lineHeight: 18, color: colors.muted, paddingHorizontal: 14, paddingBottom: 12, flexGrow: 1 },
  statDivider: { height: 1, backgroundColor: colors.border, marginHorizontal: 14 },
  statDetail: { fontFamily: fonts.regular, fontSize: 11, lineHeight: 17, color: colors.muted, paddingHorizontal: 14, paddingVertical: 10 },
  panelHeader: { paddingHorizontal: 20, paddingVertical: 16, gap: 2 },
  empty: { borderTopWidth: 1, borderColor: colors.border, alignItems: 'center', gap: 8, paddingHorizontal: 20, paddingVertical: 48 },
  listRow: { minHeight: 72, borderTopWidth: 1, borderColor: colors.border, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingVertical: 12 },
  agendaIcon: { width: 32, height: 32, borderRadius: 8, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' },
  agendaBody: { flex: 1, minWidth: 0, gap: 3 },
  agendaTitleLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rowTitle: { flexShrink: 1, fontFamily: fonts.medium, fontSize: 13.5, lineHeight: 20, color: colors.ink },
  badge: { fontFamily: fonts.medium, fontSize: 10, lineHeight: 16, color: colors.danger, backgroundColor: colors.dangerSoft, borderRadius: 5, paddingHorizontal: 5, overflow: 'hidden' },
  sourceLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  sourceDot: { width: 6, height: 6, borderRadius: 3 },
  sourceText: { flex: 1, fontFamily: fonts.regular, fontSize: 11.5, color: colors.muted },
  agendaWhen: { alignItems: 'flex-end', gap: 2 },
  dayLabel: { fontFamily: fonts.medium, fontSize: 12.5, lineHeight: 18 },
  timeLabel: { fontFamily: fonts.regular, fontSize: 11.5, color: colors.subtle },
  messageRow: { borderTopWidth: 1, borderColor: colors.border, paddingHorizontal: 20, paddingVertical: 16 },
  attentionRow: { borderTopWidth: 1, borderColor: colors.border, paddingHorizontal: 20, paddingVertical: 12, gap: 2 },
  attentionDetail: { fontFamily: fonts.regular, fontSize: 11.5, lineHeight: 18, color: colors.danger },
  noteRow: { borderTopWidth: 1, borderColor: colors.border, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 20, paddingVertical: 12, minHeight: 48 },
  noteTitle: { flex: 1, fontFamily: fonts.regular, fontSize: 13, color: colors.ink },
  noteDate: { fontFamily: fonts.regular, fontSize: 11.5, color: colors.subtle },
});
