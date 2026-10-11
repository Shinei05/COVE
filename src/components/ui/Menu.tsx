import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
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
  /** Keep a menu visible when its trigger is inside a scrolling panel. */
  portal?: boolean;
}
export function Menu({
  items,
  label,
  align = 'right',
  className,
  trigger,
  triggerClassName,
  portal = false
}: MenuProps) {
  const [open, setOpen] = useState(false);
  const reduceMotion = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null);
  useLayoutEffect(() => {
    if (!open || !portal || !ref.current || !menuRef.current) return;
    const rect = ref.current.getBoundingClientRect();
    const menuHeight = menuRef.current.offsetHeight;
    const menuWidth = menuRef.current.offsetWidth;
    setPosition({
      top: Math.max(8, rect.bottom + 4 + menuHeight > window.innerHeight ? rect.top - menuHeight - 4 : rect.bottom + 4),
      left: Math.max(8, Math.min(window.innerWidth - menuWidth - 8,
        align === 'right' ? rect.right - menuWidth : rect.left)),
    });
  }, [open, portal, align]);
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)
        && !menuRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    const onScroll = () => setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    if (portal) window.addEventListener('scroll', onScroll, true);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
      if (portal) window.removeEventListener('scroll', onScroll, true);
    };
  }, [open, portal]);
  const popup = <motion.div ref={menuRef} role="menu"
    initial={reduceMotion ? false : { opacity: 0, y: -5, scale: 0.98 }}
    animate={{ opacity: 1, y: 0, scale: 1 }}
    exit={reduceMotion ? undefined : { opacity: 0, y: -4, scale: 0.98 }}
    transition={{ duration: reduceMotion ? 0 : 0.14, ease: 'easeOut' }}
    className={cn('z-50 min-w-[11rem] overflow-hidden rounded-lg border border-line bg-surface py-1 shadow-pop',
      portal ? 'fixed' : 'absolute mt-1', !portal && (align === 'right' ? 'right-0' : 'left-0'))}
    style={portal ? position ?? { visibility: 'hidden' } : undefined}>
    {items.map((item) => <button key={item.label} role="menuitem" type="button" onClick={() => {
      setOpen(false);
      item.onSelect();
    }} className={cn('flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] transition-colors duration-150 ease-out', item.destructive ? 'text-danger hover:bg-danger-soft' : 'text-ink hover:bg-surface-alt')}>
      {item.icon && <item.icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
      {item.label}
    </button>)}
  </motion.div>;
  return <div ref={ref} className={cn('relative', className)}>
      <button type="button" aria-label={label} aria-expanded={open} aria-haspopup="menu" onClick={() => setOpen((v) => !v)} className={cn('grid h-8 w-8 place-items-center rounded-lg text-ink-subtle transition-colors duration-150 ease-out hover:bg-sunken hover:text-ink', open && 'bg-sunken text-ink', triggerClassName)}>
        {trigger ?? <MoreHorizontalIcon className="h-4 w-4" />}
      </button>
      {portal
        ? createPortal(<AnimatePresence>{open && popup}</AnimatePresence>, document.body)
        : <AnimatePresence>{open && popup}</AnimatePresence>}
    </div>;
}
