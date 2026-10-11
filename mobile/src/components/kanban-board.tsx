import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Pressable, RefreshControl, ScrollView, StyleSheet, View, type LayoutRectangle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { useFocusEffect } from 'expo-router';
import { KanbanDragHandle } from './kanban-drag-handle';
import { edgeScrollVelocity, isUnchangedDrop, locateDropTarget, sameDropTarget, type DropTarget } from '@/lib/kanban-drag';
import { router } from 'expo-router';
import { AlignLeft, ArrowRightLeft, CalendarClock, Check, CheckSquare, Link, Plus } from 'lucide-react-native';
import type { Board, Card } from '@/lib/api';
import { useWorkspace } from '@/contexts/workspace';
import { useAction } from '@/lib/use-action';
import { colors } from '@/design/tokens';
import { CoveButton, CoveText, Notice } from './cove-ui';
import { Choices } from './page-ui';
import { MobileSheet } from './mobile-sheet';
import { localDay } from './task-ui';

type Drag = { card: Card; target: DropTarget | null };
type DragHandlers = { start: (card: Card, x: number, y: number) => void; move: (x: number, y: number) => void; end: (cancel: boolean, x?: number, y?: number) => void; disabled: boolean; x: SharedValue<number>; y: SharedValue<number>; visible: SharedValue<boolean> };

