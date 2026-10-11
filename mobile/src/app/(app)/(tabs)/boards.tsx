import { useMemo } from 'react';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { ChevronRight, Plus, Settings2, Star } from 'lucide-react-native';
import { CoveText, Notice } from '@/components/cove-ui';
import { WorkspacePage } from '@/components/page-ui';
import { localDay } from '@/components/task-ui';
import { useAction } from '@/lib/use-action';
import { useWorkspace } from '@/contexts/workspace';
import { colors } from '@/design/tokens';

export default function BoardsScreen() {
  const { boards, cards, mutate } = useWorkspace();
  const task = useAction();
  const today = localDay();
  const soon = new Date(`${today}T12:00`);
  soon.setDate(soon.getDate() + 2);
  const soonDay = localDay(soon);
  const stats = useMemo(() => {
    const grouped = new Map<string, typeof cards>();
    for (const card of cards) {
      const list = grouped.get(card.boardId) ?? [];
      list.push(card);
      grouped.set(card.boardId, list);
    }
    return [...boards].sort((a, b) => Number(Boolean(b.starred)) - Number(Boolean(a.starred))).map(board => {
      const items = grouped.get(board.id) ?? [];
      const open = items.filter(card => !card.completed);
      return { board, total: items.length, done: items.length - open.length,
        overdue: open.filter(card => card.dueDate && card.dueDate < today).length,
        dueSoon: open.filter(card => card.dueDate && card.dueDate >= today && card.dueDate <= soonDay).length,
        columns: board.columns.map(column => ({ ...column, count: items.filter(card => card.columnId === column.id).length })),
      };
    });
  }, [boards, cards, today, soonDay]);
  return <WorkspacePage title="Boards" header={<View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
    <CoveText kind="title" style={{ flex: 1 }}>Boards</CoveText>
    <Pressable accessibilityRole="button" accessibilityLabel="New board" onPress={() => router.push('/(app)/board/manage')} style={{ minHeight: 48, paddingHorizontal: 12, borderRadius: 10, backgroundColor: colors.accent, flexDirection: 'row', alignItems: 'center', gap: 6 }}><Plus size={18} color={colors.surface} /><CoveText kind="label" color={colors.surface}>Board</CoveText></Pressable>
  </View>}>
    <CoveText color={colors.muted}>One board per project, with columns you name yourself.</CoveText>
    {task.error ? <Notice danger message={task.error} /> : null}
    {stats.length ? <View style={s.list}>{stats.map(({ board, columns, total, done, overdue, dueSoon }, index) => <View key={board.id} style={[s.row, index > 0 && s.divider]}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Open ${board.name}`} onPress={() => router.push({ pathname: '/(app)/board/[id]', params: { id: board.id } })} style={s.open}>
        <View style={s.name}><CoveText kind="heading" style={{ flex: 1, fontSize: 15 }}>{board.name}</CoveText><ChevronRight size={17} color={colors.subtle} /></View>
        {overdue || dueSoon ? <View style={[s.badge, { backgroundColor: overdue ? colors.dangerSoft : colors.warnSoft }]}><CoveText kind="small" color={overdue ? colors.danger : colors.warn}>{overdue ? `${overdue} overdue` : `${dueSoon} due soon`}</CoveText></View> : null}
        {board.description ? <CoveText kind="small" color={colors.muted} numberOfLines={2}>{board.description}</CoveText> : null}
        <View style={s.stats}>{columns.map(column => <CoveText key={column.id} kind="small" color={colors.muted}>{column.count} {column.title}</CoveText>)}<CoveText kind="small" color={colors.subtle}>{done} of {total} done</CoveText></View>
      </Pressable>
      <View style={s.actions}>
        <Pressable accessibilityRole="button" accessibilityLabel={`${board.starred ? 'Remove' : 'Add'} ${board.name} ${board.starred ? 'from' : 'to'} favorites`} accessibilityState={{ selected: Boolean(board.starred), disabled: task.busy }} disabled={task.busy} style={s.icon} onPress={() => { void task.run(async () => { await mutate(`/boards/${encodeURIComponent(board.id)}`, 'PATCH', { starred: !board.starred }); }); }}><Star size={18} color={board.starred ? colors.warn : colors.muted} fill={board.starred ? colors.warn : 'none'} /></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={`${board.name} settings`} style={s.icon} onPress={() => router.push({ pathname: '/(app)/board/manage', params: { boardId: board.id } })}><Settings2 size={18} color={colors.muted} /></Pressable>
      </View>
    </View>)}</View> : <View style={{ gap: 6 }}><CoveText kind="heading">No boards yet</CoveText><CoveText color={colors.muted}>Create a board for each project you are tracking.</CoveText></View>}
  </WorkspacePage>;
}

const s = StyleSheet.create({
  list: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 14, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'flex-start', paddingLeft: 16, paddingRight: 4, paddingVertical: 12, gap: 4 },
  divider: { borderTopWidth: 1, borderColor: colors.border },
  open: { flex: 1, minHeight: 48, paddingVertical: 4, gap: 4 },
  name: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  badge: { alignSelf: 'flex-start', borderRadius: 5, paddingHorizontal: 6, paddingVertical: 2 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 2, marginTop: 6 },
  actions: { flexDirection: 'row' },
  icon: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
});
