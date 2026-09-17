import React, { useMemo, useState } from 'react';
import { BookmarkIcon, FolderIcon, LayersIcon, PlusIcon, Trash2Icon } from 'lucide-react';
import { useWorkspace } from '../contexts/WorkspaceContext';
import { PageHeader } from '../components/layout/PageHeader';
import { AddBookmarkForm } from '../components/bookmarks/AddBookmarkForm';
import { BookmarkRow } from '../components/bookmarks/BookmarkRow';
import { Panel } from '../components/ui/Panel';
import { Menu } from '../components/ui/Menu';
import { EmptyState } from '../components/ui/EmptyState';
import { PromptDialog } from '../components/ui/PromptDialog';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { cn } from '../utils/cn';

export function BookmarksPage() {
  const {
    bookmarkGroups,
    bookmarks,
    createBookmarkGroup,
    deleteBookmarkGroup,
    addBookmark,
    updateBookmark,
    deleteBookmark
  } = useWorkspace();

  const [group, setGroup] = useState('all');
  const [addingGroup, setAddingGroup] = useState(false);
  const [deletingGroup, setDeletingGroup] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  const sections = useMemo(() => {
    const wanted = group === 'all' ? bookmarkGroups : bookmarkGroups.filter((g) => g.id === group);
    return wanted.map((g) => ({
      group: g,
      items: bookmarks.
      filter((b) => b.groupId === g.id).
      sort((a, b) => b.addedAt.localeCompare(a.addedAt))
    }));
  }, [bookmarkGroups, bookmarks, group]);

  const editingBookmark = bookmarks.find((b) => b.id === editing);
  const rowClasses = (active: boolean) =>
  cn(
    'flex w-full items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-[13px] transition-colors duration-150 ease-out',
    active ?
    'border-line bg-surface font-medium text-ink shadow-soft' :
    'border-transparent text-ink-muted hover:bg-surface hover:text-ink'
  );

  return (
    <div className="mx-auto w-full max-w-[1200px]">
      <PageHeader
        title="Bookmarks"
        description="Every link worth keeping, in groups that make sense to you." />
      

      <div className="grid gap-4 lg:grid-cols-[196px_minmax(0,1fr)]">
        <div className="rounded-xl border border-line bg-surface-alt p-2.5">
          <div className="flex items-center justify-between px-1.5 pb-1.5">
            <h2 className="text-[11px] font-semibold uppercase tracking-wide text-ink-subtle">Groups</h2>
            <button
              type="button"
              onClick={() => setAddingGroup(true)}
              aria-label="Add group"
              className="grid h-6 w-6 place-items-center rounded-md text-ink-subtle transition-colors duration-150 ease-out hover:bg-sunken hover:text-ink">
              
              <PlusIcon className="h-3.5 w-3.5" />
            </button>
          </div>
          <ul className="flex flex-col gap-0.5">
            <li>
              <button type="button" onClick={() => setGroup('all')} className={rowClasses(group === 'all')}>
                <LayersIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="flex-1 truncate">All links</span>
                <span className="text-[11px] tabular-nums text-ink-subtle">{bookmarks.length}</span>
              </button>
            </li>
            {bookmarkGroups.map((item) =>
            <li key={item.id} className="flex items-center gap-1">
                <button
                type="button"
                onClick={() => setGroup(item.id)}
                className={rowClasses(group === item.id)}>
                
                  <FolderIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="flex-1 truncate">{item.name}</span>
                  <span className="text-[11px] tabular-nums text-ink-subtle">
                    {bookmarks.filter((b) => b.groupId === item.id).length}
                  </span>
                </button>
                <Menu
                label={`${item.name} options`}
                className="shrink-0"
                items={[
                {
                  label: 'Delete group',
                  icon: Trash2Icon,
                  onSelect: () => setDeletingGroup(item.id),
                  destructive: true
                }]
                } />
              
              </li>
            )}
          </ul>
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          <AddBookmarkForm
            groups={bookmarkGroups}
            defaultGroupId={group === 'all' ? bookmarkGroups[0]?.id ?? '' : group}
            onSave={(groupId, url, title, favicon) => {
              addBookmark(groupId, url, { title, favicon });
              setGroup(groupId);
            }} />
          

          {bookmarks.length === 0 ?
          <EmptyState
            icon={BookmarkIcon}
            title="No links saved yet"
            body="Paste a URL above and Cove will pull in the icon and title for you." /> :


          sections.map(({ group: section, items }) =>
          <Panel key={section.id} padded={false}>
                <div className="flex items-center justify-between px-4 py-3 sm:px-5">
                  <h2 className="text-[13.5px] font-semibold text-ink">{section.name}</h2>
                  <span className="text-[11.5px] text-ink-subtle">
                    {items.length} {items.length === 1 ? 'link' : 'links'}
                  </span>
                </div>
                {items.length === 0 ?
            <p className="border-t border-line px-4 py-4 text-[12.5px] text-ink-muted sm:px-5">
                    Nothing in this group yet.
                  </p> :

            <ul className="divide-y divide-line border-t border-line">
                    {items.map((bookmark) =>
              <BookmarkRow
                key={bookmark.id}
                bookmark={bookmark}
                groups={bookmarkGroups}
                onEdit={() => setEditing(bookmark.id)}
                onResetTitle={() =>
                updateBookmark(bookmark.id, {
                  title: bookmark.autoTitle,
                  customTitle: false
                })
                }
                onMove={(groupId) => updateBookmark(bookmark.id, { groupId })}
                onDelete={() => setDeleting(bookmark.id)} />

              )}
                  </ul>
            }
              </Panel>
          )
          }
        </div>
      </div>

      <PromptDialog
        open={addingGroup}
        title="New group"
        label="Group name"
        placeholder="e.g. Recipes"
        submitLabel="Create group"
        onClose={() => setAddingGroup(false)}
        onSubmit={(name) => {
          const created = createBookmarkGroup(name);
          setGroup(created.id);
        }} />
      

      <PromptDialog
        open={Boolean(editingBookmark)}
        title="Edit link"
        label="Title"
        description={editingBookmark ? `Fetched title: ${editingBookmark.autoTitle}` : undefined}
        secondaryLabel="Note"
        initialValue={editingBookmark?.title ?? ''}
        initialSecondary={editingBookmark?.note ?? ''}
        onClose={() => setEditing(null)}
        onSubmit={(title, note) => {
          if (!editingBookmark) return;
          updateBookmark(editingBookmark.id, {
            title,
            note,
            customTitle: title !== editingBookmark.autoTitle
          });
        }} />
      

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete this link?"
        body="It will be removed from the group."
        confirmLabel="Delete link"
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) deleteBookmark(deleting);
        }} />
      

      <ConfirmDialog
        open={Boolean(deletingGroup)}
        title="Delete this group?"
        body="Links inside the group are deleted with it."
        confirmLabel="Delete group"
        onClose={() => setDeletingGroup(null)}
        onConfirm={() => {
          if (deletingGroup) {
            deleteBookmarkGroup(deletingGroup);
            if (group === deletingGroup) setGroup('all');
          }
        }} />
      
    </div>);

}