const KanbanTile = memo(function KanbanTile({ card, board, handlers, lifted, onMove, onComplete }: { card: Card; board: Board; handlers: DragHandlers; lifted: boolean; onMove: (card: Card) => void; onComplete: (card: Card) => void }) {
  const dragged = useRef(false);
  const startDrag = handlers.start;
  const begin = useCallback((x: number, y: number) => { dragged.current = true; startDrag(card, x, y); }, [startDrag, card]);
  const labels = board.labels.filter(label => card.labelIds.includes(label.id));
  const items = (card.checklists ?? []).flatMap(list => list.items);
  const overdue = Boolean(card.dueDate && card.dueDate < localDay() && !card.completed);
  return <KanbanDragHandle enabled={!handlers.disabled || lifted} x={handlers.x} y={handlers.y} visible={handlers.visible} onStart={begin} onMove={handlers.move} onFinish={handlers.end}><View collapsable={false} onTouchStart={() => { dragged.current = false; }} style={[s.card, lifted && { opacity: 0.25 }, card.completed && { backgroundColor: colors.surfaceAlt }]}>
    {card.color ? <View style={{ width: 40, height: 5, borderRadius: 3, backgroundColor: card.color, margin: 4 }} /> : null}
    {labels.length ? <View style={s.labels}>{labels.map(label => <View key={label.id} style={[s.label, { backgroundColor: `${label.color}22` }]}><CoveText kind="small" color={label.color}>{label.name}</CoveText></View>)}</View> : null}
    <View style={s.cardTitle}>
      <Pressable accessibilityRole="checkbox" accessibilityLabel={card.completed ? `Mark ${card.title} incomplete` : `Complete ${card.title}`} accessibilityState={{ checked: card.completed, disabled: handlers.disabled }} disabled={handlers.disabled} onPress={() => { if (!dragged.current) onComplete(card); }} style={s.iconButton}>
        <View style={[s.checkbox, card.completed && { backgroundColor: colors.ok, borderColor: colors.ok }]}>{card.completed ? <Check size={14} color={colors.surface} /> : null}</View>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={`Open ${card.title}`} disabled={handlers.disabled} onPress={() => { if (!dragged.current) router.push({ pathname: '/(app)/card/[id]', params: { id: card.id } }); }} style={s.openCard}><CoveText kind="label" style={card.completed ? { textDecorationLine: 'line-through', color: colors.subtle } : undefined}>{card.title}</CoveText></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={`Move ${card.title}`} disabled={handlers.disabled} onPress={() => { if (!dragged.current) onMove(card); }} style={s.iconButton}><ArrowRightLeft size={17} color={colors.muted} /></Pressable>
    </View>
    {card.dueDate || card.description || items.length || card.linkedEventId ? <View style={s.metadata}>
      {card.description ? <AlignLeft size={14} color={colors.muted} accessibilityLabel="Has description" /> : null}
      {items.length ? <View style={s.metaItem}><CheckSquare size={14} color={colors.muted} /><CoveText kind="small" color={colors.muted}>{items.filter(item => item.done).length}/{items.length}</CoveText></View> : null}
      {card.dueDate ? <View style={s.metaItem}><CalendarClock size={14} color={overdue ? colors.danger : colors.muted} /><CoveText kind="small" color={overdue ? colors.danger : colors.muted}>{overdue ? 'Overdue · ' : card.dueDate === localDay() ? 'Today · ' : ''}{new Date(`${card.dueDate}T12:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</CoveText></View> : null}
      {card.linkedEventId ? <Link size={14} color={colors.accent} accessibilityLabel="Linked calendar event" /> : null}
    </View> : null}
  </View></KanbanDragHandle>;
});

export function KanbanBoard({ board }: { board: Board }) {
  const { cards, moveCard, updateCard, loading, refresh } = useWorkspace();
  const task = useAction();
  const { run, setError } = task;
  const viewport = useRef<View>(null);
  const horizontal = useRef<ScrollView>(null);
  const lists = useRef<Record<string, ScrollView | null>>({});
  const frame = useRef({ x: 0, y: 0, width: 360, height: 500 });
  const offset = useRef(0);
  const listOffsets = useRef<Record<string, number>>({});
  const listFrames = useRef<Record<string, LayoutRectangle>>({});
  const listContentHeights = useRef<Record<string, number>>({});
  const cardFrames = useRef<Record<string, LayoutRectangle>>({});
  const pointer = useRef({ x: 0, y: 0 });
  const pointerX = useSharedValue(0);
  const pointerY = useSharedValue(0);
  const previewVisible = useSharedValue(false);
  const origin = useSharedValue({ x: 0, y: 0, width: 360, height: 500 });
  const dragRef = useRef<Drag | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [width, setWidth] = useState(288);
  const [moving, setMoving] = useState<Card | null>(null);
  const [moveColumn, setMoveColumn] = useState('');
  const [moveBefore, setMoveBefore] = useState('');
  const boardCards = useMemo(() => cards.filter(card => card.boardId === board.id).sort((a, b) => a.position - b.position || a.id.localeCompare(b.id)), [cards, board.id]);
  const columnCards = useMemo(() => {
    const grouped: Record<string, Card[]> = {};
    for (const card of boardCards) (grouped[card.columnId] ??= []).push(card);
    return grouped;
  }, [boardCards]);
  const stride = width + 12;
  const measure = useCallback(() => { viewport.current?.measureInWindow((x, y, measuredWidth, height) => { frame.current = { x, y, width: measuredWidth, height }; origin.value = frame.current; }); }, [origin]);
  const previewStyle = useAnimatedStyle(() => ({
    opacity: previewVisible.value ? 1 : 0,
    transform: [
      { translateX: Math.max(4, Math.min(origin.value.width - width + 16, pointerX.value - origin.value.x - width / 2)) },
      { translateY: Math.max(0, Math.min(origin.value.height - 80, pointerY.value - origin.value.y - 60)) },
    ],
  }));

  const locate = useCallback((x: number, y: number, card: Card) => locateDropTarget({ x, y, frame: frame.current, offset: offset.current, width, columns: board.columns, cards: columnCards, movingId: card.id, listFrames: listFrames.current, listOffsets: listOffsets.current, cardFrames: cardFrames.current }), [board.columns, columnCards, width]);

  const move = useCallback((x: number, y: number) => {
    pointer.current = { x, y };
    const current = dragRef.current;
    if (!current) return;
    const target = locate(x, y, current.card);
    if (sameDropTarget(current.target, target)) return;
    const next = { ...current, target };
    dragRef.current = next;
    setDrag(next);
  }, [locate]);

  const start = useCallback((card: Card, x: number, y: number) => {
    if (dragRef.current) return;
    pointer.current = { x, y };
    const next = { card, target: locate(x, y, card) };
    dragRef.current = next;
    setDrag(next);
  }, [locate]);

  const end = useCallback((cancel: boolean, x?: number, y?: number) => {
    const current = dragRef.current;
    if (!current) return;
    dragRef.current = null;
    previewVisible.value = false;
    setDrag(null);
    if (cancel) return;
    // Always use the release coordinates, even between sampled target checks.
    const target = x !== undefined && y !== undefined ? locate(x, y, current.card) : current.target;
    if (!target || isUnchangedDrop(boardCards, current.card.id, target)) return;
    const { columnId, beforeId } = target;
    void run(async () => { await moveCard(current.card.id, columnId, beforeId); });
  }, [moveCard, run, locate, boardCards, previewVisible]);
  useFocusEffect(useCallback(() => () => end(true), [end]));
  useEffect(() => { const subscription = AppState.addEventListener('change', state => { if (state !== 'active') end(true); }); return () => subscription.remove(); }, [end]);

  useEffect(() => {
    if (!drag?.card.id) return;
    let animationFrame = 0;
    let previousTime = 0;
    const tick = (time: number) => {
      const current = dragRef.current;
      if (!current) return;
      animationFrame = requestAnimationFrame(tick);
      const seconds = previousTime ? Math.min(0.05, (time - previousTime) / 1000) : 0;
      previousTime = time;
      const { x, y } = pointer.current;
      const localX = x - frame.current.x;
      const localY = y - frame.current.y;
      if (localX < 0 || localX > frame.current.width || localY < 0 || localY > frame.current.height) return;
      let scrolled = false;
      const velocity = edgeScrollVelocity(localX, frame.current.width);
      if (velocity) {
        const next = Math.max(0, Math.min(board.columns.length * stride + 12 - frame.current.width, offset.current + velocity * seconds));
        if (next !== offset.current) { offset.current = next; horizontal.current?.scrollTo({ x: next, animated: false }); scrolled = true; }
      }
      const target = scrolled ? locate(x, y, current.card) : current.target;
      const list = target ? listFrames.current[target.columnId] : null;
      if (target && list) {
        const verticalVelocity = edgeScrollVelocity(localY - list.y, list.height, 36, 260);
        const max = Math.max(0, (listContentHeights.current[target.columnId] ?? 0) - list.height);
        const before = listOffsets.current[target.columnId] ?? 0;
        const next = Math.max(0, Math.min(max, before + verticalVelocity * seconds));
        if (next !== before) { listOffsets.current[target.columnId] = next; lists.current[target.columnId]?.scrollTo({ y: next, animated: false }); scrolled = true; }
      }
      if (scrolled) move(x, y);
    };
    animationFrame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animationFrame);
  }, [drag?.card.id, board.columns.length, stride, locate, move]);

  const dragging = Boolean(drag);
  const handlers: DragHandlers = useMemo(() => ({ start, move, end, disabled: task.busy || dragging, x: pointerX, y: pointerY, visible: previewVisible }), [start, move, end, task.busy, dragging, pointerX, pointerY, previewVisible]);
  const openMove = useCallback((card: Card) => { setMoving(card); setMoveColumn(card.columnId); setMoveBefore(''); setError(''); }, [setError]);
  const complete = useCallback((card: Card) => { void run(async () => { await updateCard(card.id, { completed: !card.completed }); }); }, [run, updateCard]);
  return <View style={{ flex: 1, gap: 8 }}>
    {task.error ? <View style={{ paddingHorizontal: 12 }}><Notice danger message={task.error} /></View> : null}
    {task.busy ? <CoveText kind="small" color={colors.muted} style={{ paddingHorizontal: 16 }}>Saving changes…</CoveText> : null}
    <View ref={viewport} collapsable={false} style={{ flex: 1 }} onLayout={event => { setWidth(Math.max(160, Math.min(288, event.nativeEvent.layout.width - 48))); measure(); }}>
      <ScrollView ref={horizontal} horizontal scrollEnabled={!drag} showsHorizontalScrollIndicator directionalLockEnabled onScroll={event => { offset.current = event.nativeEvent.contentOffset.x; }} scrollEventThrottle={16} contentContainerStyle={s.columns}>
        {board.columns.map(column => {
          const items = columnCards[column.id] ?? [];
          const over = drag?.target?.columnId === column.id;
          return <View key={column.id} style={[s.column, { width }, over && { borderColor: colors.accent }]}>
            <View style={s.columnHeader}><CoveText kind="heading" style={{ flex: 1, fontSize: 14 }}>{column.title}</CoveText><View style={s.count}><CoveText kind="small" color={colors.muted}>{items.length}</CoveText></View></View>
            <ScrollView ref={node => { lists.current[column.id] = node; }} scrollEnabled={!drag} nestedScrollEnabled directionalLockEnabled onLayout={event => { listFrames.current[column.id] = event.nativeEvent.layout; }} onContentSizeChange={(_, height) => { listContentHeights.current[column.id] = height; }} onScroll={event => { listOffsets.current[column.id] = event.nativeEvent.contentOffset.y; }} scrollEventThrottle={16} refreshControl={<RefreshControl refreshing={loading} onRefresh={() => { if (!drag && !task.busy) void refresh(); }} enabled={!drag && !task.busy} tintColor={colors.accent} />} contentContainerStyle={s.cardList}>
              {items.map(card => <View key={card.id} onLayout={event => { cardFrames.current[card.id] = event.nativeEvent.layout; }}>
                {over && drag?.target?.beforeId === card.id ? <View pointerEvents="none" style={s.insertLine} /> : null}
                <KanbanTile card={card} board={board} handlers={handlers} lifted={drag?.card.id === card.id} onMove={openMove} onComplete={complete} />
              </View>)}
              {!items.length ? <CoveText kind="small" color={colors.muted} style={{ padding: 12 }}>No cards yet.</CoveText> : null}
              {over && !drag?.target?.beforeId ? <View style={s.endInsert} /> : null}
            </ScrollView>
            <Pressable accessibilityRole="button" accessibilityLabel={`Add card to ${column.title}`} disabled={task.busy || Boolean(drag)} onPress={() => router.push({ pathname: '/(app)/card/new', params: { boardId: board.id, columnId: column.id } })} style={s.addCard}><Plus size={18} color={colors.accent} /><CoveText kind="label" color={colors.accent}>Add card</CoveText></Pressable>
          </View>;
        })}
      </ScrollView>
      {drag ? <Animated.View pointerEvents="none" style={[s.floating, { width: width - 20, left: 0, top: 0 }, previewStyle]}><CoveText kind="label" numberOfLines={2}>{drag.card.title}</CoveText><CoveText kind="small" color={colors.accent}>{drag.target ? `Move to ${board.columns.find(column => column.id === drag.target?.columnId)?.title}` : 'Release to cancel'}</CoveText></Animated.View> : null}
    </View>
    <MobileSheet visible={Boolean(moving)} title="Move card" onClose={() => { if (!task.busy) setMoving(null); }}>
      <CoveText kind="label">{moving?.title}</CoveText>
      <CoveText kind="small" color={colors.muted}>Choose a column, then a position.</CoveText>
      <Choices label="Column" value={moveColumn} onChange={id => { setMoveColumn(id); setMoveBefore(''); }} options={board.columns.map(column => ({ id: column.id, name: column.title }))} disabled={task.busy} />
      <Choices label="Position" value={moveBefore} onChange={setMoveBefore} options={[{ id: '', name: 'At end' }, ...boardCards.filter(card => card.columnId === moveColumn && card.id !== moving?.id).map(card => ({ id: card.id, name: `Before ${card.title}` }))]} disabled={task.busy} />
      <CoveButton title="Move card" loading={task.busy} disabled={!moving || !moveColumn} onPress={() => { if (moving) void task.run(async () => { await moveCard(moving.id, moveColumn, moveBefore || null); setMoving(null); }); }} />
      {task.error ? <Notice danger message={task.error} /> : null}
    </MobileSheet>
  </View>;
}

const s = StyleSheet.create({
  columns: { paddingHorizontal: 12, paddingBottom: 8, gap: 12, alignItems: 'stretch' },
  column: { backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: 12, overflow: 'hidden' },
  columnHeader: { minHeight: 52, paddingHorizontal: 12, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 8 },
  count: { backgroundColor: colors.sunken, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 },
  cardList: { paddingHorizontal: 10, paddingBottom: 12, gap: 8 },
  card: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 8, padding: 4, minHeight: 64 },
  labels: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, padding: 6 },
  label: { borderRadius: 5, paddingHorizontal: 6, paddingVertical: 2 },
  cardTitle: { flexDirection: 'row', alignItems: 'flex-start' },
  iconButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  checkbox: { width: 18, height: 18, borderWidth: 1, borderColor: colors.borderStrong, borderRadius: 5, alignItems: 'center', justifyContent: 'center' },
  openCard: { flex: 1, minHeight: 48, justifyContent: 'center', paddingVertical: 8 },
  metadata: { paddingHorizontal: 12, paddingBottom: 8, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  addCard: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, borderTopWidth: 1, borderColor: colors.border },
  insertLine: { position: 'absolute', left: 0, right: 0, top: -5, height: 3, borderRadius: 2, backgroundColor: colors.accent, zIndex: 1 },
  endInsert: { position: 'absolute', bottom: 5, left: 10, right: 10, height: 3, borderRadius: 2, backgroundColor: colors.accent },
  floating: { position: 'absolute', borderRadius: 8, padding: 12, gap: 4, backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.accent, elevation: 8, boxShadow: '0 4px 12px rgba(19,26,36,0.18)' },
});
