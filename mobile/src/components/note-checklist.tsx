import { useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Check, ChevronDown, ChevronRight, Plus, X } from 'lucide-react-native';
import { colors, fonts } from '@/design/tokens';
import type { ChecklistItem } from '@/lib/api';
import { newItemId } from '@/lib/ids';
import { CoveText } from './cove-ui';

export function NoteChecklist({ items, onChange, disabled }: { items: ChecklistItem[]; onChange: (items: ChecklistItem[]) => void; disabled?: boolean }) {
  const [completedOpen, setCompletedOpen] = useState(false);
  const focusNewItem = useRef<string | null>(null);
  const update = (id: string, patch: Partial<ChecklistItem>) => onChange(items.map(item => item.id === id ? { ...item, ...patch } : item));
  const pending = items.filter(item => !item.done);
  const completed = items.filter(item => item.done);
  const row = (item: ChecklistItem) => <View key={item.id} style={s.row}>
    <Pressable accessibilityRole="checkbox" accessibilityLabel={item.text || 'Checklist item'} accessibilityState={{ checked: item.done, disabled }} disabled={disabled} style={s.icon} onPress={() => update(item.id, { done: !item.done })}><View style={[s.checkbox, item.done && s.checked]}>{item.done && <Check size={15} color={colors.surface} />}</View></Pressable>
    <TextInput ref={input => { if (input && focusNewItem.current === item.id) { focusNewItem.current = null; input.focus(); } }} accessibilityLabel="Checklist item text" placeholder="List item" placeholderTextColor={colors.subtle} value={item.text} onChangeText={text => update(item.id, { text })} editable={!disabled} maxLength={500} multiline style={[s.text, item.done && { textDecorationLine: 'line-through', color: colors.subtle }]} />
    <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${item.text || 'item'}`} disabled={disabled} style={s.icon} onPress={() => onChange(items.filter(existing => existing.id !== item.id))}><X size={17} color={colors.subtle} /></Pressable>
  </View>;
  return <View>
    {pending.map(row)}
    {!pending.length && <CoveText kind="small" color={colors.muted} style={{ paddingHorizontal: 20, paddingVertical: 12 }}>{items.length ? 'Everything is checked off.' : 'Add the first item to your checklist.'}</CoveText>}
    <Pressable accessibilityRole="button" accessibilityLabel="Add checklist item" disabled={disabled || items.length >= 100} style={[s.row, s.action, { paddingVertical: 4 }, items.length >= 100 && { opacity: 0.5 }]} onPress={() => { const id = newItemId(); focusNewItem.current = id; onChange([...items, { id, text: '', done: false }]); }}><View style={s.icon}><Plus size={22} color={colors.accent} /></View><CoveText color={colors.accent}>Add item</CoveText></Pressable>
    {items.length >= 100 && <CoveText kind="small" color={colors.muted} style={{ paddingHorizontal: 20 }}>This checklist has reached 100 items.</CoveText>}
    {!!completed.length && <View style={s.completed}><Pressable accessibilityRole="button" accessibilityLabel={`${completedOpen ? 'Hide' : 'Show'} completed items`} accessibilityState={{ expanded: completedOpen }} style={[s.row, s.action]} onPress={() => setCompletedOpen(!completedOpen)}><View style={s.icon}>{completedOpen ? <ChevronDown size={20} color={colors.muted} /> : <ChevronRight size={20} color={colors.muted} />}</View><CoveText kind="label" color={colors.muted}>{completed.length} completed</CoveText></Pressable>{completedOpen && completed.map(row)}</View>}
  </View>;
}

const s = StyleSheet.create({
  row: { minHeight: 52, flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: 8 },
  action: { alignItems: 'center' },
  icon: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  checkbox: { width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, borderColor: colors.borderStrong },
  checked: { backgroundColor: colors.accent, borderColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, minHeight: 48, paddingVertical: 12, paddingHorizontal: 0, fontFamily: fonts.regular, fontSize: 15, lineHeight: 24, color: colors.ink, textAlignVertical: 'top' },
  completed: { marginTop: 12, borderTopWidth: 1, borderColor: colors.border },
});
