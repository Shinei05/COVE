const resourceNames: Record<string, string> = {
  calendars: 'Calendar', events: 'Event', boards: 'Board', cards: 'Card',
  noteFolders: 'Note folder', notes: 'Note', bookmarkGroups: 'Bookmark group',
  bookmarks: 'Bookmark', shelves: 'Library shelf', documents: 'Document',
};

export function workspaceMutationNotice(key: string): string {
  const [kind, resource] = key.split(':');
  const name = resourceNames[resource];
  if (name && kind === 'create') return `${name} created`;
  if (name && kind === 'save') return `${name} saved`;
  if (name && kind === 'delete') return `${name} deleted`;
  if (kind === 'board') {
    const [, method, , target] = key.split(':');
    const item = target.startsWith('labels') ? 'Label' : target.startsWith('columns') ? 'Column' : 'Board';
    return `${item} ${method === 'POST' ? 'created' : method === 'DELETE' ? 'deleted' : 'saved'}`;
  }
  if (kind === 'calendar') return 'Calendar visibility saved';
  if (kind === 'move') return 'Card moved';
  if (kind === 'link') return resource === 'add' ? 'Card linked to calendar' : 'Card unlinked from calendar';
  if (kind === 'protect') return 'Note security saved';
  if (kind === 'documents') return 'Document details saved';
  return 'Changes saved';
}
