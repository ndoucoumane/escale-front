import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import type { ApiError } from '@/lib/api';

/**
 * Reporte les erreurs de champ renvoyées par l'API sur le formulaire.
 * Renvoie `true` si au moins une erreur a été placée (sinon l'appelant affiche un message global).
 */
export function applyFieldErrors<T extends FieldValues>(
  error: ApiError,
  setError: UseFormSetError<T>,
  fields: readonly Path<T>[],
): boolean {
  const known = new Set<string>(fields);
  const entries = Object.entries(error.fieldErrorMap).filter(([field]) => known.has(field));
  entries.forEach(([field, message], index) =>
    setError(field as Path<T>, { message }, { shouldFocus: index === 0 }),
  );
  return entries.length > 0;
}
