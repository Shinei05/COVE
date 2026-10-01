import { format, isToday, parseISO } from 'date-fns';
import { CheckSquareIcon, FileTextIcon, LockIcon, PinIcon, PlusIcon, SearchIcon } from 'lucide-react';
import type { Note } from '../../types/notes';
import { Input } from '../ui/Input';
import { Button } from '../ui/Button';
import { cn } from '../../utils/cn';
import { checklistMarkerIsChecked, stripChecklistMarker } from '../../utils/checklistText';

export interface NoteListProps {
  notes: Note[];
  selectedId: string | null;
  query: string;
  onQuery: (value: string) => void;
  onSelect: (id: string) => void;
  kindFilter: 'all' | Note['kind'];
  onKindFilter: (kind: Note['kind']) => void;
  onCreateNote?: () => void;
  onCreateChecklist?: () => void;
}

function preview(note: Note): string {
  if (note.locked) return 'Protected — enter the passcode to read this.';
  if (note.kind === 'checklist') {
    const done = note.items.filter((i) => i.done || checklistMarkerIsChecked(i.text)).length;
    const first = note.items.map((item) => stripChecklistMarker(item.text)).find(Boolean) ?? 'Empty checklist';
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
  kindFilter,
  onKindFilter,
  onCreateNote,
  onCreateChecklist,
}: NoteListProps) {
  return (
    <div className="flex min-h-[16rem] flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-card lg:min-h-0">
      <div className="border-b border-line p-3">
        <div className="relative">
          <SearchIcon
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-subtle"
            aria-hidden="true"
          />
          <Input
            value={query}
            onChange={(e) => onQuery(e.target.value)}
            placeholder="Search notes"
            aria-label="Search notes"
            className="h-9 pl-8"
          />
        </div>
        <div className="mt-2 flex gap-2">
          <button
            type="button"
            aria-pressed={kindFilter === 'doc'}
            title={kindFilter === 'doc' ? 'Show all notes and checklists' : 'Show notes only'}
            onClick={() => onKindFilter('doc')}
            className={cn(
              'flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg border text-[13px] font-medium transition-colors',
              kindFilter === 'doc'
                ? 'border-accent bg-accent text-accent-ink shadow-soft'
                : 'border-line bg-surface text-ink hover:bg-surface-alt'
            )}
          >
            <FileTextIcon className="h-3.5 w-3.5" />
            Note
          </button>
          <button
            type="button"
            aria-pressed={kindFilter === 'checklist'}
            title={kindFilter === 'checklist' ? 'Show all notes and checklists' : 'Show checklists only'}
            onClick={() => onKindFilter('checklist')}
            className={cn(
              'flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg border text-[13px] font-medium transition-colors',
              kindFilter === 'checklist'
                ? 'border-accent bg-accent text-accent-ink shadow-soft'
                : 'border-line bg-surface text-ink hover:bg-surface-alt'
            )}
          >
            <CheckSquareIcon className="h-3.5 w-3.5" />
            Checklist
          </button>
        </div>
      </div>

      {notes.length === 0 ? (
        <div className="flex min-h-[200px] flex-1 flex-col items-center justify-center p-6 text-center">
          <div className="grid h-11 w-11 place-items-center rounded-xl border border-line bg-surface-alt text-ink-muted shadow-soft">
            {query.trim() ? (
              <SearchIcon className="h-5 w-5 text-ink-subtle" />
            ) : kindFilter === 'checklist' ? (
              <CheckSquareIcon className="h-5 w-5 text-accent" />
            ) : kindFilter === 'doc' ? (
              <FileTextIcon className="h-5 w-5 text-accent" />
            ) : (
              <FileTextIcon className="h-5 w-5 text-accent" />
            )}
          </div>
          <h4 className="mt-3 text-[13.5px] font-semibold text-ink">
            {query.trim()
              ? 'No matching results'
              : kindFilter === 'checklist'
              ? 'No checklists here yet'
              : kindFilter === 'doc'
              ? 'No notes here yet'
              : 'No notes yet'}
          </h4>
          <p className="mt-1 max-w-[220px] text-[12px] leading-relaxed text-ink-muted">
            {query.trim()
              ? `No notes or checklists match "${query.trim()}".`
              : kindFilter === 'checklist'
              ? 'Create a checklist to organize your tasks and to-dos.'
              : kindFilter === 'doc'
              ? 'Create a rich text note to capture ideas and documents.'
              : 'Create a note or checklist to get started.'}
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            {query.trim() ? (
              <Button size="sm" variant="secondary" onClick={() => onQuery('')}>
                Clear search
              </Button>
            ) : kindFilter === 'checklist' ? (
              <Button size="sm" variant="primary" onClick={onCreateChecklist}>
                <PlusIcon className="h-3.5 w-3.5" />
                New checklist
              </Button>
            ) : kindFilter === 'doc' ? (
              <Button size="sm" variant="primary" onClick={onCreateNote}>
                <PlusIcon className="h-3.5 w-3.5" />
                New note
              </Button>
            ) : (
              <>
                <Button size="sm" variant="primary" onClick={onCreateNote}>
                  <PlusIcon className="h-3.5 w-3.5" />
                  New note
                </Button>
                <Button size="sm" variant="secondary" onClick={onCreateChecklist}>
                  <PlusIcon className="h-3.5 w-3.5" />
                  New checklist
                </Button>
              </>
            )}
          </div>
        </div>
      ) : (
        <ul className="min-h-0 flex-1 divide-y divide-line overflow-y-auto">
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
                  )}
                >
                  <div className="flex items-center gap-1.5">
                    {note.kind === 'checklist' ? (
                      <CheckSquareIcon className="h-3.5 w-3.5 shrink-0 text-ink-subtle" aria-hidden="true" />
                    ) : (
                      <FileTextIcon className="h-3.5 w-3.5 shrink-0 text-ink-subtle" aria-hidden="true" />
                    )}
                    <span
                      className={cn(
                        'min-w-0 flex-1 truncate text-[13.5px] font-medium',
                        active ? 'text-accent' : 'text-ink'
                      )}
                    >
                      {note.title || 'Untitled'}
                    </span>
                    {note.pinned && <PinIcon className="h-3 w-3 shrink-0 text-ink-subtle" aria-label="Pinned" />}
                    {note.locked && <LockIcon className="h-3 w-3 shrink-0 text-warn" aria-label="Protected" />}
                  </div>
                  <p className="mt-1 line-clamp-2 text-[12px] leading-relaxed text-ink-muted">{preview(note)}</p>
                  <p className="mt-1 text-[11px] text-ink-subtle">
                    {isToday(updated) ? `Today ${format(updated, 'HH:mm')}` : format(updated, 'd MMM yyyy')}
                  </p>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
