/**
 * Contrats transverses de l'API ESCALE (voir README backend, « Conventions de l'API »).
 */

/** Enveloppe de toute réponse de succès. */
export interface ApiEnvelope<T> {
  success: true;
  message: string | null;
  data: T;
  timestamp: string;
}

/** Page de résultats (`PageResponse` côté backend) ; `page` commence à 0. */
export interface Page<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

export type SortDirection = 'asc' | 'desc';

export interface SortParam<F extends string = string> {
  field: F;
  direction: SortDirection;
}

/** Paramètres de pagination Spring : `page`, `size` (≤ 100), `sort=champ,direction`. */
export interface PageRequest<F extends string = string> {
  page?: number;
  size?: number;
  sort?: SortParam<F>;
}

export const MAX_PAGE_SIZE = 100;

/** Erreur de validation rattachée à un champ du corps de requête. */
export interface FieldViolation {
  field: string;
  message: string;
}

/** Réponse d'erreur RFC 9457 (`application/problem+json`) enrichie par le backend. */
export interface ProblemDetail {
  type?: string;
  title?: string;
  status: number;
  detail?: string;
  instance?: string;
  errorCode?: string;
  timestamp?: string;
  path?: string;
  errors?: FieldViolation[];
}

/** Identifiant UUID tel que sérialisé par l'API. */
export type Uuid = string;
/** Instant ISO-8601 UTC, ex. `2026-12-09T12:00:00Z`. */
export type IsoInstant = string;
/** Date locale `AAAA-MM-JJ`. */
export type IsoDate = string;
