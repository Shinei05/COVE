import { confirmDelete } from '@/lib/confirm';
import { useState } from 'react';
import { router } from 'expo-router';
import { useWorkspaceFocus } from '@/lib/use-workspace-focus';
import { Pressable, View } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { CoveButton, CoveField, CoveText, Notice, Screen, Section } from '@/components/cove-ui';
import { PageTop, localDay } from '@/components/task-ui';
import { useWorkspace } from '@/contexts/workspace';
import { colors } from '@/design/tokens';
import type { Card } from '@/lib/api';
import type { Checklist } from '@/lib/api';
import { Choices, FormScreen, IconAction, MultiChoices } from './page-ui';
import { ChecklistEditor } from './checklist-editor';
import { newItemId } from '@/lib/ids';
import { pickFiles, shareFile, type TemporaryFile } from '@/lib/files';
import { useSession } from '@/contexts/session';

export function CardEditor({ cardId, boardId, initialColumnId }: { cardId?: string; boardId?: string; initialColumnId?: string }) {
  const { boards, cards, loaded, updateCard, moveCard, error } = useWorkspace();
  useWorkspaceFocus();
  const card = cardId ? cards.find((item) => item.id === cardId) : undefined;
  const board = boards.find((item) => item.id === (card?.boardId ?? boardId));
  if (!loaded && !error) return <Screen><PageTop title="Card" back /><CoveText color={colors.muted}>Loading card…</CoveText></Screen>;
  if (cardId && !card) return <Screen><PageTop title="Card unavailable" back /><Notice message={error ?? 'This card could not be found. Refresh the board and try again.'} danger /></Screen>;
  if (!board) return <Screen><PageTop title="Card" back /><Notice message={error ?? 'The board could not be loaded. Go back and refresh.'} danger /></Screen>;
  return <CardForm key={card?.id ?? `new-${board.id}`} card={card} board={board} initialColumnId={initialColumnId} updateCard={updateCard} moveCard={moveCard} />;
}

