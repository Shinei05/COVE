import { useAction } from '@/lib/use-action';
import { confirmDelete } from '@/lib/confirm';
import { useState } from 'react';
import { View } from 'react-native';
import { FileText, UploadCloud } from 'lucide-react-native';
import { CoveButton, CoveField, CoveText, Notice, Section } from '@/components/cove-ui';
import { Choices, GroupPanel, IconAction, Toggle, WorkspacePage } from '@/components/page-ui';
import { useWorkspace } from '@/contexts/workspace';
import { colors } from '@/design/tokens';
import { formatBytes, pickFiles, shareFile } from '@/lib/files';
import type { LibraryDocument } from '@/lib/api';

export default function LibraryScreen() {
  const { shelves, documents, mutate, temporaryFiles, setTemporaryFiles } = useWorkspace();
  const [shelf, setShelf] = useState('all');
  const [uploadShelf, setUploadShelf] = useState('');
  const [query, setQuery] = useState('');
  const [starred, setStarred] = useState(false);
  const [editing, setEditing] = useState<LibraryDocument | null>(null);
  const [name, setName] = useState('');
  const task = useAction();
  const target = shelf === 'all' ? (shelves.find(item => item.id === uploadShelf)?.id ?? shelves[0]?.id ?? '') : shelf;
  const visible = documents.filter(item => (shelf === 'all' || item.shelfId === shelf) && (!starred || item.starred) && item.name.toLowerCase().includes(query.toLowerCase()));
  return <WorkspacePage title="Library" subtitle={`${documents.length} documents · ${shelves.length} shelves · ${formatBytes(documents.reduce((sum, item) => sum + item.size, 0))}`}>
    <GroupPanel title="Shelves" groups={shelves} selected={shelf} onSelect={setShelf} endpoint="/shelves" count={id => documents.filter(item => id === 'all' || item.shelfId === id).length} deleteMessage="This shelf and its document records will be deleted." />
    <Section style={{ borderStyle: 'dashed', backgroundColor: colors.surfaceAlt }}><UploadCloud size={24} color={colors.muted} /><CoveText kind="label">Add documents to {shelves.find(item => item.id === target)?.name ?? 'a shelf'}</CoveText><CoveText kind="small" color={colors.muted}>PDF, DOCX, XLSX, PPTX, CSV, images and archives. File previews are temporary until storage is configured. File details sync; the file stays on this device for this session.</CoveText>
      {shelf === 'all' && <Choices label="Upload shelf" value={target} options={shelves} onChange={setUploadShelf} />}
      <CoveButton secondary title="Browse files" disabled={!target} loading={task.busy} onPress={() => { void task.run(async () => {
        const files = await pickFiles();
        for (const file of files) {
          const result = await mutate<{ document: LibraryDocument }>('/documents', 'POST', { shelfId: target, name: file.name, ext: file.ext, size: file.size, uploadedAt: new Date().toISOString(), url: '' });
          setTemporaryFiles(`document:${result.document.id}`, [file]);
        }
      }); }} />
    </Section>
    {task.error && <Notice danger message={task.error} />}
    <CoveField label="Search documents" value={query} onChangeText={setQuery} placeholder="Find a document" />
    <Toggle label="Starred only" value={starred} onChange={setStarred} />
    {editing && <Section><CoveField label="Document name" value={name} onChangeText={setName} maxLength={300} /><CoveButton title="Save name" loading={task.busy} disabled={!name.trim()} onPress={() => { void task.run(async () => { await mutate(`/documents/${encodeURIComponent(editing.id)}`, 'PATCH', { name: name.trim() }); setEditing(null); }); }} /><CoveButton secondary title="Cancel" onPress={() => setEditing(null)} /></Section>}
    {visible.map(item => <Section key={item.id}><View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}><FileText size={22} color={colors.accent} /><View style={{ flex: 1 }}><CoveText kind="label">{item.name}</CoveText><CoveText kind="small" color={colors.muted}>{item.ext.toUpperCase()} · {formatBytes(item.size)} · {shelves.find(group => group.id === item.shelfId)?.name}</CoveText></View><IconAction edit label={`Rename ${item.name}`} onPress={() => { setEditing(item); setName(item.name); }} /><IconAction danger label={`Delete ${item.name}`} onPress={() => confirmDelete('Delete document?', 'The document record will be removed.', () => { void task.run(async () => { await mutate(`/documents/${encodeURIComponent(item.id)}`, 'DELETE'); }); })} /></View>
      <Toggle label="Starred" value={item.starred} onChange={value => { void task.run(async () => { await mutate(`/documents/${encodeURIComponent(item.id)}`, 'PATCH', { starred: value }); }); }} />
      <CoveButton secondary title="Download / share file" onPress={() => { void task.run(() => shareFile(temporaryFiles[`document:${item.id}`]?.[0]?.uri, item.url)); }} />
    </Section>)}
    {!visible.length && <Section><CoveText color={colors.muted}>{query || starred ? 'No matching documents.' : 'Your library is empty. Add a shelf and choose your first file.'}</CoveText></Section>}
  </WorkspacePage>;
}
