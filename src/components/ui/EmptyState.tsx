import React from "react";
import { cn } from "../../utils/cn";
import type { LucideIcon } from "lucide-react";
export interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  body: string;
  action?: React.ReactNode;
  className?: string;
}
export function EmptyState({
  icon: Icon,
  title,
  body,
  action,
  className
}: EmptyStateProps) {
  return <div className={cn('flex flex-col items-center justify-center rounded-xl border border-dashed border-line-strong bg-surface-alt px-6 py-12 text-center', className)}>
      <span className="grid h-11 w-11 place-items-center rounded-lg border border-line bg-surface text-ink-subtle shadow-soft">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </span>
      <h3 className="mt-4 text-sm font-semibold text-ink">{title}</h3>
      <p className="mt-1 max-w-sm text-[13px] leading-relaxed text-ink-muted">{body}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>;
}
