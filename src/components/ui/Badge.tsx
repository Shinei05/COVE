import React from 'react';
import { cn } from '../../utils/cn';

type Tone = 'neutral' | 'accent' | 'danger' | 'warn' | 'ok';

const TONES: Record<Tone, string> = {
  neutral: 'bg-sunken text-ink-muted border-line',
  accent: 'bg-accent-soft text-accent border-accent/25',
  danger: 'bg-danger-soft text-danger border-danger/25',
  warn: 'bg-warn-soft text-warn border-warn/25',
  ok: 'bg-ok-soft text-ok border-ok/25'
};

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: Tone;
  /** Solid hex for label / calendar colours that live outside the theme tokens. */
  color?: string;
}

export function Badge({ tone = 'neutral', color, className, children, style, ...props }: BadgeProps) {
  const colorStyle = color ?
  { ...style, color, borderColor: `${color}55`, backgroundColor: `${color}1f` } :
  style;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-medium leading-4',
        !color && TONES[tone],
        className
      )}
      style={colorStyle}
      {...props}>
      
      {children}
    </span>);

}