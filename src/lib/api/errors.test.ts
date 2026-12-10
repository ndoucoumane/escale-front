import { AxiosError, AxiosHeaders, type AxiosResponse } from 'axios';
import { describe, expect, it } from 'vitest';
import { ApiError, toApiError } from './errors';

function axiosError(status: number, data: unknown, headers: Record<string, string> = {}): AxiosError {
  const config = { headers: new AxiosHeaders() };
  const response = { status, data, headers, config, statusText: '' } as AxiosResponse;
  return new AxiosError('Request failed', 'ERR_BAD_RESPONSE', config, null, response);
}

describe('toApiError', () => {
  it('reprend le detail, le code et les erreurs de champs RFC 9457', () => {
    const error = toApiError(
      axiosError(
        400,
        {
          status: 400,
          errorCode: 'VALIDATION_FAILED',
          detail: 'La requête contient des données invalides.',
          errors: [
            { field: 'clientId', message: 'ne doit pas être nul' },
            { field: 'clientId', message: 'second message ignoré' },
          ],
        },
        { 'x-request-id': 'req-42' },
      ),
    );

    expect(error).toBeInstanceOf(ApiError);
    expect(error.code).toBe('VALIDATION_FAILED');
    expect(error.message).toBe('La requête contient des données invalides.');
    expect(error.fieldErrorMap).toEqual({ clientId: 'ne doit pas être nul' });
    expect(error.requestId).toBe('req-42');
  });

  it('utilise un message français de repli quand le detail est absent', () => {
    const error = toApiError(axiosError(409, { status: 409, errorCode: 'CONCURRENT_MODIFICATION' }));
    expect(error.isConflict).toBe(true);
    expect(error.message).toMatch(/modifié par un autre utilisateur/);
  });

  it("ne divulgue jamais le contenu d'une réponse non conforme", () => {
    const error = toApiError(axiosError(502, '<html>Bad gateway nginx/1.25</html>'));
    expect(error.code).toBe('INTERNAL_ERROR');
    expect(error.message).not.toContain('nginx');
  });

  it('distingue panne réseau et délai dépassé', () => {
    const network = toApiError(new AxiosError('Network Error', 'ERR_NETWORK'));
    const timeout = toApiError(new AxiosError('timeout', 'ECONNABORTED'));
    expect(network).toMatchObject({ status: 0, code: 'NETWORK_ERROR', isNetworkError: true });
    expect(timeout).toMatchObject({ code: 'TIMEOUT', isNetworkError: true });
  });

  it('normalise une erreur inconnue', () => {
    expect(toApiError(new Error('boom'))).toMatchObject({
      code: 'UNKNOWN',
      message: 'Une erreur inattendue est survenue.',
    });
  });
});
