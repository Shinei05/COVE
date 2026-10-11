import { useState } from 'react';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { Bookmark as BookmarkIcon, ExternalLink } from 'lucide-react-native';
import { CoveButton, CoveField, CoveText, Section } from '@/components/cove-ui';
import { GroupPanel, WorkspacePage } from '@/components/page-ui';
import { useWorkspace } from '@/contexts/workspace';
import { colors } from '@/design/tokens';

export default function BookmarksScreen() {
  const { groups, bookmarks } = useWorkspace();
  const [group, setGroup] = useState('all');
  const [query, setQuery] = useState('');
  const visible = bookmarks.filter(item => (group === 'all' || item.groupId === group) && `${item.title} ${item.url} ${item.note}`.toLowerCase().includes(query.toLowerCase()));
  return <WorkspacePage title="Bookmarks" subtitle="Every link worth keeping, in groups that make sense to you.">
    <GroupPanel title="Groups" groups={groups} selected={group} onSelect={setGroup} endpoint="/bookmark-groups" count={id => bookmarks.filter(item => id === 'all' || item.groupId === id).length} deleteMessage="This group and all its bookmarks will be deleted." />
    <CoveButton title="Add bookmark" onPress={() => router.push({ pathname: '/(app)/bookmark/new', params: { groupId: group === 'all' ? groups[0]?.id : group } })} />
    <CoveField label="Search links" placeholder="Search by title, URL or note" value={query} onChangeText={setQuery} />
    {groups.filter(item => group === 'all' || item.id === group).map(item => {
      const links = visible.filter(link => link.groupId === item.id);
      return links.length ? <Section key={item.id}><CoveText kind="heading">{item.name} · {links.length}</CoveText>{links.map(link => <Pressable key={link.id} accessibilityRole="button" accessibilityLabel={`Edit ${link.title}`} onPress={() => router.push({ pathname: '/(app)/bookmark/[id]', params: { id: link.id } })} style={{ minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: 1, borderColor: colors.border, paddingVertical: 12 }}><BookmarkIcon size={18} color={colors.muted} /><View style={{ flex: 1 }}><CoveText kind="label">{link.title}</CoveText><CoveText kind="small" color={colors.muted}>{link.url}</CoveText>{link.note ? <CoveText kind="small" color={colors.muted}>{link.note}</CoveText> : null}</View><ExternalLink size={16} color={colors.subtle} /></Pressable>)}</Section> : null;
    })}
    {!visible.length && <Section><CoveText color={colors.muted}>{query ? 'No matching links.' : 'No bookmarks yet. Save your first link.'}</CoveText></Section>}
  </WorkspacePage>;
}
