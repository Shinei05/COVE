import { FolderIcon, LayersIcon, PencilIcon, PlusIcon, Trash2Icon } from 'lucide-react';
import type { Note, NoteFolder } from '../../types/notes';
import { Menu } from '../ui/Menu';
import { cn } from '../../utils/cn';

export interface NoteFolderRailProps {
  folders: NoteFolder[];
  notes: Note[];
  selected: string;
  onSelect: (id: string) => void;
  onAddFolder: () => void;
  onRenameFolder: (id: string) => void;
  onDeleteFolder: (id: string) => void;
}

export function NoteFolderRail({
  folders,
  notes,
  selected,
  onSelect,
  onAddFolder,
  onRenameFolder,
  onDeleteFolder
}: NoteFolderRailProps) {
  const rowClasses = (active: boolean) =>
  cn(
    'flex w-full items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-[13px] transition-colors duration-150 ease-out',
    active ?
    'border-line bg-surface font-medium text-ink shadow-soft' :
    'border-transparent text-ink-muted hover:bg-surface hover:text-ink'
  );

  return (
    <div className="flex min-h-[12rem] flex-col overflow-hidden rounded-xl border border-line bg-surface-alt p-2.5 lg:min-h-0">
      <div className="flex items-center justify-between px-1.5 pb-1.5">
        <h2 className="text-[11px] font-semibold uppercase tracking-wide text-ink-subtle">Folders</h2>
        <button
          type="button"
          onClick={onAddFolder}
          aria-label="Add folder"
          className="grid h-6 w-6 place-items-center rounded-md text-ink-subtle transition-colors duration-150 ease-out hover:bg-sunken hover:text-ink">
          
          <PlusIcon className="h-3.5 w-3.5" />
        </button>
      </div>

      <ul className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto">
        <li>
          <button type="button" onClick={() => onSelect('all')} className={rowClasses(selected === 'all')}>
            <LayersIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="flex-1 truncate">All notes</span>
            <span className="text-[11px] tabular-nums text-ink-subtle">{notes.length}</span>
          </button>
        </li>
        {folders.map((folder) => {
          const count = notes.filter((n) => n.folderId === folder.id).length;
          const active = selected === folder.id;
          return (
            <li key={folder.id} className="group flex items-center gap-1">
              <button type="button" onClick={() => onSelect(folder.id)} className={rowClasses(active)}>
                <FolderIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="flex-1 truncate">{folder.name}</span>
                <span className="text-[11px] tabular-nums text-ink-subtle">{count}</span>
              </button>
              <Menu
                portal
                label={`${folder.name} options`}
                className="shrink-0"
                items={[
                { label: 'Rename folder', icon: PencilIcon, onSelect: () => onRenameFolder(folder.id) },
                {
                  label: 'Delete folder',
                  icon: Trash2Icon,
                  onSelect: () => onDeleteFolder(folder.id),
                  destructive: true
                }]
                } />
              
            </li>);

        })}
      </ul>
    </div>);

}
