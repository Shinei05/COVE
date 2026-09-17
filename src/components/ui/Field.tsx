import React from 'react';
import { cn } from '../../utils/cn';

export interface FieldProps {
  label: string;
  htmlFor?: string;
  hint?: string;
  className?: string;
  children: React.ReactNode;
}

export function Field({ label, htmlFor, hint, className, children }: FieldProps) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={htmlFor} className="text-[12px] font-medium text-ink-muted">
        {label}
      </label>
      {children}
      {hint && <p className="text-[11.5px] text-ink-subtle">{hint}</p>}
    </div>);

}