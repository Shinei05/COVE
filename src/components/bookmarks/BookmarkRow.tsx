import React from 'react';
import { format, parseISO } from 'date-fns';
import {
  ExternalLinkIcon,
  FolderInputIcon,
  GlobeIcon,
  PencilIcon,
  RotateCcwIcon,
  Trash2Icon } from
'lucide-react';
import type { Bookmark, BookmarkGroup } from '../../types/bookmarks';
import { Menu } from '../ui/Menu';
import { hostOf } from '../../utils/url';

export interface BookmarkRowProps {
  bookmark: Bookmark;
  groups: BookmarkGroup[];
  onEdit: () => void;
  onResetTitle: () => void;
  onMove: (groupId: string) => void;
  onDelete: () => void;
}

export function BookmarkRow({
  bookmark,
  groups,
  onEdit,
  onResetTitle,
  onMove,
  onDelete
}: BookmarkRowProps) {
  const otherGroups = groups.filter((g) => g.id !== bookmark.groupId);

  return (
    <li className="flex items-center gap-3 px-4 py-3 sm:px-5">
      <span className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-lg border border-line bg-surface-alt">
        {bookmark.favicon ?
        <img src={bookmark.favicon} alt="" className="h-5 w-5" loading="lazy" /> :

        <GlobeIcon className="h-4 w-4 text-ink-subtle" aria-hidden="true" />
        }
      </span>

      <div className="min-w-0 flex-1">
        <a
          href={bookmark.url}
          target="_blank"
          rel="noreferrer"
          className="inline-flex max-w-full items-center gap-1.5 text-[13.5px] font-medium text-ink transition-colors duration-150 ease-out hover:text-accent">
          
          <span className="truncate">{bookmark.title}</span>
          <ExternalLinkIcon className="h-3 w-3 shrink-0 text-ink-subtle" aria-hidden="true" />
        </a>
        <p className="truncate text-[12px] text-ink-muted">
          {hostOf(bookmark.url)}
          {bookmark.customTitle &&
          <span className="text-ink-subtle"> · custom title</span>
          }
        </p>
        {bookmark.note && <p className="mt-0.5 truncate text-[12px] text-ink-subtle">{bookmark.note}</p>}
      </div>

      <span className="hidden shrink-0 text-[11.5px] text-ink-subtle sm:block">
        {format(parseISO(bookmark.addedAt), 'd MMM')}
      </span>

      <Menu
        label={`${bookmark.title} options`}
        items={[
        { label: 'Edit title & note', icon: PencilIcon, onSelect: onEdit },
        ...(bookmark.customTitle ?
        [{ label: 'Use fetched title', icon: RotateCcwIcon, onSelect: onResetTitle }] :
        []),
        ...otherGroups.map((group) => ({
          label: `Move to ${group.name}`,
          icon: FolderInputIcon,
          onSelect: () => onMove(group.id)
        })),
        { label: 'Delete link', icon: Trash2Icon, onSelect: onDelete, destructive: true }]
        } />
      
    </li>);

}