import type { DashboardNote } from './api';

export function notePreview(note: DashboardNote) {
  if (note.locked) return 'Protected note';
  if (note.kind === 'checklist') return (note.items ?? []).map(item => item.text).join(' · ');
  return (note.html ?? '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
}

export function visibleNotes(notes: DashboardNote[], { folder, kind, pinned, query, sort }: { folder: string; kind: string; pinned: boolean; query: string; sort: string }) {
  const search = query.trim().toLocaleLowerCase();
  return notes.filter(note => (folder === 'all' || note.folderId === folder) && (kind === 'all' || note.kind === kind) && (!pinned || note.pinned) && `${note.title} ${note.locked ? '' : notePreview(note)}`.toLocaleLowerCase().includes(search))
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || (sort === 'title' ? a.title.localeCompare(b.title) : b.updatedAt.localeCompare(a.updatedAt)) || a.id.localeCompare(b.id));
}
