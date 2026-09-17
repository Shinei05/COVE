import React from 'react';
import { cn } from '../../utils/cn';

export interface AvatarProps {
  initials: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZES = {
  sm: 'h-7 w-7 text-[11px]',
  md: 'h-9 w-9 text-[13px]',
  lg: 'h-14 w-14 text-lg'
} as const;

export function Avatar({ initials, size = 'md', className }: AvatarProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'grid shrink-0 place-items-center rounded-full border border-accent/25 bg-accent-soft font-semibold text-accent',
        SIZES[size],
        className
      )}>
      
      {initials}
    </span>);

}