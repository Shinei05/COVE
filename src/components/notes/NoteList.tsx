import React from 'react';
import { format, isToday, parseISO } from 'date-fns';
import { CheckSquareIcon, FileTextIcon, LockIcon, PinIcon, SearchIcon } from 'lucide-react';
import type { Note } from '../../types/notes';
import { Input } from '../ui/Input';
import { Button } from '../ui/Button';
import { cn } from '../../utils/cn';

export interface NoteListProps {
  notes: Note[];
  selectedId: string | null;
  query: string;
  onQuery: (value: string) => void;
  onSelect: (id: string) => void;
  onNewNote: () => void;
  onNewChecklist: () => void;
}

function preview(note: Note): string {
  if (note.locked) return 'Protected — enter the passcode to read this.';
  if (note.kind === 'checklist') {
    const done = note.items.filter((i) => i.done).length;
    const first = note.items.find((i) => i.text)?.text ?? 'Empty checklist';
    return `${done}/${note.items.length} · ${first}`;
  }
  const text = note.html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  return text || 'Empty note';
}

export function NoteList({
  notes,
  selectedId,
  query,
  onQuery,
  onSelect,
  onNewNote,
  onNewChecklist
}: NoteListProps) {
  return (
    <div className="flex min-h-0 flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-card">
      <div className="border-b border-line p-3">
        <div className="relative">
          <SearchIcon
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-subtle"
            aria-hidden="true" />
          
          <Input
            value={query}
            onChange={(e) => onQuery(e.target.value)}
            placeholder="Search notes"
            aria-label="Search notes"
            className="h-9 pl-8" />
          
        </div>
        <div className="mt-2 flex gap-2">
          <Button size="sm" variant="primary" onClick={onNewNote} className="flex-1">
            <FileTextIcon className="h-3.5 w-3.5" />
            Note
          </Button>
          <Button size="sm" variant="secondary" onClick={onNewChecklist} className="flex-1">
            <CheckSquareIcon className="h-3.5 w-3.5" />
            Checklist
          </Button>
        </div>
      </div>

      {notes.length === 0 ?
      <p className="px-4 py-6 text-center text-[12.5px] text-ink-muted">No notes match that search.</p> :

      <ul className="max-h-[calc(100vh-22rem)] min-h-[12rem] divide-y divide-line overflow-y-auto">
          {notes.map((note) => {
          const active = note.id === selectedId;
          const updated = parseISO(note.updatedAt);
          return (
            <li key={note.id}>
                <button
                type="button"
                onClick={() => onSelect(note.id)}
                aria-current={active}
                className={cn(
                  'w-full px-4 py-3 text-left transition-colors duration-150 ease-out',
                  active ? 'bg-accent-soft' : 'hover:bg-surface-alt'
                )}>
                
                  <div className="flex items-center gap-1.5">
                    {note.kind === 'checklist' ?
                  <CheckSquareIcon className="h-3.5 w-3.5 shrink-0 text-ink-subtle" aria-hidden="true" /> :

                  <FileTextIcon className="h-3.5 w-3.5 shrink-0 text-ink-subtle" aria-hidden="true" />
                  }
                    <span
                    className={cn(
                      'min-w-0 flex-1 truncate text-[13.5px] font-medium',
                      active ? 'text-accent' : 'text-ink'
                    )}>
                    
                      {note.title || 'Untitled'}
                    </span>
                    {note.pinned &&
                  <PinIcon className="h-3 w-3 shrink-0 text-ink-subtle" aria-label="Pinned" />
                  }
                    {note.locked && <LockIcon className="h-3 w-3 shrink-0 text-warn" aria-label="Protected" />}
                  </div>
                  <p className="mt-1 line-clamp-2 text-[12px] leading-relaxed text-ink-muted">
                    {preview(note)}
                  </p>
                  <p className="mt-1 text-[11px] text-ink-subtle">
                    {isToday(updated) ? `Today ${format(updated, 'HH:mm')}` : format(updated, 'd MMM yyyy')}
                  </p>
                </button>
              </li>);

        })}
        </ul>
      }
    </div>);

}