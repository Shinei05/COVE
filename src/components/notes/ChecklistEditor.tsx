import { CheckIcon, GripVerticalIcon, PlusIcon, XIcon } from 'lucide-react';
import type { ChecklistItem } from '../../types/notes';
import { uid } from '../../utils/id';
import { cn } from '../../utils/cn';
import { checklistMarkerIsChecked, stripChecklistMarker } from '../../utils/checklistText';

export interface ChecklistEditorProps {
  items: ChecklistItem[];
  onChange: (items: ChecklistItem[]) => void;
}

export function ChecklistEditor({ items, onChange }: ChecklistEditorProps) {
  const done = items.filter((item) => item.done || checklistMarkerIsChecked(item.text)).length;

  const update = (id: string, patch: Partial<ChecklistItem>) =>
  onChange(items.map((item) => item.id === id ? { ...item, ...patch } : item));

  const addItem = (afterId?: string) => {
    const item: ChecklistItem = { id: uid('chk'), text: '', done: false };
    if (!afterId) {
      onChange([...items, item]);
      return;
    }
    const index = items.findIndex((i) => i.id === afterId);
    onChange([...items.slice(0, index + 1), item, ...items.slice(index + 1)]);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-3 border-b border-line px-5 py-3">
        <div className="h-1.5 w-32 overflow-hidden rounded-full bg-sunken">
          <div
            className="h-full rounded-full bg-ok transition-[width] duration-200 ease-out"
            style={{ width: `${items.length === 0 ? 0 : done / items.length * 100}%` }} />
          
        </div>
        <p className="text-[12.5px] tabular-nums text-ink-muted">
          {done} of {items.length} done
        </p>
      </div>

      <ul className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
        {items.map((item) => {
          const text = stripChecklistMarker(item.text);
          const checked = item.done || checklistMarkerIsChecked(item.text);
          return <li key={item.id} className="group flex items-center gap-2 rounded-lg px-2 py-1 hover:bg-surface-alt">
            <GripVerticalIcon
            className="h-3.5 w-3.5 shrink-0 text-transparent group-hover:text-ink-subtle"
            aria-hidden="true" />
          
            <button
            type="button"
            role="checkbox"
            aria-checked={checked}
            aria-label={text || 'Checklist item'}
            onClick={() => update(item.id, { text, done: !checked })}
            className={cn(
              'grid h-[18px] w-[18px] shrink-0 place-items-center rounded-[5px] border transition-colors duration-150 ease-out',
              checked ?
              'border-ok bg-ok text-white' :
              'border-line-strong text-transparent hover:border-accent'
            )}>
            
              <CheckIcon className="h-3 w-3" strokeWidth={3} />
            </button>
            <input
            value={text}
            placeholder="Add an item"
            onChange={(e) => update(item.id, { text: stripChecklistMarker(e.target.value), done: checked || checklistMarkerIsChecked(e.target.value) })}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addItem(item.id);
              }
              if (e.key === 'Backspace' && text === '' && items.length > 1) {
                e.preventDefault();
                onChange(items.filter((i) => i.id !== item.id));
              }
            }}
            className={cn(
              'min-w-0 flex-1 border-0 bg-transparent px-1 py-1 text-sm text-ink placeholder:text-ink-subtle focus:outline-none',
              checked && 'text-ink-subtle line-through'
            )} />
          
            <button
            type="button"
            onClick={() => onChange(items.filter((i) => i.id !== item.id))}
            aria-label="Remove item"
            className="grid h-7 w-7 shrink-0 place-items-center rounded-md text-transparent transition-colors duration-150 ease-out group-hover:text-ink-subtle hover:bg-sunken hover:text-danger">
            
              <XIcon className="h-3.5 w-3.5" />
            </button>
          </li>;
        })}
      </ul>

      <div className="border-t border-line px-3 py-2">
        <button
          type="button"
          onClick={() => addItem()}
          className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[13px] font-medium text-ink-muted transition-colors duration-150 ease-out hover:bg-surface-alt hover:text-ink">
          
          <PlusIcon className="h-3.5 w-3.5" />
          Add item
        </button>
      </div>
    </div>);

}
