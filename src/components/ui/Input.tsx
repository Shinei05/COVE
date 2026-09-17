import React from 'react';
import { cn } from '../../utils/cn';

export const inputClasses =
'w-full rounded-lg border border-line bg-surface px-3 text-sm text-ink placeholder:text-ink-subtle ' +
'transition-colors duration-150 ease-out hover:border-line-strong focus:border-accent focus:outline-none ' +
'disabled:cursor-not-allowed disabled:bg-sunken disabled:text-ink-subtle';

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  function Input({ className, ...props }, ref) {
    return <input ref={ref} className={cn(inputClasses, 'h-10', className)} {...props} />;
  }
);