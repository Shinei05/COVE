import React from 'react';
import { cn } from '../../utils/cn';

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
}

export interface SegmentedControlProps<T extends string> {
  value: T;
  options: SegmentOption<T>[];
  onChange: (value: T) => void;
  ariaLabel: string;
  className?: string;
}

export function SegmentedControl<T extends string>({
  value,
  options,
  onChange,
  ariaLabel,
  className
}: SegmentedControlProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn('inline-flex rounded-lg border border-line bg-sunken p-0.5', className)}>
      
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(option.value)}
            className={cn(
              'rounded-[7px] px-3 py-1.5 text-[13px] font-medium transition-colors duration-150 ease-out',
              active ?
              'border border-line bg-surface text-ink shadow-soft' :
              'border border-transparent text-ink-muted hover:text-ink'
            )}>
            
            {option.label}
          </button>);

      })}
    </div>);

}