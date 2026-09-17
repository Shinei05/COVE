import React, { useState } from 'react';
import { format, parseISO } from 'date-fns';
import { LockIcon, LockOpenIcon, PinIcon, Trash2Icon } from 'lucide-react';
import type { Note, NoteFolder } from '../../types/notes';
import { RichTextEditor } from './RichTextEditor';
import { ChecklistEditor } from './ChecklistEditor';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Select } from '../ui/Select';
import { Menu } from '../ui/Menu';
import { cn } from '../../utils/cn';

export interface NoteEditorProps {
  note: Note;
  folders: NoteFolder[];
  unlocked: boolean;
  onUnlock: () => void;
  onPatch: (patch: Partial<Note>) => void;
  onProtect: () => void;
  onUnprotect: () => void;
  onDelete: () => void;
}

export function NoteEditor({
  note,
  folders,
  unlocked,
  onUnlock,
  onPatch,
  onProtect,
  onUnprotect,
  onDelete
}: NoteEditorProps) {
  const [attempt, setAttempt] = useState('');
  const [error, setError] = useState('');

  if (note.locked && !unlocked) {
    return (
      <div className="flex min-h-[26rem] flex-col items-center justify-center rounded-xl border border-line bg-surface px-6 py-12 text-center shadow-card">
        <span className="grid h-11 w-11 place-items-center rounded-lg border border-warn/30 bg-warn-soft text-warn">
          <LockIcon className="h-5 w-5" aria-hidden="true" />
        </span>
        <h2 className="mt-4 text-[15px] font-semibold text-ink">{note.title || 'Protected note'}</h2>
        <p className="mt-1 max-w-xs text-[13px] leading-relaxed text-ink-muted">
          This one is passcode protected. Enter the passcode to read or edit it.
        </p>
        <form
          className="mt-4 flex w-full max-w-[16rem] flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (attempt === note.passcode) {
              setAttempt('');
              setError('');
              onUnlock();
            } else {
              setError('That passcode is not right.');
            }
          }}>
          
          <Input
            type="password"
            value={attempt}
            autoFocus
            placeholder="Passcode"
            aria-label="Passcode"
            onChange={(e) => {
              setAttempt(e.target.value);
              setError('');
            }} />
          
          <Button variant="primary" type="submit">
            Unlock
          </Button>
          {error &&
          <p role="alert" className="text-[12px] text-danger">
              {error}
            </p>
          }
        </form>
      </div>);

  }

  return (
    <div className="flex min-h-[26rem] flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-card">
      <div className="flex items-start gap-2 border-b border-line px-4 py-3">
        <input
          value={note.title}
          onChange={(e) => onPatch({ title: e.target.value })}
          placeholder="Untitled"
          aria-label="Note title"
          className="min-w-0 flex-1 border-0 bg-transparent px-1 py-1 text-[17px] font-semibold text-ink placeholder:text-ink-subtle focus:outline-none" />
        
        <button
          type="button"
          onClick={() => onPatch({ pinned: !note.pinned })}
          aria-pressed={note.pinned}
          aria-label={note.pinned ? 'Unpin note' : 'Pin note'}
          title={note.pinned ? 'Unpin note' : 'Pin note'}
          className={cn(
            'grid h-8 w-8 shrink-0 place-items-center rounded-lg transition-colors duration-150 ease-out',
            note.pinned ? 'bg-accent-soft text-accent' : 'text-ink-subtle hover:bg-sunken hover:text-ink'
          )}>
          
          <PinIcon className="h-4 w-4" />
        </button>
        <Menu
          label="Note options"
          items={[
          note.locked ?
          { label: 'Remove passcode', icon: LockOpenIcon, onSelect: onUnprotect } :
          { label: 'Protect with passcode', icon: LockIcon, onSelect: onProtect },
          { label: 'Delete note', icon: Trash2Icon, onSelect: onDelete, destructive: true }]
          } />
        
      </div>

      <div className="flex flex-wrap items-center gap-2 border-b border-line bg-surface-alt px-4 py-2">
        <Select
          value={note.folderId}
          aria-label="Folder"
          className="h-8 w-auto text-[12.5px]"
          onChange={(e) => onPatch({ folderId: e.target.value })}>
          
          {folders.map((folder) =>
          <option key={folder.id} value={folder.id}>
              {folder.name}
            </option>
          )}
        </Select>
        <span className="text-[11.5px] text-ink-subtle">
          {note.kind === 'checklist' ? 'Checklist' : 'Rich text note'} · edited{' '}
          {format(parseISO(note.updatedAt), 'd MMM yyyy, HH:mm')}
        </span>
        {note.locked &&
        <span className="ml-auto inline-flex items-center gap-1 rounded-md border border-warn/25 bg-warn-soft px-1.5 py-0.5 text-[11px] font-medium text-warn">
            <LockIcon className="h-3 w-3" aria-hidden="true" />
            Protected
          </span>
        }
      </div>

      {note.kind === 'checklist' ?
      <ChecklistEditor items={note.items} onChange={(items) => onPatch({ items })} /> :

      <RichTextEditor noteId={note.id} html={note.html} onChange={(html) => onPatch({ html })} />
      }
    </div>);

}