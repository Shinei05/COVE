import { Link } from 'react-router-dom';
import type { LucideIcon } from 'lucide-react';
import { cn } from '../../utils/cn';

export interface StatTileProps {
  label: string;
  value: number | string;
  detail: string;
  icon: LucideIcon;
  to: string;
  color?: string;
  alert?: boolean;
}

export function StatTile({
  label,
  value,
  detail,
  icon: Icon,
  to,
  color = 'bg-accent-soft text-accent',
  alert,
}: StatTileProps) {
  return (
    <Link
      to={to}
      className={cn(
        'group flex flex-col rounded-2xl border bg-surface shadow-card transition-all duration-150 ease-out',
        'hover:shadow-[0_4px_24px_rgba(0,0,0,0.08)]',
        alert ? 'border-danger/30' : 'border-line'
      )}>

      {/* Top row — icon + value + label */}
      <div className="flex items-center gap-4 px-5 pt-5 pb-4">
        {/* Icon badge */}
        <span
          className={cn(
            'grid h-11 w-11 shrink-0 place-items-center rounded-xl',
            alert ? 'bg-danger-soft text-danger' : color
          )}>
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>

        {/* Number + label stacked */}
        <div className="min-w-0">
          <p
            className={cn(
              'text-[28px] font-bold leading-none tabular-nums tracking-tight',
              alert ? 'text-danger' : 'text-ink'
            )}>
            {value}
          </p>
          <p className="mt-1 text-[10.5px] font-semibold uppercase tracking-widest text-ink-muted">
            {label}
          </p>
        </div>
      </div>

      {/* Divider */}
      <div className="mx-5 border-t border-line" />

      {/* Description */}
      <p className="px-5 py-3.5 text-[12.5px] text-ink-muted">
        {detail}
      </p>
    </Link>
  );
}