import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/** Compose des classes Tailwind en résolvant les conflits (ex. `px-2` puis `px-4`). */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/** Initiales affichées dans un avatar : « Awa Ndiaye » → « AN ». */
export function initials(...parts: (string | null | undefined)[]): string {
  return parts
    .flatMap((part) => (part ?? '').trim().split(/\s+/))
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word.charAt(0).toLocaleUpperCase('fr-FR'))
    .join('');
}
