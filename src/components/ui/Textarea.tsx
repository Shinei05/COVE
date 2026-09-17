import React from 'react';
import { cn } from '../../utils/cn';
import { inputClasses } from './Input';

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function Textarea({ className, rows = 3, ...props }, ref) {
    return (
      <textarea
        ref={ref}
        rows={rows}
        className={cn(inputClasses, 'resize-y py-2 leading-relaxed', className)}
        {...props} />);


  });