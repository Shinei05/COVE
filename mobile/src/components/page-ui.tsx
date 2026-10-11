import { useState, type ReactNode } from 'react';
import { useWorkspaceFocus } from '@/lib/use-workspace-focus';
import { KeyboardAvoidingView, Platform, Pressable, View, type ViewStyle } from 'react-native';
import { Check, Pencil, Trash2 } from 'lucide-react-native';
import { useWorkspace } from '@/contexts/workspace';
import { colors } from '@/design/tokens';
import { CoveButton, CoveField, CoveText, Notice, Screen } from './cove-ui';
import { PageTop } from './task-ui';
import type { NamedGroup } from '@/lib/api';
import { useAction } from '@/lib/use-action';
import { confirmDelete } from '@/lib/confirm';
import { Dropdown, type DropdownOption } from './dropdown';
import { MobileSheet } from './mobile-sheet';

export function WorkspacePage({ title, subtitle = '', header, contentStyle, children }: { title: string; subtitle?: string; header?: ReactNode; contentStyle?: ViewStyle; children: ReactNode }) {
  const { refresh, loading, loaded, error } = useWorkspace();
  useWorkspaceFocus();
  return <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}><Screen safeTop={false} safeBottom={false} contentStyle={contentStyle} refreshing={loading} onRefresh={() => { void refresh(); }}>
    {header ?? <PageTop title={title} subtitle={subtitle} showBrand={false} />}
    {error && <Notice danger message={error} />}
    {!loaded ? <CoveText color={colors.muted}>{error ? 'Pull to refresh or try again when connected.' : 'Loading your workspace…'}</CoveText> : children}
  </Screen></KeyboardAvoidingView>;
}

export function FormScreen({ children }: { children: ReactNode }) {
  return <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}><Screen>{children}</Screen></KeyboardAvoidingView>;
}

export function Choices({ label = 'Select option', value, options, onChange, disabled }: { label?: string; value: string; options: DropdownOption[]; onChange: (id: string) => void; disabled?: boolean }) {
  return <Dropdown label={label} options={options} values={[value]} onChange={ids => onChange(ids[0])} disabled={disabled} />;
}

export function MultiChoices({ label, values, options, onChange, disabled }: { label: string; values: string[]; options: DropdownOption[]; onChange: (ids: string[]) => void; disabled?: boolean }) {
  return <Dropdown label={label} options={options} values={values} onChange={onChange} multiple disabled={disabled} placeholder="None selected" />;
}

export function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (value: boolean) => void }) {
  return <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: value }} onPress={() => onChange(!value)} style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10 }}><View style={{ width: 22, height: 22, borderWidth: 1, borderColor: value ? colors.accent : colors.borderStrong, backgroundColor: value ? colors.accent : colors.surface, borderRadius: 6, justifyContent: 'center', alignItems: 'center' }}>{value && <Check size={16} color={colors.surface} />}</View><CoveText kind="label" style={{ flex: 1 }}>{label}</CoveText></Pressable>;
}

export function IconAction({ label, onPress, danger = false, edit = false }: { label: string; onPress: () => void; danger?: boolean; edit?: boolean }) {
  const Icon = edit ? Pencil : Trash2;
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={{ width: 44, height: 44, justifyContent: 'center', alignItems: 'center' }}><Icon size={17} color={danger ? colors.danger : colors.muted} /></Pressable>;
}

export function GroupPanel({ title, groups, selected, onSelect, endpoint, count, deleteMessage }: { title: string; groups: NamedGroup[]; selected: string; onSelect: (id: string) => void; endpoint: string; count: (id: string) => number; deleteMessage: string }) {
  const { mutate } = useWorkspace();
  const task = useAction();
  const [editing, setEditing] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [manageOpen, setManageOpen] = useState(false);
  function edit(group?: NamedGroup) { setEditing(group?.id ?? 'new'); setName(group?.name ?? ''); }
  return <View style={{ gap: 8 }}>
    <Choices label={title} value={selected} onChange={onSelect} options={[{ id: 'all', name: `Everything (${count('all')})` }, ...groups.map(group => ({ id: group.id, name: `${group.name} (${count(group.id)})` }))]} />
    <Pressable accessibilityRole="button" onPress={() => setManageOpen(true)} style={{ minHeight: 48, justifyContent: 'center', alignSelf: 'flex-start', paddingHorizontal: 8 }}><CoveText kind="label" color={colors.accent}>Manage {title.toLowerCase()}</CoveText></Pressable>
    <MobileSheet visible={manageOpen} title={`Manage ${title.toLowerCase()}`} onClose={() => { if (!task.busy) { setManageOpen(false); setEditing(null); task.setError(''); } }}>
    {groups.map(group => <View key={group.id} style={{ flexDirection: 'row', alignItems: 'center' }}>
      <CoveText kind="label" style={{ flex: 1 }}>{group.name}</CoveText>
      <IconAction edit label={`Rename ${group.name}`} onPress={() => edit(group)} /><IconAction danger label={`Delete ${group.name}`} onPress={() => confirmDelete(`Delete ${group.name}?`, deleteMessage, () => { void task.run(async () => { await mutate(`${endpoint}/${encodeURIComponent(group.id)}`, 'DELETE'); if (selected === group.id) onSelect('all'); }); })} />
    </View>)}
    {editing ? <View style={{ gap: 10 }}><CoveField label={editing === 'new' ? 'Name' : 'New name'} value={name} onChangeText={setName} maxLength={60} /><CoveButton title="Save" disabled={!name.trim()} loading={task.busy} onPress={() => { void task.run(async () => { await mutate(editing === 'new' ? endpoint : `${endpoint}/${encodeURIComponent(editing)}`, editing === 'new' ? 'POST' : 'PATCH', { name: name.trim() }); setEditing(null); }); }} /><CoveButton secondary title="Cancel" onPress={() => setEditing(null)} /></View> : <CoveButton secondary title={`Add ${title === 'Folders' ? 'folder' : title === 'Groups' ? 'group' : 'shelf'}`} onPress={() => edit()} />}
    {task.error && <Notice danger message={task.error} />}
    </MobileSheet>
  </View>;
}
