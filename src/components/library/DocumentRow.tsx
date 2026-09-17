import React from 'react';
import { format, parseISO } from 'date-fns';
import { FolderInputIcon, PencilIcon, StarIcon, Trash2Icon } from 'lucide-react';
import type { LibraryDocument, LibraryShelf } from '../../types/library';
import { Menu } from '../ui/Menu';
import { fileKind, formatBytes } from '../../utils/files';
import { cn } from '../../utils/cn';

export interface DocumentRowProps {
  document: LibraryDocument;
  shelves: LibraryShelf[];
  onRename: () => void;
  onToggleStar: () => void;
  onMove: (shelfId: string) => void;
  onDelete: () => void;
}

export function DocumentRow({
  document,
  shelves,
  onRename,
  onToggleStar,
  onMove,
  onDelete
}: DocumentRowProps) {
  const kind = fileKind(document.ext);
  const others = shelves.filter((s) => s.id !== document.shelfId);

  return (
    <li className="flex items-center gap-3 px-4 py-3 sm:px-5">
      <span
        className="grid h-9 w-11 shrink-0 place-items-center rounded-md text-[10px] font-bold tracking-wide text-white"
        style={{ backgroundColor: kind.color }}
        aria-hidden="true">
        
        {kind.label}
      </span>

      <div className="min-w-0 flex-1">
        {document.url ?
        <a
          href={document.url}
          target="_blank"
          rel="noreferrer"
          className="block truncate text-[13.5px] font-medium text-ink transition-colors duration-150 ease-out hover:text-accent">
          
            {document.name}
          </a> :

        <p className="truncate text-[13.5px] font-medium text-ink">{document.name}</p>
        }
        <p className="text-[11.5px] text-ink-muted">
          {formatBytes(document.size)} · added {format(parseISO(document.uploadedAt), 'd MMM yyyy')}
        </p>
      </div>

      <button
        type="button"
        onClick={onToggleStar}
        aria-pressed={document.starred}
        aria-label={document.starred ? 'Remove star' : 'Star this document'}
        className={cn(
          'grid h-8 w-8 shrink-0 place-items-center rounded-lg transition-colors duration-150 ease-out',
          document.starred ? 'text-warn' : 'text-ink-subtle hover:bg-sunken hover:text-ink'
        )}>
        
        <StarIcon className="h-4 w-4" fill={document.starred ? 'currentColor' : 'none'} />
      </button>

      <Menu
        label={`${document.name} options`}
        items={[
        { label: 'Rename', icon: PencilIcon, onSelect: onRename },
        ...others.map((shelf) => ({
          label: `Move to ${shelf.name}`,
          icon: FolderInputIcon,
          onSelect: () => onMove(shelf.id)
        })),
        { label: 'Delete', icon: Trash2Icon, onSelect: onDelete, destructive: true }]
        } />
      
    </li>);

}