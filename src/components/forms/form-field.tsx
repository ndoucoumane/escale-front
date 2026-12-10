import * as React from 'react';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

interface FormFieldProps {
  label: string;
  /** Rendu du contrôle ; reçoit les attributs d'accessibilité à appliquer au champ. */
  children: (control: { id: string; 'aria-invalid'?: true; 'aria-describedby'?: string }) => React.ReactNode;
  error?: string;
  hint?: React.ReactNode;
  required?: boolean;
  /** Action à droite du libellé (ex. lien « Mot de passe oublié ? »). */
  labelAction?: React.ReactNode;
  className?: string;
}

/** Champ de formulaire : libellé, aide et message d'erreur reliés au contrôle (ARIA). */
export function FormField({
  label,
  children,
  error,
  hint,
  required,
  labelAction,
  className,
}: FormFieldProps) {
  const id = React.useId();
  const hintId = hint && !error ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [errorId, hintId].filter(Boolean).join(' ') || undefined;

  return (
    <div className={cn('space-y-1.5', className)}>
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor={id}>
          {label}
          {required && (
            <span className="ml-0.5 text-danger" aria-hidden="true">
              *
            </span>
          )}
        </Label>
        {labelAction}
      </div>
      {children({ id, 'aria-invalid': error ? true : undefined, 'aria-describedby': describedBy })}
      {error ? (
        <p id={errorId} role="alert" className="text-xs font-medium text-danger">
          {error}
        </p>
      ) : (
        hint && (
          <p id={hintId} className="text-xs text-muted-foreground">
            {hint}
          </p>
        )
      )}
    </div>
  );
}
