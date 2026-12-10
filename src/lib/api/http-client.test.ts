import MockAdapter from 'axios-mock-adapter';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from './errors';
import { api, http, refreshClient, toPageParams } from './http-client';
import { sessionEvents } from './session-events';
import { tokenStore } from './token-store';

const envelope = <T>(data: T) => ({ success: true, message: null, data, timestamp: '2026-12-09T12:00:00Z' });
const problem = (status: number, errorCode: string, detail = 'Erreur') => ({
  status,
  errorCode,
  detail,
  title: 'x',
});
const tokens = (accessToken: string) =>
  envelope({ accessToken, tokenType: 'Bearer', expiresIn: 900, expiresAt: '2026-12-09T12:15:00Z' });

describe('http client', () => {
  let apiMock: MockAdapter;
  let refreshMock: MockAdapter;
  let sessionEnded: ReturnType<typeof vi.fn<(reason: ApiError) => void>>;
  let unsubscribe: () => void;

  beforeEach(() => {
    apiMock = new MockAdapter(http);
    refreshMock = new MockAdapter(refreshClient);
    sessionEnded = vi.fn<(reason: ApiError) => void>();
    unsubscribe = sessionEvents.onSessionEnded(sessionEnded);
    tokenStore.clear();
  });

  afterEach(() => {
    apiMock.restore();
    refreshMock.restore();
    unsubscribe();
  });

  it("envoie le jeton d'accès et renvoie directement les données de l'enveloppe", async () => {
    tokenStore.set('token-a');
    apiMock.onGet('/auth/me').reply((config) => [200, envelope({ auth: config.headers?.Authorization })]);

    await expect(api.get('/auth/me')).resolves.toEqual({ auth: 'Bearer token-a' });
  });

  it('sérialise les paramètres répétés et le tri au format Spring', () => {
    const uri = http.getUri({
      url: '/transit/dossiers',
      params: {
        status: ['OPEN', 'BLOCKED'],
        ...toPageParams({ page: 0, size: 20, sort: { field: 'createdAt', direction: 'desc' } }),
      },
    });
    expect(uri).toContain('status=OPEN&status=BLOCKED');
    expect(decodeURIComponent(uri)).toContain('sort=createdAt,desc');
  });

  it('rafraîchit une seule fois le jeton pour des requêtes concurrentes expirées, puis les rejoue', async () => {
    tokenStore.set('old');
    apiMock
      .onGet(/\/transit\/dossiers\/\d/)
      .reply((config) =>
        config.headers?.Authorization === 'Bearer new'
          ? [200, envelope({ url: config.url })]
          : [401, problem(401, 'TOKEN_EXPIRED')],
      );
    refreshMock.onPost('/auth/refresh').reply(200, tokens('new'));

    const results = await Promise.all([api.get('/transit/dossiers/1'), api.get('/transit/dossiers/2')]);

    expect(results).toEqual([{ url: '/transit/dossiers/1' }, { url: '/transit/dossiers/2' }]);
    expect(refreshMock.history.post).toHaveLength(1);
    expect(tokenStore.get()).toBe('new');
    expect(sessionEnded).not.toHaveBeenCalled();
  });

  it('termine la session si le rafraîchissement est refusé', async () => {
    tokenStore.set('old');
    apiMock.onGet('/clients').reply(401, problem(401, 'TOKEN_EXPIRED'));
    refreshMock.onPost('/auth/refresh').reply(401, problem(401, 'INVALID_REFRESH_TOKEN'));

    await expect(api.get('/clients')).rejects.toMatchObject({ code: 'INVALID_REFRESH_TOKEN', status: 401 });
    expect(tokenStore.get()).toBeNull();
    expect(sessionEnded).toHaveBeenCalledOnce();
  });

  it('termine la session sans tenter de rafraîchissement si elle est révoquée', async () => {
    tokenStore.set('token');
    apiMock.onGet('/clients').reply(401, problem(401, 'SESSION_REVOKED'));

    await expect(api.get('/clients')).rejects.toMatchObject({ code: 'SESSION_REVOKED' });
    expect(refreshMock.history.post).toHaveLength(0);
    expect(sessionEnded).toHaveBeenCalledOnce();
  });

  it('ne traite pas un échec de connexion comme une fin de session', async () => {
    apiMock.onPost('/auth/login').reply(401, problem(401, 'INVALID_CREDENTIALS', 'Identifiants invalides'));

    const error = await api.post('/auth/login', { email: 'a@b.sn', password: 'x' }).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ code: 'INVALID_CREDENTIALS', message: 'Identifiants invalides' });
    expect(refreshMock.history.post).toHaveLength(0);
    expect(sessionEnded).not.toHaveBeenCalled();
  });

  it('remonte un 403 sans fermer la session', async () => {
    tokenStore.set('token');
    apiMock.onGet('/users').reply(403, problem(403, 'FORBIDDEN', 'Accès refusé'));

    await expect(api.get('/users')).rejects.toMatchObject({ isForbidden: true, code: 'FORBIDDEN' });
    expect(tokenStore.get()).toBe('token');
    expect(sessionEnded).not.toHaveBeenCalled();
  });
});
