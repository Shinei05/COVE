import { useAction } from '@/lib/use-action';
import { confirmDelete } from '@/lib/confirm';
import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { CoveButton, CoveField, Notice, Section } from './cove-ui';
import { Choices, FormScreen } from './page-ui';
import { PageTop } from './task-ui';
import { useWorkspace } from '@/contexts/workspace';
import { openWebLink } from '@/lib/urls';

export function BookmarkEditor() {
  const { id, groupId: initialGroup } = useLocalSearchParams<{ id?: string; groupId?: string }>();
  const { bookmarks, groups, mutate } = useWorkspace();
  const item = bookmarks.find(bookmark => bookmark.id === id);
  const [title, setTitle] = useState(item?.title ?? '');
  const [url, setUrl] = useState(item?.url ?? '');
  const [note, setNote] = useState(item?.note ?? '');
  const [groupId, setGroupId] = useState(item?.groupId ?? initialGroup ?? groups[0]?.id ?? '');
  const task = useAction();
  const unavailable = Boolean(id && !item);
  return <FormScreen><PageTop back title={id ? 'Edit bookmark' : 'Add bookmark'} />
    {unavailable ? <Notice danger message="This bookmark no longer exists. Go back and refresh." /> : <><Section>
      <CoveField label="URL" value={url} onChangeText={setUrl} autoCapitalize="none" keyboardType="url" placeholder="https://" maxLength={2000} />
      <CoveField label="Title" value={title} onChangeText={setTitle} maxLength={300} />
      <Choices label="Group" value={groupId} options={groups} onChange={setGroupId} />
      <CoveField label="Note" value={note} onChangeText={setNote} multiline maxLength={1000} />
    </Section>
    <CoveButton title="Save bookmark" loading={task.busy} onPress={() => { void task.run(async () => {
      let parsed: URL; try { parsed = new URL(url.trim()); } catch { throw new Error('Enter a valid web address beginning with https://.'); }
      if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('Use an HTTP or HTTPS web address.');
      if (!title.trim() || !groupId) throw new Error('Add a title and choose a group.');
      await mutate(item ? `/bookmarks/${encodeURIComponent(item.id)}` : '/bookmarks', item ? 'PATCH' : 'POST', { groupId, title: title.trim(), url: parsed.href, note: note.trim(), customTitle: true, ...(item ? {} : { addedAt: new Date().toISOString() }) }); router.back();
    }); }} />
    {item && <><CoveButton secondary title="Open link" onPress={() => { void task.run(() => openWebLink(url)); }} /><CoveButton secondary title="Delete bookmark" disabled={task.busy} onPress={() => confirmDelete('Delete bookmark?', 'This saved link will be removed.', () => { void task.run(async () => { await mutate(`/bookmarks/${encodeURIComponent(item.id)}`, 'DELETE'); router.back(); }); })} /></>}
    </>}
    {task.error && <Notice danger message={task.error} />}
  </FormScreen>;
}
