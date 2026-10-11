import { useAction } from '@/lib/use-action';
import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { ActivityIndicator, FlatList, Keyboard, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { CheckSquare2, ChevronRight, FileText, LockKeyhole, Menu, Pin, Plus, X } from 'lucide-react-native';
import { CoveButton, CoveField, CoveText, Notice } from '@/components/cove-ui';
import { NotesDrawer } from '@/components/notes-drawer';
import { MobileSheet } from '@/components/mobile-sheet';
import { useWorkspaceFocus } from '@/lib/use-workspace-focus';
import { notePreview, visibleNotes } from '@/lib/notes-list';
import { setActiveDropdown } from '@/lib/dropdown-state';
import { useWorkspace } from '@/contexts/workspace';
import { colors } from '@/design/tokens';
import type { DashboardNote } from '@/lib/api';

export default function NotesScreen() {
  const { folders, notes, mutate } = useWorkspace();
  const [folder, setFolder] = useState('all');
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState('all');
  const [sort, setSort] = useState('updated');
  const [pinned, setPinned] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const { loaded, loading, error, refresh } = useWorkspace();
  const insets = useSafeAreaInsets();
  const task = useAction();
  useWorkspaceFocus();
  useEffect(() => { const show = Keyboard.addListener('keyboardDidShow', () => setKeyboardOpen(true)); const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardOpen(false)); return () => { show.remove(); hide.remove(); }; }, []);
  useFocusEffect(useCallback(() => () => { setActiveDropdown(null); setMenuOpen(false); setCreateOpen(false); }, []));
  const activeFolder = folders.find(item => item.id === folder);
  const effectiveFolder = activeFolder ? folder : 'all';
  const visible = useMemo(() => visibleNotes(notes, { folder: effectiveFolder, kind, pinned, query, sort }), [notes, effectiveFolder, kind, pinned, query, sort]);
  const folderNames = useMemo(() => new Map(folders.map(item => [item.id, item.name])), [folders]);
  function create(newKind: 'doc' | 'checklist') {
    void task.run(async () => {
      const folderId = effectiveFolder === 'all' ? folders[0]?.id : effectiveFolder;
      if (!folderId) throw new Error('Create a folder from the notes menu first.');
      const result = await mutate<{ note: DashboardNote }>('/notes', 'POST', { folderId, kind: newKind });
      setCreateOpen(false);
      router.push({ pathname: '/(app)/note/[id]', params: { id: result.note.id } });
    });
  }
  const filtered = Boolean(query.trim() || pinned || kind !== 'all' || effectiveFolder !== 'all');
  return <SafeAreaView edges={['left', 'right']} style={s.screen}>
    <View style={s.header}><Pressable accessibilityRole="button" accessibilityLabel="Open notes menu" style={s.icon} onPress={() => { Keyboard.dismiss(); setMenuOpen(true); }}><Menu size={23} color={colors.ink} /></Pressable><View style={{ flex: 1 }}><CoveText kind="heading">{pinned ? 'Pinned notes' : activeFolder?.name ?? 'Notes'}</CoveText><CoveText kind="small" color={colors.muted}>{visible.length} {visible.length === 1 ? 'item' : 'items'}{kind !== 'all' ? ` · ${kind === 'doc' ? 'Notes' : 'Checklists'}` : ''}</CoveText></View></View>
    <View style={s.search}><CoveField label="Search notes" value={query} onChangeText={setQuery} placeholder="Find a note or checklist" returnKeyType="search" onSubmitEditing={Keyboard.dismiss} rightAction={query ? { label: 'Clear search', icon: <X size={18} color={colors.muted} />, onPress: () => setQuery('') } : undefined} /></View>
    <FlatList data={loaded ? visible : []} keyExtractor={note => note.id} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" refreshing={loading} onRefresh={() => { void refresh(); }} contentContainerStyle={s.list} initialNumToRender={12} ListHeaderComponent={error ? <View style={s.message}><Notice danger message={error} /></View> : null} renderItem={({ item }) => <NoteListRow note={item} folderName={folderNames.get(item.folderId)} />} ListEmptyComponent={<View style={s.empty}>{!loaded && !error ? <><ActivityIndicator color={colors.accent} /><CoveText color={colors.muted}>Loading notes…</CoveText></> : <><FileText size={30} color={colors.subtle} /><CoveText kind="heading">{error && !loaded ? 'Notes unavailable' : filtered ? 'No matching notes' : 'Your notes start here'}</CoveText><CoveText color={colors.muted}>{error && !loaded ? 'Pull to refresh when connected.' : filtered ? 'Try another search, folder, or note type.' : 'Tap + to write a note or start a checklist.'}</CoveText>{filtered && <CoveButton secondary title="Show all notes" onPress={() => { setQuery(''); setFolder('all'); setPinned(false); setKind('all'); }} />}</>}</View>} />
    {!keyboardOpen && <Pressable accessibilityRole="button" accessibilityLabel="Create note or checklist" accessibilityState={{ disabled: !loaded || task.busy }} disabled={!loaded || task.busy} onPress={() => { task.setError(''); setCreateOpen(true); }} style={({ pressed }) => [s.fab, { right: Math.max(20, insets.right + 16) }, pressed && { opacity: 0.85 }, (!loaded || task.busy) && { opacity: 0.5 }]}><Plus size={28} color={colors.surface} /></Pressable>}
    <NotesDrawer visible={menuOpen} folder={effectiveFolder} pinned={pinned} kind={kind} sort={sort} onClose={() => setMenuOpen(false)} onFolder={setFolder} onPinned={setPinned} onKind={setKind} onSort={setSort} />
    <MobileSheet visible={createOpen} title="Create" onClose={() => { if (!task.busy) setCreateOpen(false); }}>
      <CoveText kind="small" color={colors.muted}>{folders.length ? `Save in ${activeFolder?.name ?? folders[0].name}` : 'Create a folder to keep your notes organized.'}</CoveText>
      {folders.length ? <>{(['doc', 'checklist'] as const).map(type => <Pressable key={type} accessibilityRole="button" accessibilityLabel={`Create ${type === 'doc' ? 'note' : 'checklist'}`} disabled={task.busy} style={s.createOption} onPress={() => create(type)}>{type === 'doc' ? <FileText size={24} color={colors.accent} /> : <CheckSquare2 size={24} color={colors.accent} />}<View style={{ flex: 1 }}><CoveText kind="heading">{type === 'doc' ? 'Note' : 'Checklist'}</CoveText><CoveText kind="small" color={colors.muted}>{type === 'doc' ? 'Write and format your thoughts.' : 'Make a list you can check off.'}</CoveText></View><ChevronRight size={18} color={colors.subtle} /></Pressable>)}</> : <CoveButton title="Create a folder" onPress={() => { setCreateOpen(false); setMenuOpen(true); }} />}
      {task.busy ? <ActivityIndicator color={colors.accent} /> : null}
      {task.error ? <Notice danger message={task.error} /> : null}
    </MobileSheet>
  </SafeAreaView>;
}