type Board = NonNullable<ReturnType<typeof useWorkspace>['boards'][number]>;
function CardForm({ card, board, initialColumnId, updateCard, moveCard }: {
  card?: Card;
  board: Board;
  initialColumnId?: string;
  updateCard: ReturnType<typeof useWorkspace>['updateCard'];
  moveCard: ReturnType<typeof useWorkspace>['moveCard'];
}) {
  const [title, setTitle] = useState(card?.title ?? '');
  const [description, setDescription] = useState(card?.description ?? '');
  const [dueDate, setDueDate] = useState<string | null>(card?.dueDate ?? null);
  const [columnId, setColumnId] = useState(card?.columnId ?? initialColumnId ?? board.columns[0]?.id ?? '');
  const [completed, setCompleted] = useState(card?.completed ?? false);
  const [dateOpen, setDateOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { mutate, calendars, temporaryFiles, setTemporaryFiles } = useWorkspace();
  const { user } = useSession();
  const [labelIds, setLabelIds] = useState(card?.labelIds ?? []);
  const [color, setColor] = useState(card?.color ?? '');
  const [checklists, setChecklists] = useState<Checklist[]>(card?.checklists ?? []);
  const [attachments, setAttachments] = useState<TemporaryFile[]>(card ? temporaryFiles[`card:${card.id}`] ?? [] : []);
  const [linkedCalendar, setLinkedCalendar] = useState(calendars[0]?.id ?? '');
  const [createdId, setCreatedId] = useState<string | null>(null);
  const currentId = card?.id ?? createdId;
  async function extraAction(work: () => Promise<void>) { if (busy) return; setBusy(true); setError(''); try { await work(); } catch (reason) { setError(reason instanceof Error ? reason.message : 'The action failed. Try again.'); } finally { setBusy(false); } }

  async function save() {
    if (!title.trim()) { setError('Give this card a title.'); return; }
    setBusy(true);
    setError('');
    let detailsSaved = false;
    try {
      if (color && !/^#[\da-f]{6}$/i.test(color)) throw new Error('Use a six-digit hex card color or leave it empty.');
      const cleanedChecklists = checklists.map(list => ({ ...list, title: list.title.trim(), items: list.items.map(item => ({ ...item, text: item.text.trim() })) }));
      if (cleanedChecklists.some(list => !list.title || list.items.some(item => !item.text))) throw new Error('Give each checklist and item a name, or remove empty items.');
      const patch = { title: title.trim(), description: description.trim(), dueDate, completed, labelIds, color: color || null, checklists: cleanedChecklists };
      if (currentId) {
        await updateCard(currentId, patch);
        detailsSaved = true;
        if (columnId !== (card?.columnId ?? initialColumnId ?? board.columns[0]?.id)) await moveCard(currentId, columnId);
        setTemporaryFiles(`card:${currentId}`, attachments);
      } else {
        const { checklists: lists, ...fields } = patch;
        const result = await mutate<{ card: Card }>('/cards', 'POST', { boardId: board.id, columnId, ...fields });
        setCreatedId(result.card.id);
        detailsSaved = true;
        if (lists.length) await updateCard(result.card.id, { checklists: lists });
        setTemporaryFiles(`card:${result.card.id}`, attachments);
      }
      router.back();
    } catch (reason) { setError(`${detailsSaved ? 'Some card changes were saved. You can retry the remaining changes. ' : ''}${reason instanceof Error ? reason.message : 'Card could not be saved. Try again.'}`); }
    finally { setBusy(false); }
  }

  const selectedDate = dueDate ? new Date(`${dueDate}T12:00:00`) : new Date();
  return <FormScreen>
    <PageTop title={card ? 'Edit card' : 'New card'} subtitle={board.name} back />
    <Section style={{ gap: 17 }}>
      <CoveField label="Title" value={title} onChangeText={setTitle} placeholder="What needs doing?" maxLength={200} />
      <CoveField label="Description" value={description} onChangeText={setDescription} placeholder="Add details if useful" multiline maxLength={5000} />
      <CoveField label="Card color (optional #RRGGBB)" value={color} onChangeText={setColor} maxLength={7} />
      <MultiChoices label="Labels" values={labelIds} options={board.labels} onChange={setLabelIds} disabled={busy} />
      <Choices label="Column" value={columnId} options={board.columns.map(column => ({ id: column.id, name: column.title }))} onChange={setColumnId} disabled={busy} />
      <View style={{ gap: 8 }}>
        <CoveText kind="label">Due date</CoveText>
        <CoveButton secondary title={dueDate ? `Due ${dueDate}` : 'Choose a date'} onPress={() => setDateOpen(true)} />
        {dueDate ? <Pressable accessibilityRole="button" onPress={() => setDueDate(null)} style={{ minHeight: 34, justifyContent: 'center', alignSelf: 'flex-start' }}><CoveText kind="small" color={colors.accent}>Remove due date</CoveText></Pressable> : null}
        {dateOpen ? <DateTimePicker value={selectedDate} mode="date" minimumDate={undefined} onChange={(_event, date) => { setDateOpen(false); if (date) setDueDate(localDay(date)); }} /> : null}
      </View>
      {card ? <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: completed }} onPress={() => setCompleted(!completed)} style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 11 }}><View style={{ width: 22, height: 22, borderRadius: 6, borderWidth: 1, borderColor: completed ? colors.accent : colors.borderStrong, backgroundColor: completed ? colors.accent : colors.surface, alignItems: 'center', justifyContent: 'center' }}><CoveText color={colors.surface}>{completed ? '✓' : ''}</CoveText></View><CoveText kind="label">Mark as done</CoveText></Pressable> : null}
    </Section>
    <Section><CoveText kind="heading">Checklists</CoveText>{checklists.map(list => <View key={list.id} style={{ gap: 12 }}><CoveField label="Checklist title" value={list.title} onChangeText={value => setChecklists(checklists.map(item => item.id === list.id ? { ...item, title: value } : item))} maxLength={100} /><ChecklistEditor items={list.items} onChange={items => setChecklists(checklists.map(item => item.id === list.id ? { ...item, items } : item))} /><IconAction danger label={`Remove ${list.title}`} onPress={() => setChecklists(checklists.filter(item => item.id !== list.id))} /></View>)}<CoveButton secondary title="Add checklist" disabled={checklists.length >= 20} onPress={() => setChecklists([...checklists, { id: newItemId(), title: 'Checklist', items: [] }])} /></Section>
    <Section><CoveText kind="heading">Attachments</CoveText><CoveText kind="small" color={colors.muted}>Attachments remain on this device during this login session after saving. They do not sync to the web.</CoveText>{attachments.map((file, index) => <View key={`${file.uri}-${index}`} style={{ gap: 7 }}><CoveText>{file.name}</CoveText><CoveButton secondary title="Open / share" onPress={() => { void extraAction(() => shareFile(file.uri)); }} /><IconAction danger label={`Remove ${file.name}`} onPress={() => setAttachments(attachments.filter((_, itemIndex) => itemIndex !== index))} /></View>)}<CoveButton secondary title="Choose files" disabled={busy} onPress={() => { void extraAction(async () => setAttachments([...attachments, ...await pickFiles()])); }} /></Section>
    {card && <Section><CoveText kind="heading">Calendar event</CoveText>{card.linkedEventId ? <><CoveButton secondary title="Open linked event" onPress={() => { if (card.linkedEventId) router.push({ pathname: '/(app)/event/[id]', params: { id: card.linkedEventId } }); }} /><CoveButton secondary title="Unlink event" disabled={busy} onPress={() => { void extraAction(async () => { await mutate(`/cards/${encodeURIComponent(card.id)}/link-event`, 'DELETE'); }); }} /></> : <><Choices label="Calendar" value={linkedCalendar} options={calendars} onChange={setLinkedCalendar} /><CoveButton secondary title="Create linked event" disabled={busy || !linkedCalendar} onPress={() => { void extraAction(async () => { await mutate(`/cards/${encodeURIComponent(card.id)}/link-event`, 'POST', { calendarId: linkedCalendar, timeZone: user?.timeZone ?? 'UTC' }); }); }} /></>}</Section>}
    {error ? <Notice message={error} danger /> : null}
    <CoveButton title={card ? 'Save card' : 'Create card'} loading={busy} onPress={() => { void save(); }} />
    {card && <CoveButton secondary title="Delete card" disabled={busy} onPress={() => confirmDelete('Delete card?', 'The card will be removed. Linked calendar events will be kept.', () => { void extraAction(async () => { await mutate(`/cards/${encodeURIComponent(card.id)}`, 'DELETE'); router.back(); }); })} />}
  </FormScreen>;
}
