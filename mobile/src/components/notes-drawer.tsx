import { useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Folder, FolderPlus, NotebookPen, Pin, X } from 'lucide-react-native';
import { colors } from '@/design/tokens';
import { useWorkspace } from '@/contexts/workspace';
import { useAction } from '@/lib/use-action';
import { confirmDelete } from '@/lib/confirm';
import { dismissActiveDropdown, setActiveDropdown } from '@/lib/dropdown-state';
import { CoveButton, CoveField, CoveText, Notice } from './cove-ui';
import { Choices, IconAction } from './page-ui';
import { DropdownOverlayProvider } from './dropdown-overlay';

export function NotesDrawer({ visible, folder, pinned, kind, sort, onClose, onFolder, onPinned, onKind, onSort }: {
  visible: boolean; folder: string; pinned: boolean; kind: string; sort: string;
  onClose: () => void; onFolder: (id: string) => void; onPinned: (pinned: boolean) => void;
  onKind: (kind: string) => void; onSort: (sort: string) => void;
}) {
  const { folders, notes, mutate } = useWorkspace();
  const { width } = useWindowDimensions();
  const task = useAction();
  const [editing, setEditing] = useState<string | null>(null);
  const [name, setName] = useState('');
  const close = () => { if (!task.busy) { Keyboard.dismiss(); setActiveDropdown(null); setEditing(null); task.setError(''); onClose(); } };
  const navigate = (id: string, onlyPinned = false) => { onFolder(id); onPinned(onlyPinned); close(); };
  return <Modal visible={visible} transparent animationType="none" onRequestClose={() => { if (!dismissActiveDropdown()) close(); }}>
    <DropdownOverlayProvider><View style={s.overlay}>
      <Pressable style={StyleSheet.absoluteFill} accessibilityRole="button" accessibilityLabel="Close notes menu" onPress={close} />
      <SafeAreaView accessibilityViewIsModal style={[s.drawer, { width: Math.min(340, width - 32) }]}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <View style={s.header}><NotebookPen size={23} color={colors.accent} /><CoveText kind="heading" style={{ flex: 1 }}>Notes</CoveText><Pressable accessibilityRole="button" accessibilityLabel="Close notes menu" onPress={close} style={s.icon}><X size={22} color={colors.muted} /></Pressable></View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.content}>
            <Pressable accessibilityRole="button" accessibilityState={{ selected: folder === 'all' && !pinned }} disabled={task.busy} onPress={() => navigate('all')} style={[s.destination, folder === 'all' && !pinned && s.selected]}><NotebookPen size={20} color={colors.accent} /><CoveText kind="label" style={{ flex: 1 }}>All notes</CoveText><CoveText kind="small" color={colors.muted}>{notes.length}</CoveText></Pressable>
            <Pressable accessibilityRole="button" accessibilityState={{ selected: pinned }} disabled={task.busy} onPress={() => navigate('all', true)} style={[s.destination, pinned && s.selected]}><Pin size={20} color={colors.accent} /><CoveText kind="label" style={{ flex: 1 }}>Pinned</CoveText><CoveText kind="small" color={colors.muted}>{notes.filter(note => note.pinned).length}</CoveText></Pressable>
            <View style={s.sectionTitle}><CoveText kind="heading">Folders</CoveText></View>
            {folders.map(item => <View key={item.id} style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Pressable accessibilityRole="button" accessibilityLabel={`Open ${item.name} folder`} accessibilityState={{ selected: item.id === folder && !pinned }} disabled={task.busy} onPress={() => navigate(item.id)} style={[s.destination, { flex: 1 }, item.id === folder && !pinned && s.selected]}><Folder size={19} color={colors.muted} /><CoveText kind="label" style={{ flex: 1 }}>{item.name}</CoveText><CoveText kind="small" color={colors.muted}>{notes.filter(note => note.folderId === item.id).length}</CoveText></Pressable>
              <IconAction edit label={`Rename ${item.name}`} onPress={() => { if (!task.busy) { setEditing(item.id); setName(item.name); } }} />
              <IconAction danger label={`Delete ${item.name}`} onPress={() => { if (!task.busy) confirmDelete(`Delete ${item.name}?`, 'This folder and its notes will be deleted. Locked notes must have their locks removed first.', () => { void task.run(async () => { await mutate(`/note-folders/${encodeURIComponent(item.id)}`, 'DELETE'); if (folder === item.id) onFolder('all'); if (editing === item.id) setEditing(null); }); }); }} />
            </View>)}
            <Pressable accessibilityRole="button" accessibilityLabel="New folder" disabled={task.busy} style={s.destination} onPress={() => { setEditing('new'); setName(''); }}><FolderPlus size={20} color={colors.accent} /><CoveText kind="label" color={colors.accent}>New folder</CoveText></Pressable>
            {editing && <View style={{ gap: 12 }}><CoveField label={editing === 'new' ? 'Folder name' : 'Rename folder'} value={name} onChangeText={setName} maxLength={60} autoFocus editable={!task.busy} /><CoveButton title={editing === 'new' ? 'Create folder' : 'Save name'} loading={task.busy} disabled={!name.trim()} onPress={() => { void task.run(async () => { const cleanName = name.trim(); if (!cleanName) throw new Error('Enter a folder name.'); await mutate(editing === 'new' ? '/note-folders' : `/note-folders/${encodeURIComponent(editing)}`, editing === 'new' ? 'POST' : 'PATCH', { name: cleanName }); setEditing(null); setName(''); }); }} /><CoveButton secondary title="Cancel" disabled={task.busy} onPress={() => setEditing(null)} /></View>}
            {task.error ? <Notice danger message={task.error} /> : null}
            <View style={s.sectionTitle}><CoveText kind="heading">View options</CoveText></View>
            <Choices label="Note type" value={kind} onChange={onKind} options={[{ id: 'all', name: 'Notes and checklists' }, { id: 'doc', name: 'Notes' }, { id: 'checklist', name: 'Checklists' }]} />
            <Choices label="Sort by" value={sort} onChange={onSort} options={[{ id: 'updated', name: 'Recently updated' }, { id: 'title', name: 'Title' }]} />
            <CoveText kind="small" color={colors.muted}>Pinned notes appear first. Notes can be moved to another folder from their editor.</CoveText>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View></DropdownOverlayProvider>
  </Modal>;
}

const s = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(19,26,36,0.35)' },
  drawer: { flex: 1, backgroundColor: colors.surface },
  header: { minHeight: 64, paddingLeft: 20, paddingRight: 8, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 1, borderColor: colors.border },
  icon: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  content: { padding: 12, gap: 8, paddingBottom: 28 },
  destination: { minHeight: 48, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 8, flexDirection: 'row', alignItems: 'center', gap: 10 },
  selected: { backgroundColor: colors.accentSoft },
  sectionTitle: { borderTopWidth: 1, borderColor: colors.border, paddingTop: 16, paddingHorizontal: 12, marginTop: 8 },
});
