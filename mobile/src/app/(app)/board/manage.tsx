import { useAction } from '@/lib/use-action';
import { confirmDelete } from '@/lib/confirm';
import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { CoveButton, CoveField, CoveText, Notice, Section } from '@/components/cove-ui';
import { FormScreen, IconAction, Toggle } from '@/components/page-ui';
import { PageTop } from '@/components/task-ui';
import { useWorkspace } from '@/contexts/workspace';
import type { Board } from '@/lib/api';

export default function BoardManagementScreen() {
  const { boardId } = useLocalSearchParams<{ boardId?: string }>();
  const { boards, mutate } = useWorkspace();
  const board = boards.find(item => item.id === boardId);
  const [name, setName] = useState(board?.name ?? '');
  const [description, setDescription] = useState(board?.description ?? '');
  const [starred, setStarred] = useState(board?.starred ?? false);
  const [column, setColumn] = useState<string | null>(null);
  const [columnName, setColumnName] = useState('');
  const [label, setLabel] = useState('');
  const [color, setColor] = useState('#2563c9');
  const [labelId, setLabelId] = useState<string | null>(null);
  const task = useAction();
  const path = `/boards/${encodeURIComponent(boardId ?? '')}`;
  return <FormScreen><PageTop back title={boardId ? 'Board settings' : 'New board'} />
    {boardId && !board ? <Notice danger message="This board no longer exists. Go back and refresh." /> : <><Section><CoveField label="Board name" value={name} onChangeText={setName} maxLength={80} /><CoveField label="Description" value={description} onChangeText={setDescription} multiline maxLength={300} /><Toggle label="Starred" value={starred} onChange={setStarred} /><CoveButton title="Save board" loading={task.busy} onPress={() => { void task.run(async () => { if (!name.trim()) throw new Error('Give your board a name.'); const result = await mutate<{ board: Board }>(board ? path : '/boards', board ? 'PATCH' : 'POST', { name: name.trim(), description, ...(board ? { starred } : {}) }); if (!board && starred) await mutate(`/boards/${encodeURIComponent(result.board.id)}`, 'PATCH', { starred }); router.back(); }); }} /></Section>
      {board && <><Section><CoveText kind="heading">Columns</CoveText>{board.columns.map(item => <View key={item.id} style={{ flexDirection: 'row', alignItems: 'center' }}><CoveText style={{ flex: 1 }}>{item.title}</CoveText><IconAction edit label={`Rename ${item.title}`} onPress={() => { setColumn(item.id); setColumnName(item.title); }} /><IconAction danger label={`Delete ${item.title}`} onPress={() => confirmDelete('Delete column?', 'Cards in this column will be deleted. Linked calendar events will be kept.', () => { void task.run(async () => { await mutate(`${path}/columns/${encodeURIComponent(item.id)}`, 'DELETE'); }); })} /></View>)}
        {column ? <><CoveField label="Column name" value={columnName} onChangeText={setColumnName} maxLength={60} /><CoveButton title="Save column" loading={task.busy} onPress={() => { void task.run(async () => { if (!columnName.trim()) throw new Error('Enter a column name.'); await mutate(column === 'new' ? `${path}/columns` : `${path}/columns/${encodeURIComponent(column)}`, column === 'new' ? 'POST' : 'PATCH', { title: columnName.trim() }); setColumn(null); }); }} /><CoveButton secondary title="Cancel" onPress={() => setColumn(null)} /></> : <CoveButton secondary title="Add column" onPress={() => { setColumn('new'); setColumnName(''); }} />}
      </Section>
      <Section><CoveText kind="heading">Labels</CoveText>{board.labels.map(item => <View key={item.id} style={{ flexDirection: 'row', alignItems: 'center' }}><CoveText style={{ flex: 1 }} color={item.color}>{item.name}</CoveText><IconAction edit label={`Edit ${item.name}`} onPress={() => { setLabelId(item.id); setLabel(item.name); setColor(item.color); }} /><IconAction danger label={`Delete ${item.name}`} onPress={() => confirmDelete('Delete label?', 'This label will also be removed from cards on this board.', () => { void task.run(async () => { await mutate(`${path}/labels/${encodeURIComponent(item.id)}`, 'DELETE'); }); })} /></View>)}<CoveField label={labelId ? 'Label name' : 'New label'} value={label} onChangeText={setLabel} maxLength={40} /><CoveField label="Color (#RRGGBB)" value={color} onChangeText={setColor} maxLength={7} /><CoveButton secondary title={labelId ? 'Save label' : 'Add label'} loading={task.busy} onPress={() => { void task.run(async () => { if (!label.trim() || !/^#[\da-f]{6}$/i.test(color)) throw new Error('Enter a label name and a six-digit hex color.'); await mutate(labelId ? `${path}/labels/${encodeURIComponent(labelId)}` : `${path}/labels`, labelId ? 'PATCH' : 'POST', { name: label.trim(), color }); setLabel(''); setLabelId(null); }); }} />{labelId && <CoveButton secondary title="Cancel label edit" onPress={() => { setLabelId(null); setLabel(''); }} />}</Section>
      <CoveButton secondary title="Delete board" disabled={task.busy} onPress={() => confirmDelete('Delete board?', 'The board and all its cards will be deleted. Linked calendar events will be kept.', () => { void task.run(async () => { await mutate(path, 'DELETE'); router.replace('/(app)/(tabs)/boards'); }); })} />
      </>}
    </>}{task.error && <Notice danger message={task.error} />}
  </FormScreen>;
}
