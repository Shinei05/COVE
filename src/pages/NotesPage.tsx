import { useEffect, useMemo, useState } from 'react';
import { useAsyncTask } from '../utils/useAsyncTask';
import { CheckSquareIcon, FileTextIcon, NotebookPenIcon, PlusIcon } from 'lucide-react';
import type { Note } from '../types/notes';
import { useWorkspace } from '../contexts/WorkspaceContext';
import { useConfirm } from '../contexts/ConfirmContext';
import { PageHeader } from '../components/layout/PageHeader';
import { NoteFolderRail } from '../components/notes/NoteFolderRail';
import { NoteList } from '../components/notes/NoteList';
import { NoteEditor } from '../components/notes/NoteEditor';
import { EmptyState } from '../components/ui/EmptyState';
import { PromptDialog } from '../components/ui/PromptDialog';
import { Menu } from '../components/ui/Menu';

function plainText(note: Note): string {
  if (note.kind === 'checklist') return note.items.map((i) => i.text).join(' ');
  return note.html.replace(/<[^>]+>/g, ' ');
}

export function NotesPage() {
  const {
    noteFolders,
    notes,
    createNoteFolder,
    renameNoteFolder,
    deleteNoteFolder,
    createNote,
    updateNote,
    flushNote,
    deleteNote,
    unlockedNotes,
    unlockNote,
    relockNote,
  } = useWorkspace();
  const { confirm } = useConfirm();

  const [folder, setFolder] = useState('all');
  const [selectedId, setSelectedId] = useState<string | null>(notes[0]?.id ?? null);
  const [query, setQuery] = useState('');
  const [kindFilter, setKindFilter] = useState<'all' | Note['kind']>('all');
  const [addingFolder, setAddingFolder] = useState(false);
  const [pendingNoteKind, setPendingNoteKind] = useState<Note['kind'] | null>(null);
  const [renamingFolder, setRenamingFolder] = useState<string | null>(null);
  const [protecting, setProtecting] = useState<string | null>(null);
  const [unprotecting, setUnprotecting] = useState<string | null>(null);
  const [passcodeError, setPasscodeError] = useState('');
  const creating = useAsyncTask();

  const visible = useMemo(() => {
    const term = query.trim().toLowerCase();
    return notes.
    filter((note) => folder === 'all' ? true : note.folderId === folder).
    filter((note) => kindFilter === 'all' || note.kind === kindFilter).
    filter((note) => {
      if (!term) return true;
      if (note.title.toLowerCase().includes(term)) return true;
      return note.locked ? false : plainText(note).toLowerCase().includes(term);
    }).
    sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return b.updatedAt.localeCompare(a.updatedAt);
    });
  }, [notes, folder, kindFilter, query]);

  const selected = visible.find((n) => n.id === selectedId) ?? visible[0] ?? null;
  const renamedFolder = noteFolders.find((f) => f.id === renamingFolder);
  const activeNoteId = selected?.id;
  useEffect(() => () => { if (activeNoteId) void flushNote(activeNoteId); }, [activeNoteId, flushNote]);

  const createInFolder = async (folderId: string, kind: Note['kind']) => {
    const note = await createNote(folderId, kind);
    setSelectedId(note.id);
    setKindFilter(kind);
    setQuery('');
  };

  const addNote = (kind: Note['kind']) => {
    const targetFolder = folder === 'all' ? noteFolders[0]?.id : folder;
    if (!targetFolder) {
      setPendingNoteKind(kind);
      setAddingFolder(true);
      return;
    }
    void creating.run(() => createInFolder(targetFolder, kind));
  };

  return (
    <div className="mx-auto w-full max-w-[1500px] lg:flex lg:min-h-0 lg:flex-1 lg:flex-col lg:overflow-hidden">
      <PageHeader
        title="Notes"
        description="Rich text and checklists, grouped into folders — with a passcode on the private ones."
        actions={<Menu label="Create new note or checklist" align="right"
          trigger={<><PlusIcon className="h-4 w-4" aria-hidden="true" /> New</>}
          triggerClassName="inline-flex h-9 w-auto items-center gap-1.5 border border-accent bg-accent px-3 text-[13px] font-medium text-accent-ink shadow-soft hover:bg-accent-hover hover:text-accent-ink"
          items={[
            { label: 'New note', icon: FileTextIcon, onSelect: () => addNote('doc') },
            { label: 'New checklist', icon: CheckSquareIcon, onSelect: () => addNote('checklist') },
          ]} />} />
      

      {creating.error && <p role="alert" className="mb-3 text-danger">{creating.error}</p>}
      <div className="grid gap-4 lg:min-h-0 lg:flex-1 lg:grid-cols-[196px_minmax(0,300px)_minmax(0,1fr)] lg:overflow-hidden">
        <NoteFolderRail
          folders={noteFolders}
          notes={notes}
          selected={folder}
          onSelect={setFolder}
          onAddFolder={() => { setPendingNoteKind(null); setAddingFolder(true); }}
          onRenameFolder={setRenamingFolder}
          onDeleteFolder={(id) => { void confirm({
            title: 'Delete this folder?',
            message: 'Notes inside the folder are deleted with it. Remove or delete protected notes first.',
            confirmLabel: 'Delete folder',
            onConfirm: async () => {
              await deleteNoteFolder(id);
              if (folder === id) setFolder('all');
            },
          }); }} />
        

        <NoteList
          notes={visible}
          selectedId={selected?.id ?? null}
          query={query}
          onQuery={setQuery}
          onSelect={setSelectedId}
          kindFilter={kindFilter}
          onKindFilter={(kind) => setKindFilter((current) => current === kind ? 'all' : kind)}
          onCreateNote={() => addNote('doc')}
          onCreateChecklist={() => addNote('checklist')}
        />

        {selected ? (
          <NoteEditor
            key={selected.id}
            note={selected}
            folders={noteFolders}
            unlocked={Boolean(unlockedNotes[selected.id])}
            onUnlock={(passcode) => unlockNote(selected.id, passcode)}
            onRelock={() => relockNote(selected.id)}
            onPatch={(patch) => updateNote(selected.id, patch)}
            onProtect={() => {
              setPasscodeError('');
              setProtecting(selected.id);
            }}
            onUnprotect={() => {
              setPasscodeError('');
              setUnprotecting(selected.id);
            }}
            onDelete={() => {
              void confirm({
                title: 'Delete this note?',
                message: 'This cannot be undone.',
                confirmLabel: 'Delete note',
                onConfirm: async () => {
                  await deleteNote(selected.id);
                  setSelectedId(null);
                },
              });
            }}
          />
        ) : (
          <EmptyState
            icon={NotebookPenIcon}
            title="Nothing selected"
            body="Pick a note from the list, or start a new one. Paste in from anywhere — the formatting comes with it."
          />
        )}
      </div>

      <PromptDialog
        open={addingFolder}
        title="New folder"
        label="Folder name"
        placeholder="e.g. Recipes"
        submitLabel="Create folder"
        onClose={() => { setAddingFolder(false); setPendingNoteKind(null); }}
        onSubmit={async (name) => {
          const created = await createNoteFolder(name);
          setFolder(created.id);
          if (pendingNoteKind) await creating.run(() => createInFolder(created.id, pendingNoteKind));
        }} />
      

      <PromptDialog
        open={Boolean(renamedFolder)}
        title="Rename folder"
        label="Folder name"
        initialValue={renamedFolder?.name ?? ''}
        onClose={() => setRenamingFolder(null)}
        onSubmit={async (name) => {
          if (renamingFolder) await renameNoteFolder(renamingFolder, name);
        }} />
      


      <PromptDialog
        open={Boolean(protecting)}
        title="Protect with a passcode"
        label="Choose a passcode"
        description="You will need this passcode to open the note again."
        submitLabel="Protect note"
        onClose={() => setProtecting(null)}
        onSubmit={async (value) => {
          if (!protecting) return;
          await updateNote(protecting, { locked: true, passcode: value });
        }} />
      

      <PromptDialog
        open={Boolean(unprotecting)}
        title="Remove protection"
        label="Current passcode"
        description={passcodeError || 'Confirm the passcode to remove protection from this note.'}
        submitLabel="Remove passcode"
        onClose={() => setUnprotecting(null)}
        onSubmit={async (value) => {
          const note = notes.find((n) => n.id === unprotecting);
          if (!note) return;
          await updateNote(note.id, { locked: false, passcode: value });
          setPasscodeError('');
        }} />
      
    </div>);

}
