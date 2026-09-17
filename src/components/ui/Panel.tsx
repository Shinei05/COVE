import React from 'react';
import { cn } from '../../utils/cn';

export interface PanelProps extends React.HTMLAttributes<HTMLDivElement> {
  as?: 'div' | 'section' | 'article' | 'aside';
  padded?: boolean;
}

/** The base surface for every grouped region: solid fill, hairline border, soft shadow. */
export function Panel({ as = 'div', padded = true, className, children, ...props }: PanelProps) {
  const Tag = as;
  return (
    <Tag
      className={cn(
        'rounded-xl border border-line bg-surface shadow-card',
        padded && 'p-5',
        className
      )}
      {...props}>
      
      {children}
    </Tag>);

}