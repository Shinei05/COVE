import { useState } from 'react';
import { CheckIcon, CheckSquareIcon, PlusIcon, Trash2Icon, XIcon } from 'lucide-react';
import type { CardChecklist } from '../../types/kanban';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { cn } from '../../utils/cn';

interface CardChecklistsProps {
  checklists: CardChecklist[];
  onChange: (checklists: CardChecklist[]) => void;
  disabled?: boolean;
}

export function CardChecklists({ checklists, onChange, disabled }: CardChecklistsProps) {
  const [adding, setAdding] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newItems, setNewItems] = useState<Record<string, string>>({});
  const [hideChecked, setHideChecked] = useState<Record<string, boolean>>({});

  const update = (id: string, change: (checklist: CardChecklist) => CardChecklist) =>
    onChange(checklists.map((checklist) => checklist.id === id ? change(checklist) : checklist));

  const addChecklist = () => {
    const title = newTitle.trim();
    if (!title || checklists.length >= 20) return;
    onChange([...checklists, { id: crypto.randomUUID(), title, items: [] }]);
    setNewTitle('');
    setAdding(false);
  };

  const addItem = (id: string) => {
    const text = (newItems[id] ?? '').trim();
    const checklist = checklists.find((entry) => entry.id === id);
    if (!text || !checklist || checklist.items.length >= 100) return;
    update(id, (entry) => ({ ...entry, items: [...entry.items, { id: crypto.randomUUID(), text, done: false }] }));
    setNewItems((current) => ({ ...current, [id]: '' }));
  };

  return <section className="space-y-4 border-t border-line pt-4" aria-label="Card checklists">
    <div className="flex items-center justify-between gap-2">
      <h3 className="flex items-center gap-2 text-[13px] font-semibold text-ink">
        <CheckSquareIcon className="h-4 w-4 text-ink-muted" aria-hidden="true" /> Checklists
      </h3>
      <Button size="sm" variant="secondary" onClick={() => setAdding(true)} disabled={disabled || adding || checklists.length >= 20}>
        <PlusIcon className="h-3.5 w-3.5" /> Add checklist
      </Button>
    </div>

    {adding && (
      <div className="flex flex-wrap gap-2 rounded-xl border border-line bg-surface p-3.5 shadow-soft">
        <Input
          autoFocus
          value={newTitle}
          maxLength={100}
          disabled={disabled}
          placeholder="Checklist title"
          aria-label="Checklist title"
          className="min-w-[12rem] flex-1"
          onChange={(event) => setNewTitle(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              addChecklist();
            }
          }}
        />
        <Button size="sm" variant="primary" onClick={addChecklist} disabled={disabled || !newTitle.trim()}>
          Add
        </Button>
        <Button size="sm" variant="ghost" onClick={() => { setAdding(false); setNewTitle(''); }}>
          Cancel
        </Button>
      </div>
    )}

    {checklists.map((checklist) => {
      const done = checklist.items.filter((item) => item.done).length;
      const percent = checklist.items.length ? Math.round((done / checklist.items.length) * 100) : 0;
      const hidden = Boolean(hideChecked[checklist.id]);
      return (
        <div key={checklist.id} className="rounded-xl border border-line bg-surface p-4 shadow-soft">
          <div className="flex flex-wrap items-center gap-2">
            <Input
              value={checklist.title}
              maxLength={100}
              disabled={disabled}
              aria-label="Checklist name"
              className="h-8 min-w-[10rem] flex-1 border-transparent bg-transparent px-2 font-semibold shadow-none transition-colors hover:border-line focus:border-accent focus:bg-surface focus:shadow-soft"
              onChange={(event) => update(checklist.id, (entry) => ({ ...entry, title: event.target.value }))}
            />
            <button
              type="button"
              disabled={disabled}
              onClick={() => setHideChecked((current) => ({ ...current, [checklist.id]: !hidden }))}
              className="rounded-md border border-transparent px-2.5 py-1 text-[11px] font-medium text-ink-muted transition-colors hover:border-line hover:bg-surface-alt hover:text-ink disabled:opacity-50"
            >
              {hidden ? 'Show checked' : 'Hide checked'}
            </button>
            <button
              type="button"
              disabled={disabled}
              aria-label={`Delete ${checklist.title || 'checklist'}`}
              onClick={() => onChange(checklists.filter((entry) => entry.id !== checklist.id))}
              className="grid h-7 w-7 place-items-center rounded-md text-ink-muted transition-colors hover:bg-danger-soft hover:text-danger disabled:opacity-50"
            >
              <Trash2Icon className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
          <div className="mt-2.5 flex items-center gap-2.5 text-[11px] text-ink-muted">
            <span className="w-8 text-right font-medium tabular-nums">{percent}%</span>
            <div
              className="h-2 flex-1 overflow-hidden rounded-full border border-line/40 bg-sunken"
              role="progressbar"
              aria-label={`${checklist.title || 'Checklist'} progress`}
              aria-valuenow={percent}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className={cn(
                  'h-full rounded-full transition-[width] duration-300',
                  percent === 100 ? 'bg-ok' : 'bg-accent'
                )}
                style={{ width: `${percent}%` }}
              />
            </div>
          </div>
          <ul className="mt-3 space-y-1">
            {checklist.items
              .filter((item) => !hidden || !item.done)
              .map((item) => (
                <li
                  key={item.id}
                  className="group flex items-center gap-2 rounded-lg border border-transparent px-2 py-1 transition-colors hover:border-line hover:bg-surface-alt"
                >
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={item.done}
                    aria-label={`Mark ${item.text || 'item'} ${item.done ? 'incomplete' : 'complete'}`}
                    disabled={disabled}
                    onClick={() =>
                      update(checklist.id, (entry) => ({
                        ...entry,
                        items: entry.items.map((current) =>
                          current.id === item.id ? { ...current, done: !current.done } : current
                        ),
                      }))
                    }
                    className={cn(
                      'grid h-4 w-4 shrink-0 place-items-center rounded-[5px] border shadow-soft transition-colors duration-150',
                      item.done
                        ? 'border-ok bg-ok text-white'
                        : 'border-line-strong bg-surface text-transparent hover:border-accent'
                    )}
                  >
                    <CheckIcon className="h-3 w-3" strokeWidth={3} />
                  </button>
                  <Input
                    value={item.text}
                    maxLength={500}
                    disabled={disabled}
                    aria-label="Checklist item"
                    className={cn(
                      'h-8 min-w-0 flex-1 border-transparent bg-transparent px-2 text-[13px] shadow-none transition-colors hover:border-line focus:border-accent focus:bg-surface focus:shadow-soft',
                      item.done && 'text-ink-subtle line-through'
                    )}
                    onChange={(event) =>
                      update(checklist.id, (entry) => ({
                        ...entry,
                        items: entry.items.map((current) =>
                          current.id === item.id ? { ...current, text: event.target.value } : current
                        ),
                      }))
                    }
                  />
                  <button
                    type="button"
                    disabled={disabled}
                    aria-label={`Remove ${item.text || 'item'}`}
                    onClick={() =>
                      update(checklist.id, (entry) => ({
                        ...entry,
                        items: entry.items.filter((current) => current.id !== item.id),
                      }))
                    }
                    className="grid h-7 w-7 shrink-0 place-items-center rounded-md text-ink-subtle opacity-0 transition-all group-hover:opacity-100 hover:bg-danger-soft hover:text-danger disabled:opacity-50"
                  >
                    <XIcon className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
          </ul>
          <div className="mt-3 flex gap-2">
            <Input
              value={newItems[checklist.id] ?? ''}
              maxLength={500}
              disabled={disabled || checklist.items.length >= 100}
              placeholder="Add an item"
              aria-label={`Add item to ${checklist.title || 'checklist'}`}
              onChange={(event) => setNewItems((current) => ({ ...current, [checklist.id]: event.target.value }))}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  addItem(checklist.id);
                }
              }}
            />
            <Button
              size="sm"
              variant="secondary"
              onClick={() => addItem(checklist.id)}
              disabled={disabled || !newItems[checklist.id]?.trim() || checklist.items.length >= 100}
            >
              Add
            </Button>
          </div>
        </div>
      );
    })}
  </section>;
}
