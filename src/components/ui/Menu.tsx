import React, { useEffect, useRef, useState } from "react";
import { MoreHorizontalIcon, type LucideIcon } from "lucide-react";
import { cn } from "../../utils/cn";
export interface MenuItem {
  label: string;
  icon?: LucideIcon;
  onSelect: () => void;
  destructive?: boolean;
}
export interface MenuProps {
  items: MenuItem[];
  label: string;
  align?: 'left' | 'right';
  className?: string;
  trigger?: React.ReactNode;
  triggerClassName?: string;
}
export function Menu({
  items,
  label,
  align = 'right',
  className,
  trigger,
  triggerClassName
}: MenuProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);
  return <div ref={ref} className={cn('relative', className)}>
      <button type="button" aria-label={label} aria-expanded={open} aria-haspopup="menu" onClick={() => setOpen((v) => !v)} className={cn('grid h-8 w-8 place-items-center rounded-lg text-ink-subtle transition-colors duration-150 ease-out hover:bg-sunken hover:text-ink', open && 'bg-sunken text-ink', triggerClassName)}>
        {trigger ?? <MoreHorizontalIcon className="h-4 w-4" />}
      </button>
      {open && <div role="menu" className={cn('absolute z-30 mt-1 min-w-[11rem] overflow-hidden rounded-lg border border-line bg-surface py-1 shadow-pop', align === 'right' ? 'right-0' : 'left-0')}>
          {items.map((item) => <button key={item.label} role="menuitem" type="button" onClick={() => {
        setOpen(false);
        item.onSelect();
      }} className={cn('flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] transition-colors duration-150 ease-out', item.destructive ? 'text-danger hover:bg-danger-soft' : 'text-ink hover:bg-surface-alt')}>
              {item.icon && <item.icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
              {item.label}
            </button>)}
        </div>}
    </div>;
}
