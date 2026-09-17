import React, { useMemo, useState } from 'react';
import { NotebookPenIcon } from 'lucide-react';
import type { Note } from '../types/notes';
import { useWorkspace } from '../contexts/WorkspaceContext';
import { PageHeader } from '../components/layout/PageHeader';
import { NoteFolderRail } from '../components/notes/NoteFolderRail';
import { NoteList } from '../components/notes/NoteList';
import { NoteEditor } from '../components/notes/NoteEditor';
import { EmptyState } from '../components/ui/EmptyState';
import { PromptDialog } from '../components/ui/PromptDialog';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';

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
    deleteNote
  } = useWorkspace();

  const [folder, setFolder] = useState('all');
  const [selectedId, setSelectedId] = useState<string | null>(notes[0]?.id ?? null);
  const [query, setQuery] = useState('');
  const [unlocked, setUnlocked] = useState<string[]>([]);
  const [addingFolder, setAddingFolder] = useState(false);
  const [renamingFolder, setRenamingFolder] = useState<string | null>(null);
  const [deletingFolder, setDeletingFolder] = useState<string | null>(null);
  const [protecting, setProtecting] = useState<string | null>(null);
  const [unprotecting, setUnprotecting] = useState<string | null>(null);
  const [deletingNote, setDeletingNote] = useState<string | null>(null);
  const [passcodeError, setPasscodeError] = useState('');

  const visible = useMemo(() => {
    const term = query.trim().toLowerCase();
    return notes.
    filter((note) => folder === 'all' ? true : note.folderId === folder).
    filter((note) => {
      if (!term) return true;
      if (note.title.toLowerCase().includes(term)) return true;
      return note.locked ? false : plainText(note).toLowerCase().includes(term);
    }).
    sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return b.updatedAt.localeCompare(a.updatedAt);
    });
  }, [notes, folder, query]);

  const selected = notes.find((n) => n.id === selectedId) ?? visible[0] ?? null;
  const renamedFolder = noteFolders.find((f) => f.id === renamingFolder);

  const addNote = (kind: 'doc' | 'checklist') => {
    const targetFolder = folder === 'all' ? noteFolders[0]?.id : folder;
    if (!targetFolder) {
      setAddingFolder(true);
      return;
    }
    const note = createNote(targetFolder, kind);
    setSelectedId(note.id);
    setQuery('');
  };

  return (
    <div className="mx-auto w-full max-w-[1500px]">
      <PageHeader
        title="Notes"
        description="Rich text and checklists, grouped into folders — with a passcode on the private ones." />
      

      <div className="grid gap-4 lg:grid-cols-[196px_minmax(0,300px)_minmax(0,1fr)]">
        <NoteFolderRail
          folders={noteFolders}
          notes={notes}
          selected={folder}
          onSelect={setFolder}
          onAddFolder={() => setAddingFolder(true)}
          onRenameFolder={setRenamingFolder}
          onDeleteFolder={setDeletingFolder} />
        

        <NoteList
          notes={visible}
          selectedId={selected?.id ?? null}
          query={query}
          onQuery={setQuery}
          onSelect={setSelectedId}
          onNewNote={() => addNote('doc')}
          onNewChecklist={() => addNote('checklist')} />
        

        {selected ?
        <NoteEditor
          note={selected}
          folders={noteFolders}
          unlocked={unlocked.includes(selected.id)}
          onUnlock={() => setUnlocked((prev) => [...prev, selected.id])}
          onPatch={(patch) => updateNote(selected.id, patch)}
          onProtect={() => {
            setPasscodeError('');
            setProtecting(selected.id);
          }}
          onUnprotect={() => {
            setPasscodeError('');
            setUnprotecting(selected.id);
          }}
          onDelete={() => setDeletingNote(selected.id)} /> :


        <EmptyState
          icon={NotebookPenIcon}
          title="Nothing selected"
          body="Pick a note from the list, or start a new one. Paste in from anywhere — the formatting comes with it." />

        }
      </div>

      <PromptDialog
        open={addingFolder}
        title="New folder"
        label="Folder name"
        placeholder="e.g. Recipes"
        submitLabel="Create folder"
        onClose={() => setAddingFolder(false)}
        onSubmit={(name) => {
          const created = createNoteFolder(name);
          setFolder(created.id);
        }} />
      

      <PromptDialog
        open={Boolean(renamedFolder)}
        title="Rename folder"
        label="Folder name"
        initialValue={renamedFolder?.name ?? ''}
        onClose={() => setRenamingFolder(null)}
        onSubmit={(name) => {
          if (renamingFolder) renameNoteFolder(renamingFolder, name);
        }} />
      

      <ConfirmDialog
        open={Boolean(deletingFolder)}
        title="Delete this folder?"
        body="Notes inside the folder are deleted with it."
        confirmLabel="Delete folder"
        onClose={() => setDeletingFolder(null)}
        onConfirm={() => {
          if (deletingFolder) {
            deleteNoteFolder(deletingFolder);
            if (folder === deletingFolder) setFolder('all');
          }
        }} />
      

      <ConfirmDialog
        open={Boolean(deletingNote)}
        title="Delete this note?"
        body="This cannot be undone."
        confirmLabel="Delete note"
        onClose={() => setDeletingNote(null)}
        onConfirm={() => {
          if (deletingNote) {
            deleteNote(deletingNote);
            setSelectedId(null);
          }
        }} />
      

      <PromptDialog
        open={Boolean(protecting)}
        title="Protect with a passcode"
        label="Choose a passcode"
        description="You will need this passcode to open the note again."
        submitLabel="Protect note"
        onClose={() => setProtecting(null)}
        onSubmit={(value) => {
          if (!protecting) return;
          updateNote(protecting, { locked: true, passcode: value });
          setUnlocked((prev) => [...prev, protecting]);
        }} />
      

      <PromptDialog
        open={Boolean(unprotecting)}
        title="Remove protection"
        label="Current passcode"
        description={passcodeError || 'Confirm the passcode to remove protection from this note.'}
        submitLabel="Remove passcode"
        onClose={() => setUnprotecting(null)}
        onSubmit={(value) => {
          const note = notes.find((n) => n.id === unprotecting);
          if (!note) return;
          if (value === note.passcode) {
            updateNote(note.id, { locked: false, passcode: null });
            setPasscodeError('');
          } else {
            setPasscodeError('That passcode was not right — nothing changed.');
          }
        }} />
      
    </div>);

}