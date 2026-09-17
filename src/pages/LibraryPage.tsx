import React, { useMemo, useState } from 'react';
import { FolderIcon, LayersIcon, LibraryIcon, PlusIcon, SearchIcon, Trash2Icon } from 'lucide-react';
import { useWorkspace } from '../contexts/WorkspaceContext';
import { PageHeader } from '../components/layout/PageHeader';
import { UploadDropZone } from '../components/library/UploadDropZone';
import { DocumentRow } from '../components/library/DocumentRow';
import { Panel } from '../components/ui/Panel';
import { Input } from '../components/ui/Input';
import { Menu } from '../components/ui/Menu';
import { EmptyState } from '../components/ui/EmptyState';
import { PromptDialog } from '../components/ui/PromptDialog';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { formatBytes } from '../utils/files';
import { cn } from '../utils/cn';

export function LibraryPage() {
  const {
    shelves,
    documents,
    createShelf,
    deleteShelf,
    addDocuments,
    updateDocument,
    deleteDocument
  } = useWorkspace();

  const [shelfId, setShelfId] = useState('all');
  const [query, setQuery] = useState('');
  const [addingShelf, setAddingShelf] = useState(false);
  const [deletingShelf, setDeletingShelf] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  const term = query.trim().toLowerCase();
  const uploadShelf = shelfId === 'all' ? shelves[0] : shelves.find((s) => s.id === shelfId);

  const sections = useMemo(() => {
    const wanted = shelfId === 'all' ? shelves : shelves.filter((s) => s.id === shelfId);
    return wanted.map((shelf) => ({
      shelf,
      items: documents.
      filter((doc) => doc.shelfId === shelf.id).
      filter((doc) => term ? doc.name.toLowerCase().includes(term) : true).
      sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt))
    }));
  }, [shelves, documents, shelfId, term]);

  const totalSize = documents.reduce((sum, doc) => sum + doc.size, 0);
  const renamingDoc = documents.find((d) => d.id === renaming);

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
        title="Library"
        description={`${documents.length} documents across ${shelves.length} shelves · ${formatBytes(totalSize)}`} />
      

      <div className="grid gap-4 lg:grid-cols-[196px_minmax(0,1fr)]">
        <div className="rounded-xl border border-line bg-surface-alt p-2.5">
          <div className="flex items-center justify-between px-1.5 pb-1.5">
            <h2 className="text-[11px] font-semibold uppercase tracking-wide text-ink-subtle">Shelves</h2>
            <button
              type="button"
              onClick={() => setAddingShelf(true)}
              aria-label="Add shelf"
              className="grid h-6 w-6 place-items-center rounded-md text-ink-subtle transition-colors duration-150 ease-out hover:bg-sunken hover:text-ink">
              
              <PlusIcon className="h-3.5 w-3.5" />
            </button>
          </div>
          <ul className="flex flex-col gap-0.5">
            <li>
              <button
                type="button"
                onClick={() => setShelfId('all')}
                className={rowClasses(shelfId === 'all')}>
                
                <LayersIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="flex-1 truncate">Everything</span>
                <span className="text-[11px] tabular-nums text-ink-subtle">{documents.length}</span>
              </button>
            </li>
            {shelves.map((shelf) =>
            <li key={shelf.id} className="flex items-center gap-1">
                <button
                type="button"
                onClick={() => setShelfId(shelf.id)}
                className={rowClasses(shelfId === shelf.id)}>
                
                  <FolderIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="flex-1 truncate">{shelf.name}</span>
                  <span className="text-[11px] tabular-nums text-ink-subtle">
                    {documents.filter((d) => d.shelfId === shelf.id).length}
                  </span>
                </button>
                <Menu
                label={`${shelf.name} options`}
                className="shrink-0"
                items={[
                {
                  label: 'Delete shelf',
                  icon: Trash2Icon,
                  onSelect: () => setDeletingShelf(shelf.id),
                  destructive: true
                }]
                } />
              
              </li>
            )}
          </ul>
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          {uploadShelf &&
          <UploadDropZone
            shelfName={uploadShelf.name}
            onUpload={(files) => {
              addDocuments(uploadShelf.id, files);
              setShelfId(uploadShelf.id);
            }} />

          }

          <div className="relative max-w-sm">
            <SearchIcon
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-subtle"
              aria-hidden="true" />
            
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search documents"
              aria-label="Search documents"
              className="h-9 pl-8" />
            
          </div>

          {documents.length === 0 ?
          <EmptyState
            icon={LibraryIcon}
            title="The library is empty"
            body="Upload contracts, specs, invoices — anything worth keeping — and sort them onto shelves." /> :


          sections.map(({ shelf, items }) =>
          <Panel key={shelf.id} padded={false}>
                <div className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-3 sm:px-5">
                  <div>
                    <h2 className="text-[13.5px] font-semibold text-ink">{shelf.name}</h2>
                    {shelf.description &&
                <p className="text-[12px] text-ink-muted">{shelf.description}</p>
                }
                  </div>
                  <span className="text-[11.5px] text-ink-subtle">
                    {items.length} {items.length === 1 ? 'document' : 'documents'}
                  </span>
                </div>
                {items.length === 0 ?
            <p className="border-t border-line px-4 py-4 text-[12.5px] text-ink-muted sm:px-5">
                    {term ? 'No documents match that search.' : 'This shelf is empty.'}
                  </p> :

            <ul className="divide-y divide-line border-t border-line">
                    {items.map((document) =>
              <DocumentRow
                key={document.id}
                document={document}
                shelves={shelves}
                onRename={() => setRenaming(document.id)}
                onToggleStar={() => updateDocument(document.id, { starred: !document.starred })}
                onMove={(target) => updateDocument(document.id, { shelfId: target })}
                onDelete={() => setDeleting(document.id)} />

              )}
                  </ul>
            }
              </Panel>
          )
          }
        </div>
      </div>

      <PromptDialog
        open={addingShelf}
        title="New shelf"
        label="Shelf name"
        secondaryLabel="What lives here?"
        placeholder="e.g. Travel"
        submitLabel="Create shelf"
        onClose={() => setAddingShelf(false)}
        onSubmit={(name, description) => {
          const created = createShelf(name, description);
          setShelfId(created.id);
        }} />
      

      <PromptDialog
        open={Boolean(renamingDoc)}
        title="Rename document"
        label="File name"
        initialValue={renamingDoc?.name ?? ''}
        onClose={() => setRenaming(null)}
        onSubmit={(name) => {
          if (renaming) updateDocument(renaming, { name });
        }} />
      

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete this document?"
        body="It will be removed from the library."
        confirmLabel="Delete document"
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) deleteDocument(deleting);
        }} />
      

      <ConfirmDialog
        open={Boolean(deletingShelf)}
        title="Delete this shelf?"
        body="Documents on the shelf are deleted with it."
        confirmLabel="Delete shelf"
        onClose={() => setDeletingShelf(null)}
        onConfirm={() => {
          if (deletingShelf) {
            deleteShelf(deletingShelf);
            if (shelfId === deletingShelf) setShelfId('all');
          }
        }} />
      
    </div>);

}