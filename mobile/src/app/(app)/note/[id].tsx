import { useAction } from '@/lib/use-action';
import { confirmDelete } from '@/lib/confirm';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft, LockKeyhole, MoreHorizontal, Trash2 } from 'lucide-react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { CoveButton, CoveField, CoveText, Notice } from '@/components/cove-ui';
import { Choices, Toggle } from '@/components/page-ui';
import { NoteChecklist } from '@/components/note-checklist';
import { MobileSheet } from '@/components/mobile-sheet';
import { RichNoteEditor } from '@/components/rich-note-editor';
import { colors, fonts } from '@/design/tokens';
import { useWorkspace } from '@/contexts/workspace';
import type { DashboardNote } from '@/lib/api';

export default function NoteScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { request, mutate, folders } = useWorkspace();
  const [note, setNote] = useState<DashboardNote | null>(null);
  const [initialHtml, setInitialHtml] = useState('');
  const [access, setAccess] = useState<{ token: string; expires: number } | null>(null);
  const [passcode, setPasscode] = useState('');
  const [mode, setMode] = useState<'lock' | 'remove' | null>(null);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const generation = useRef(0);
  const task = useAction();
  const { setError } = task;
  const path = `/notes/${encodeURIComponent(id)}`;
  const load = useCallback(async () => { const stamp = generation.current; try { const result = await request<{ note: DashboardNote }>(`/notes/${encodeURIComponent(id)}`); if (stamp !== generation.current) return; setNote(result.note); setInitialHtml(result.note.html ?? ''); } catch (reason) { if (stamp === generation.current) setError(reason instanceof Error ? reason.message : 'Could not load note.'); } }, [id, request, setError]);
  useFocusEffect(useCallback(() => { void load(); return () => { generation.current++; setNote(null); setAccess(null); setPasscode(''); setInitialHtml(''); setMode(null); setOptionsOpen(false); }; }, [load]));
  useEffect(() => {
    const listener = AppState.addEventListener('change', state => { if (state !== 'active') { generation.current++; setNote(null); setInitialHtml(''); setAccess(null); setPasscode(''); setMode(null); setOptionsOpen(false); } else void load(); });
    return () => listener.remove();
  }, [load]);
  useEffect(() => { if (!access) return; const timer = setTimeout(() => { generation.current++; setAccess(null); setNote(null); setInitialHtml(''); setPasscode(''); setMode(null); setOptionsOpen(false); void load(); }, Math.max(0, access.expires - Date.now())); return () => clearTimeout(timer); }, [access, load]);
  const protectedNote = Boolean(note?.locked && !access);
  const headers = access ? { 'X-Note-Unlock': access.token } : undefined;
  async function persist() { if (!note || !note.title.trim()) throw new Error('Give this note a title.'); await mutate(path, 'PATCH', { title: note.title.trim(), folderId: note.folderId, pinned: note.pinned, ...(note.kind === 'doc' ? { html: note.html ?? '' } : { items: note.items ?? [] }) }, headers); }
  async function save() { const stamp = generation.current; await persist(); if (stamp === generation.current) router.back(); }
  const titleArea = note && <View style={s.titleArea}>
    <TextInput accessibilityLabel="Note title" placeholder="Title" placeholderTextColor={colors.subtle} value={note.title} onChangeText={title => setNote({ ...note, title })} maxLength={200} multiline editable={!task.busy} style={s.title} />
    <CoveText kind="small" color={colors.muted}>{folders.find(folder => folder.id === note.folderId)?.name ?? 'Notes'}{note.pinned ? ' · Pinned' : ''}{note.kind === 'checklist' ? ' · ' + (note.items ?? []).filter(item => item.done).length + ' of ' + (note.items ?? []).length + ' completed' : ''}</CoveText>
  </View>;
  const closeOptions = () => { if (!task.busy) { Keyboard.dismiss(); setOptionsOpen(false); setMode(null); setPasscode(''); } };
  return <SafeAreaView style={s.screen}>
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <View style={s.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back to notes" disabled={task.busy} onPress={() => { Keyboard.dismiss(); router.back(); }} style={s.icon}><ArrowLeft size={23} color={colors.ink} /></Pressable>
        <CoveText kind="label" color={colors.muted} style={{ flex: 1 }}>{note?.kind === 'checklist' ? 'Checklist' : 'Note'}</CoveText>
        {note && !protectedNote && <><Pressable accessibilityRole="button" accessibilityLabel="Save note" disabled={task.busy} style={s.save} onPress={() => { Keyboard.dismiss(); void task.run(save); }}>{task.busy ? <ActivityIndicator color={colors.accent} /> : <CoveText kind="label" color={colors.accent}>Save</CoveText>}</Pressable><Pressable accessibilityRole="button" accessibilityLabel="Note options" disabled={task.busy} onPress={() => { Keyboard.dismiss(); setOptionsOpen(true); }} style={s.icon}><MoreHorizontal size={24} color={colors.ink} /></Pressable></>}
      </View>
      {task.error && !optionsOpen && <View style={s.notice}><Notice danger message={task.error} /></View>}
      {!note ? <View style={s.empty}>{!task.error && <ActivityIndicator color={colors.accent} />}<CoveText color={colors.muted}>{task.error ? 'Could not open this note.' : 'Loading note…'}</CoveText>{task.error && <CoveButton secondary title="Try again" onPress={() => { setError(''); void load(); }} />}</View> : protectedNote ? <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.unlock}><LockKeyhole size={32} color={colors.accent} /><CoveText kind="heading">{note.title}</CoveText><CoveText color={colors.muted}>Enter its passcode to view or edit this note.</CoveText><CoveField label="Passcode" value={passcode} onChangeText={setPasscode} secureTextEntry maxLength={16} /><CoveButton title="Unlock note" loading={task.busy} onPress={() => { void task.run(async () => { const stamp = generation.current; const result = await request<{ note: DashboardNote; accessToken: string; expiresAt: number }>(path + '/access', 'POST', { passcode }); if (stamp !== generation.current) return; setNote(result.note); setInitialHtml(result.note.html ?? ''); setAccess({ token: result.accessToken, expires: result.expiresAt }); setPasscode(''); }); }} /></ScrollView> : note.kind === 'doc' ? <>{titleArea}<RichNoteEditor key={note.id + '-' + (access?.token ?? 'open')} initialHtml={initialHtml} disabled={task.busy} onChange={html => setNote(current => current ? { ...current, html } : current)} /></> : <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 32 }}>{titleArea}<NoteChecklist items={note.items ?? []} disabled={task.busy} onChange={items => setNote({ ...note, items })} /></ScrollView>}
    </KeyboardAvoidingView>
    {note && !protectedNote && <MobileSheet visible={optionsOpen} title={mode === 'lock' ? 'Protect note' : mode === 'remove' ? 'Remove protection' : 'Note options'} onClose={closeOptions}>
      {!mode ? <>
        <Choices label="Folder" value={note.folderId} options={folders} disabled={task.busy} onChange={folderId => setNote({ ...note, folderId })} />
        <Toggle label="Pinned" value={note.pinned} onChange={pinned => { if (!task.busy) setNote({ ...note, pinned }); }} />
        <CoveText kind="small" color={colors.muted}>Use Save in the editor to apply changes.</CoveText>
        <Pressable accessibilityRole="button" accessibilityLabel={note.locked ? 'Remove protection' : 'Protect with passcode'} disabled={task.busy} style={s.option} onPress={() => { setMode(note.locked ? 'remove' : 'lock'); setPasscode(''); }}><LockKeyhole size={21} color={colors.muted} /><CoveText kind="label">{note.locked ? 'Remove protection' : 'Protect with passcode'}</CoveText></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Delete note" disabled={task.busy} style={s.option} onPress={() => confirmDelete('Delete note?', 'This note will be permanently removed.', () => { void task.run(async () => { const stamp = generation.current; await mutate(path, 'DELETE', undefined, headers); if (stamp !== generation.current) return; setOptionsOpen(false); router.back(); }); })}><Trash2 size={21} color={colors.danger} /><CoveText kind="label" color={colors.danger}>Delete note</CoveText></Pressable>
      </> : <>
        <CoveText color={colors.muted}>{mode === 'lock' ? 'Save this note and protect its contents with a passcode.' : 'Enter the current passcode to remove protection.'}</CoveText>
        <CoveField label={mode === 'lock' ? 'New passcode (4–16 characters)' : 'Current passcode'} secureTextEntry value={passcode} onChangeText={setPasscode} maxLength={16} editable={!task.busy} />
        <CoveButton title={mode === 'lock' ? 'Save and protect' : 'Save and remove protection'} loading={task.busy} onPress={() => { void task.run(async () => { if (passcode.length < 4) throw new Error('Use at least four characters.'); const stamp = generation.current; await persist(); if (stamp !== generation.current) return; const result = await mutate<{ note: DashboardNote }>(path + '/' + (mode === 'lock' ? 'lock' : 'remove-lock'), 'POST', { passcode }, headers); if (stamp !== generation.current) return; setNote(result.note); setInitialHtml(result.note.html ?? ''); setAccess(null); setMode(null); setPasscode(''); setOptionsOpen(false); }); }} />
        <CoveButton secondary title="Cancel" disabled={task.busy} onPress={() => { setMode(null); setPasscode(''); }} />
      </>}
      {task.error && <Notice danger message={task.error} />}
    </MobileSheet>}
  </SafeAreaView>;
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  header: { minHeight: 56, paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', gap: 4, borderBottomWidth: 1, borderColor: colors.border },
  icon: { width: 48, height: 48, justifyContent: 'center', alignItems: 'center' },
  save: { minWidth: 56, minHeight: 48, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 8 },
  titleArea: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 12, gap: 4 },
  title: { color: colors.ink, fontFamily: fonts.semibold, fontSize: 24, lineHeight: 34, padding: 0, minHeight: 40, textAlignVertical: 'top' },
  notice: { paddingHorizontal: 20, paddingVertical: 8 },
  empty: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12, padding: 24 },
  unlock: { padding: 24, gap: 16 },
  option: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 8, borderTopWidth: 1, borderColor: colors.border },
});