const NoteListRow = memo(function NoteListRow({ note, folderName }: { note: DashboardNote; folderName?: string }) {
  const preview = notePreview(note);
  return <Pressable accessibilityRole="button" accessibilityLabel={`Open ${note.title || 'Untitled'}${note.locked ? ', locked' : ''}`} onPress={() => { Keyboard.dismiss(); router.push({ pathname: '/(app)/note/[id]', params: { id: note.id } }); }} style={s.note}>
    {note.kind === 'doc' ? <FileText size={20} color={colors.muted} /> : <CheckSquare2 size={20} color={colors.muted} />}
    <View style={{ flex: 1, gap: 4 }}><View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}><CoveText kind="label" style={{ flex: 1, fontSize: 15 }}>{note.title || 'Untitled'}</CoveText>{note.pinned && <Pin size={15} color={colors.accent} />}{note.locked && <LockKeyhole size={17} color={colors.muted} />}</View>{preview ? <CoveText kind="small" color={colors.muted} numberOfLines={2}>{preview}</CoveText> : null}<CoveText kind="small" color={colors.subtle}>{folderName ? `${folderName} · ` : ''}{new Date(note.updatedAt).toLocaleDateString()}</CoveText></View>
  </Pressable>;
});

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  header: { minHeight: 72, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 8 },
  icon: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  search: { paddingHorizontal: 20, paddingBottom: 16 },
  list: { paddingHorizontal: 20, paddingBottom: 104, flexGrow: 1 },
  note: { minHeight: 92, padding: 16, marginBottom: 12, flexDirection: 'row', alignItems: 'flex-start', gap: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 14, overflow: 'hidden' },
  empty: { alignItems: 'center', paddingHorizontal: 20, paddingVertical: 40, gap: 12 },
  message: { marginBottom: 12 },
  fab: { position: 'absolute', bottom: 20, width: 56, height: 56, borderRadius: 28, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', elevation: 6, boxShadow: '0 3px 8px rgba(19,26,36,0.18)' },
  createOption: { minHeight: 76, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 16, borderBottomWidth: 1, borderColor: colors.border },
});
