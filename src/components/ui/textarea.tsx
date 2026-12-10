import * as React from 'react';
import { cn } from '@/lib/utils';
import { inputBaseClass } from './input';

export function Textarea({
  className,
  rows = 4,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      rows={rows}
      className={cn(inputBaseClass, 'h-auto min-h-20 resize-y py-2.5', className)}
      {...props}
    />
  );
}
