import { router, useLocalSearchParams } from 'expo-router';
import { useWorkspaceFocus } from '@/lib/use-workspace-focus';
import { Pressable, StyleSheet, View } from 'react-native';
import { ArrowLeft, Settings2 } from 'lucide-react-native';
import { CoveButton, CoveText, Notice, Screen } from '@/components/cove-ui';
import { KanbanBoard } from '@/components/kanban-board';
import { useWorkspace } from '@/contexts/workspace';
import { colors } from '@/design/tokens';

export default function BoardScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { boards, loading, loaded, error, refresh } = useWorkspace();
  const board = boards.find(item => item.id === id);
  useWorkspaceFocus();
  return <Screen scroll={false} contentStyle={{ padding: 0, paddingBottom: 0, maxWidth: '100%', gap: 8 }}>
    <View style={s.header}>
      <Pressable accessibilityRole="button" accessibilityLabel="Back to boards" onPress={() => router.back()} style={s.icon}><ArrowLeft size={22} color={colors.ink} /></Pressable>
      <CoveText kind="heading" style={{ flex: 1 }}>{board?.name ?? 'Board'}</CoveText>
      {board ? <Pressable accessibilityRole="button" accessibilityLabel="Board settings" onPress={() => router.push({ pathname: '/(app)/board/manage', params: { boardId: board.id } })} style={s.icon}><Settings2 size={21} color={colors.muted} /></Pressable> : null}
    </View>
    {error ? <View style={s.message}><Notice message={error} danger /><CoveButton title="Try again" secondary onPress={() => { void refresh(); }} /></View> : null}
    {board ? <>
      {board.description ? <CoveText kind="small" color={colors.muted} numberOfLines={2} style={{ paddingHorizontal: 16 }}>{board.description}</CoveText> : null}
      <CoveText kind="small" color={colors.muted} style={{ paddingHorizontal: 16 }}>Hold a card, then drag to move it.</CoveText>
      {board.columns.length ? <KanbanBoard key={board.id} board={board} /> : <View style={s.message}><CoveText color={colors.muted}>Add a column to start organizing cards.</CoveText><CoveButton title="Add column" onPress={() => router.push({ pathname: '/(app)/board/manage', params: { boardId: board.id } })} /></View>}
    </> : <View style={s.message}><CoveText color={colors.muted}>{loaded && !loading && !error ? 'This board is no longer available. Go back and choose another board.' : error ? 'Try again when connected.' : 'Loading board…'}</CoveText></View>}
  </Screen>;
}

const s = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 4, minHeight: 56 },
  icon: { width: 48, height: 48, justifyContent: 'center', alignItems: 'center' },
  message: { paddingHorizontal: 16, gap: 12 },
});
