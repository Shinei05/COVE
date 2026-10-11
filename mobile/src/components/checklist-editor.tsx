import { View } from 'react-native';
import { CoveButton, CoveField } from './cove-ui';
import { IconAction, Toggle } from './page-ui';
import type { ChecklistItem } from '@/lib/api';
import { newItemId } from '@/lib/ids';

export function ChecklistEditor({ items, onChange }: { items: ChecklistItem[]; onChange: (items: ChecklistItem[]) => void }) {
  const update = (id: string, patch: Partial<ChecklistItem>) => onChange(items.map(item => item.id === id ? { ...item, ...patch } : item));
  return <View style={{ gap: 12 }}>{items.map((item, index) => <View key={item.id} style={{ gap: 5 }}><CoveField label={`Item ${index + 1}`} value={item.text} onChangeText={text => update(item.id, { text })} maxLength={500} /><View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Toggle label="Done" value={item.done} onChange={done => update(item.id, { done })} /><IconAction danger label={`Remove item ${index + 1}`} onPress={() => onChange(items.filter(row => row.id !== item.id))} /></View></View>)}<CoveButton secondary title="Add item" disabled={items.length >= 100} onPress={() => onChange([...items, { id: newItemId(), text: '', done: false }])} /></View>;
}
