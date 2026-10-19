import { useState, useRef, useEffect } from 'react';
import { CheckIcon, GripVerticalIcon, PlusIcon, XIcon } from 'lucide-react';
import type { ChecklistItem } from '../../types/notes';
import { uid } from '../../utils/id';
import { cn } from '../../utils/cn';
import { useSession } from '../../contexts/SessionContext';
import { recordAccomplishment } from '../../utils/activityTracker';
import { checklistMarkerIsChecked, stripChecklistMarker } from '../../utils/checklistText';

export interface ChecklistEditorProps {
  items: ChecklistItem[];
  onChange: (items: ChecklistItem[]) => void;
}

export function ChecklistEditor({ items, onChange }: ChecklistEditorProps) {
  const { user } = useSession();
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [dropPosition, setDropPosition] = useState<'before' | 'after' | null>(null);
  const [focusTarget, setFocusTarget] = useState<{ id: string; cursor?: 'start' | 'end' } | null>(null);
  const inputRefs = useRef<Map<string, HTMLInputElement>>(new Map());

  useEffect(() => {
    if (focusTarget) {
      const input = inputRefs.current.get(focusTarget.id);
      if (input) {
        input.focus();
        const pos = focusTarget.cursor === 'end' ? input.value.length : 0;
        input.setSelectionRange(pos, pos);
        setFocusTarget(null);
      }
    }
  }, [focusTarget, items]);

  const done = items.filter((item) => item.done || checklistMarkerIsChecked(item.text)).length;

  const update = (id: string, patch: Partial<ChecklistItem>) => {
    if (patch.done && user?.id) {
      const item = items.find((i) => i.id === id);
      if (item && item.text.trim()) {
        recordAccomplishment(user.id, {
          category: 'checklist',
          title: item.text.trim(),
          detail: 'Note checklist item',
          link: '/notes',
        });
      }
    }
    onChange(items.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const addItem = (afterId?: string, text = '') => {
    const item: ChecklistItem = { id: uid('chk'), text, done: false };
    setFocusTarget({ id: item.id, cursor: 'start' });
    if (!afterId) {
      onChange([...items, item]);
      return;
    }
    const index = items.findIndex((i) => i.id === afterId);
    onChange([...items.slice(0, index + 1), item, ...items.slice(index + 1)]);
  };

  const moveItem = (sourceId: string, targetId: string, position: 'before' | 'after') => {
    const fromIndex = items.findIndex((i) => i.id === sourceId);
    const toIndex = items.findIndex((i) => i.id === targetId);
    if (fromIndex === -1 || toIndex === -1 || fromIndex === toIndex) return;

    const nextItems = [...items];
    const [moved] = nextItems.splice(fromIndex, 1);
    const targetNewIndex = nextItems.findIndex((i) => i.id === targetId);
    const insertIndex = position === 'after' ? targetNewIndex + 1 : targetNewIndex;
    nextItems.splice(insertIndex, 0, moved);
    onChange(nextItems);
  };

  const moveItemByOffset = (id: string, offset: number) => {
    const index = items.findIndex((i) => i.id === id);
    if (index === -1) return;
    const newIndex = index + offset;
    if (newIndex < 0 || newIndex >= items.length) return;
    const nextItems = [...items];
    const [moved] = nextItems.splice(index, 1);
    nextItems.splice(newIndex, 0, moved);
    onChange(nextItems);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-3 border-b border-line px-5 py-3">
        <div className="h-1.5 w-32 overflow-hidden rounded-full bg-sunken">
          <div
            className="h-full rounded-full bg-ok transition-[width] duration-200 ease-out"
            style={{ width: `${items.length === 0 ? 0 : (done / items.length) * 100}%` }}
          />
        </div>
        <p className="text-[12.5px] tabular-nums text-ink-muted">
          {done} of {items.length} done
        </p>
      </div>

      <ul className="min-h-0 flex-1 overflow-y-auto px-3 py-3 space-y-0.5">
        {items.map((item) => {
          const text = stripChecklistMarker(item.text);
          const checked = item.done || checklistMarkerIsChecked(item.text);
          const isDragging = draggedId === item.id;
          const isOver = dragOverId === item.id;
          const isOverBefore = isOver && dropPosition === 'before';
          const isOverAfter = isOver && dropPosition === 'after';

          return (
            <li
              key={item.id}
              draggable
              onDragStart={(e) => {
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/plain', item.id);
                setDraggedId(item.id);
              }}
              onDragEnd={() => {
                setDraggedId(null);
                setDragOverId(null);
                setDropPosition(null);
              }}
              onDragOver={(e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = 'move';
                if (draggedId && draggedId !== item.id) {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const isBefore = e.clientY < rect.top + rect.height / 2;
                  setDragOverId(item.id);
                  setDropPosition(isBefore ? 'before' : 'after');
                }
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                  if (dragOverId === item.id) {
                    setDragOverId(null);
                    setDropPosition(null);
                  }
                }
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (!draggedId || draggedId === item.id) return;
                moveItem(draggedId, item.id, dropPosition ?? 'before');
                setDraggedId(null);
                setDragOverId(null);
                setDropPosition(null);
              }}
              className={cn(
                'group relative flex items-center gap-2 rounded-lg px-2 py-1 transition-all duration-150',
                isDragging ? 'opacity-30 bg-surface-alt' : 'hover:bg-surface-alt',
                isOverBefore && 'border-t-2 border-accent rounded-t-none',
                isOverAfter && 'border-b-2 border-accent rounded-b-none'
              )}
            >
              {/* Drag Handle */}
              <div
                className="grid h-6 w-5 shrink-0 place-items-center cursor-grab active:cursor-grabbing rounded text-transparent transition-colors group-hover:text-ink-subtle hover:text-ink"
                title="Drag to reorder (or use Alt+Up/Down)"
                aria-label="Drag to reorder"
              >
                <GripVerticalIcon className="h-3.5 w-3.5" aria-hidden="true" />
              </div>

              {/* Checkbox */}
              <button
                type="button"
                role="checkbox"
                aria-checked={checked}
                aria-label={text || 'Checklist item'}
                onClick={() => update(item.id, { text, done: !checked })}
                className={cn(
                  'grid h-[18px] w-[18px] shrink-0 place-items-center rounded-[5px] border shadow-soft transition-colors duration-150 ease-out',
                  checked
                    ? 'border-ok bg-ok text-white'
                    : 'border-line-strong bg-surface text-transparent hover:border-accent'
                )}
              >
                <CheckIcon className="h-3 w-3" strokeWidth={3} />
              </button>

              {/* Text Input */}
              <input
                ref={(el) => {
                  if (el) {
                    inputRefs.current.set(item.id, el);
                  } else {
                    inputRefs.current.delete(item.id);
                  }
                }}
                draggable={false}
                value={text}
                placeholder="Add an item"
                onChange={(e) =>
                  update(item.id, {
                    text: stripChecklistMarker(e.target.value),
                    done: checked || checklistMarkerIsChecked(e.target.value),
                  })
                }
                onKeyDown={(e) => {
                  if (e.altKey && e.key === 'ArrowUp') {
                    e.preventDefault();
                    moveItemByOffset(item.id, -1);
                  } else if (e.altKey && e.key === 'ArrowDown') {
                    e.preventDefault();
                    moveItemByOffset(item.id, 1);
                  } else if (e.key === 'Enter') {
                    e.preventDefault();
                    const cursor = e.currentTarget.selectionStart ?? text.length;
                    if (cursor < text.length) {
                      const before = text.slice(0, cursor);
                      const after = text.slice(cursor);
                      const nextItem: ChecklistItem = { id: uid('chk'), text: after, done: false };
                      setFocusTarget({ id: nextItem.id, cursor: 'start' });
                      const index = items.findIndex((i) => i.id === item.id);
                      const updatedCurrent = { ...item, text: before };
                      onChange([
                        ...items.slice(0, index),
                        updatedCurrent,
                        nextItem,
                        ...items.slice(index + 1),
                      ]);
                    } else {
                      addItem(item.id);
                    }
                  } else if (e.key === 'Backspace' && text === '' && items.length > 1) {
                    e.preventDefault();
                    const index = items.findIndex((i) => i.id === item.id);
                    const targetItem = items[index - 1] ?? items[index + 1];
                    if (targetItem) {
                      setFocusTarget({ id: targetItem.id, cursor: 'end' });
                    }
                    onChange(items.filter((i) => i.id !== item.id));
                  }
                }}
                className={cn(
                  'min-w-0 flex-1 border-0 bg-transparent px-1 py-1 text-sm text-ink placeholder:text-ink-subtle focus:outline-none',
                  checked && 'text-ink-subtle line-through'
                )}
              />

              {/* Remove button */}
              <button
                type="button"
                onClick={() => onChange(items.filter((i) => i.id !== item.id))}
                aria-label="Remove item"
                className="grid h-7 w-7 shrink-0 place-items-center rounded-md text-transparent transition-colors duration-150 ease-out group-hover:text-ink-subtle hover:bg-sunken hover:text-danger"
              >
                <XIcon className="h-3.5 w-3.5" />
              </button>
            </li>
          );
        })}
      </ul>

      <div className="border-t border-line px-3 py-2">
        <button
          type="button"
          onClick={() => addItem()}
          className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[13px] font-medium text-ink-muted transition-colors duration-150 ease-out hover:bg-surface-alt hover:text-ink"
        >
          <PlusIcon className="h-3.5 w-3.5" />
          Add item
        </button>
      </div>
    </div>
  );
}
