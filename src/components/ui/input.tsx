import * as React from 'react';
import { cn } from '@/lib/utils';

export const inputBaseClass = cn(
  'flex h-10 w-full min-w-0 rounded-md border border-input bg-surface px-3 text-sm text-foreground',
  'transition-[border-color,box-shadow] duration-150 placeholder:text-subtle-foreground',
  'hover:border-border-strong focus-visible:border-ring focus-visible:shadow-[0_0_0_1px_var(--color-ring)] focus-visible:outline-none',
  'disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground',
  'aria-invalid:border-danger aria-invalid:focus-visible:border-danger aria-invalid:focus-visible:shadow-[0_0_0_1px_var(--color-danger)]',
);

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  /** Icône affichée à gauche du champ. */
  leadingIcon?: React.ReactNode;
  /** Élément interactif à droite (ex. bouton d'affichage du mot de passe). */
  trailing?: React.ReactNode;
}

export function Input({ className, leadingIcon, trailing, type = 'text', ...props }: InputProps) {
  const input = (
    <input
      type={type}
      className={cn(inputBaseClass, leadingIcon && 'pl-9', trailing && 'pr-10', className)}
      {...props}
    />
  );
  if (!leadingIcon && !trailing) return input;
  return (
    <div className="relative w-full">
      {leadingIcon && (
        <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-subtle-foreground [&_svg]:size-4">
          {leadingIcon}
        </span>
      )}
      {input}
      {trailing && <span className="absolute inset-y-0 right-1 flex items-center">{trailing}</span>}
    </div>
  );
}
