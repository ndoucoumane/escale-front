import { isAxiosError } from 'axios';
import { ErrorCodes, FALLBACK_MESSAGES } from './error-codes';
import type { FieldViolation, ProblemDetail } from './types';

/**
 * Erreur unique manipulée par l'interface, quelle que soit l'origine (réponse RFC 9457,
 * panne réseau, délai dépassé). Les composants affichent `message` et réagissent sur `code`.
 */
export class ApiError extends Error {
  override readonly name = 'ApiError';

  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fieldErrors: FieldViolation[] = [],
    /** Identifiant de corrélation (`X-Request-Id`) à communiquer au support. */
    readonly requestId?: string,
  ) {
    super(message);
  }

  get isUnauthorized(): boolean {
    return this.status === 401;
  }

  get isForbidden(): boolean {
    return this.status === 403;
  }

  get isNotFound(): boolean {
    return this.status === 404;
  }

  get isConflict(): boolean {
    return this.status === 409;
  }

  get isServerError(): boolean {
    return this.status >= 500;
  }

  get isNetworkError(): boolean {
    return this.code === ErrorCodes.NETWORK_ERROR || this.code === ErrorCodes.TIMEOUT;
  }

  /** Erreurs de validation indexées par champ (premier message retenu). */
  get fieldErrorMap(): Record<string, string> {
    const map: Record<string, string> = {};
    for (const { field, message } of this.fieldErrors) map[field] ??= message;
    return map;
  }
}

function isProblemDetail(value: unknown): value is ProblemDetail {
  return typeof value === 'object' && value !== null && typeof (value as ProblemDetail).status === 'number';
}

const UNKNOWN_MESSAGE = 'Une erreur inattendue est survenue.';

function messageFor(code: string, detail?: string): string {
  return detail?.trim() || FALLBACK_MESSAGES[code] || UNKNOWN_MESSAGE;
}

/** Convertit n'importe quelle erreur levée lors d'un appel API en {@link ApiError}. */
export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;

  if (isAxiosError(error)) {
    const requestId = error.response?.headers?.['x-request-id'] as string | undefined;

    if (!error.response) {
      const code =
        error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT'
          ? ErrorCodes.TIMEOUT
          : ErrorCodes.NETWORK_ERROR;
      return new ApiError(0, code, messageFor(code));
    }

    const { status, data } = error.response;
    if (isProblemDetail(data)) {
      const code = data.errorCode ?? (status >= 500 ? ErrorCodes.INTERNAL_ERROR : ErrorCodes.UNKNOWN);
      return new ApiError(status, code, messageFor(code, data.detail), data.errors ?? [], requestId);
    }

    // Réponse non conforme (proxy, page HTML d'erreur…) : on ne divulgue jamais son contenu.
    const code = status >= 500 ? ErrorCodes.INTERNAL_ERROR : ErrorCodes.UNKNOWN;
    return new ApiError(status, code, messageFor(code), [], requestId);
  }

  return new ApiError(0, ErrorCodes.UNKNOWN, messageFor(ErrorCodes.UNKNOWN));
}
