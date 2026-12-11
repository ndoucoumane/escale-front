import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MockAdapter from 'axios-mock-adapter';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ApiError } from '@/lib/api';
import { http, refreshClient } from '@/lib/api/http-client';
import { sessionEvents } from '@/lib/api/session-events';
import { tokenStore } from '@/lib/api/token-store';
import { paths } from '@/app/router/paths';
import { AuthProvider } from '../auth-provider';
import { useAuth } from '../auth-context';
import { GuestOnly, RequireAuth } from '../guards';
import type { CurrentUser } from '../types';
import LoginPage from './login-page';

const envelope = <T,>(data: T) => ({ success: true, message: null, data, timestamp: '2026-12-10T08:00:00Z' });
const problem = (status: number, errorCode: string, detail: string) => ({
  status,
  errorCode,
  detail,
  title: 'x',
});
const tokens = (accessToken: string) =>
  envelope({ accessToken, tokenType: 'Bearer', expiresIn: 900, expiresAt: '2026-12-10T08:15:00Z' });

const user: CurrentUser = {
  id: '7b1c2d3e-0000-4000-8000-000000000001',
  email: 'awa.diop@escale.sn',
  firstName: 'Awa',
  lastName: 'Diop',
  phone: null,
  roles: [{ code: 'AGENT', name: 'Agent de transit' }],
  permissions: ['TRANSIT_DOSSIER_READ'],
  lastLoginAt: null,
  passwordChangedAt: null,
};

function ClientsPage() {
  const { logout } = useAuth();
  return (
    <>
      <p>Page clients</p>
      <button type="button" onClick={() => void logout()}>
        Se déconnecter
      </button>
    </>
  );
}

function renderApp(initialPath: string) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter(
    [
      { element: <GuestOnly />, children: [{ path: paths.login, element: <LoginPage /> }] },
      {
        element: <RequireAuth />,
        children: [
          { path: paths.root, element: <p>Accueil protégé</p> },
          { path: '/clients', element: <ClientsPage /> },
        ],
      },
    ],
    { initialEntries: [initialPath] },
  );
  render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </QueryClientProvider>,
  );
  return router;
}

async function fillAndSubmit(email: string, password: string) {
  const ue = userEvent.setup();
  await ue.type(await screen.findByLabelText('Adresse e-mail'), email);
  await ue.type(screen.getByLabelText('Mot de passe'), password);
  await ue.click(screen.getByRole('button', { name: 'Se connecter' }));
}

describe('Connexion', () => {
  let apiMock: MockAdapter;
  let refreshMock: MockAdapter;

  beforeEach(() => {
    apiMock = new MockAdapter(http);
    refreshMock = new MockAdapter(refreshClient);
    tokenStore.clear();
    refreshMock.onPost('/auth/refresh').reply(401, problem(401, 'INVALID_REFRESH_TOKEN', 'Session expirée.'));
  });

  afterEach(() => {
    apiMock.restore();
    refreshMock.restore();
  });

  it('redirige un visiteur vers la connexion', async () => {
    renderApp('/clients');
    expect(await screen.findByRole('heading', { name: 'Connexion' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('valide les champs avant tout appel', async () => {
    renderApp(paths.login);
    await userEvent.setup().click(await screen.findByRole('button', { name: 'Se connecter' }));
    expect(await screen.findByText('Saisissez votre adresse e-mail.')).toBeInTheDocument();
    expect(screen.getByText('Saisissez votre mot de passe.')).toBeInTheDocument();
    expect(apiMock.history.post).toHaveLength(0);
  });

  it('affiche le refus du serveur et vide le mot de passe', async () => {
    apiMock
      .onPost('/auth/login')
      .reply(401, problem(401, 'INVALID_CREDENTIALS', 'Email ou mot de passe incorrect.'));
    renderApp(paths.login);
    await fillAndSubmit('awa.diop@escale.sn', 'mauvais-mot-de-passe');

    expect(await screen.findByRole('alert')).toHaveTextContent('Email ou mot de passe incorrect.');
    expect(screen.getByLabelText('Mot de passe')).toHaveValue('');
    expect(tokenStore.get()).toBeNull();
  });

  it('ouvre la session et rouvre la page demandée', async () => {
    apiMock.onPost('/auth/login').reply(200, tokens('jeton-a'));
    apiMock.onGet('/auth/me').reply(200, envelope(user));
    const router = renderApp('/clients');
    await fillAndSubmit('  awa.diop@escale.sn ', 'Correct-cheval-pile-2026');

    expect(await screen.findByText('Page clients')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/clients');
    expect(JSON.parse(apiMock.history.post[0]?.data as string)).toEqual({
      email: 'awa.diop@escale.sn',
      password: 'Correct-cheval-pile-2026',
    });
    expect(tokenStore.get()).toBe('jeton-a');
  });

  it('restaure la session existante au chargement', async () => {
    refreshMock.reset();
    refreshMock.onPost('/auth/refresh').reply(200, tokens('jeton-restauré'));
    apiMock.onGet('/auth/me').reply(200, envelope(user));
    renderApp(paths.login);
    expect(await screen.findByText('Accueil protégé')).toBeInTheDocument();
  });

  it('revient à la connexion avec un message quand la session prend fin', async () => {
    refreshMock.reset();
    refreshMock.onPost('/auth/refresh').reply(200, tokens('jeton-restauré'));
    apiMock.onGet('/auth/me').reply(200, envelope(user));
    renderApp(paths.root);
    await screen.findByText('Accueil protégé');

    act(() => {
      sessionEvents.emitSessionEnded(
        new ApiError(401, 'SESSION_REVOKED', 'Votre session a été fermée. Veuillez vous reconnecter.'),
      );
    });

    expect(await screen.findByRole('heading', { name: 'Connexion' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Votre session a été fermée.');
  });

  it('ouvre l\'accueil après une déconnexion volontaire, sans rouvrir la page quittée', async () => {
    refreshMock.reset();
    refreshMock.onPost('/auth/refresh').reply(200, tokens('jeton-restauré'));
    apiMock.onGet('/auth/me').reply(200, envelope(user));
    apiMock.onPost('/auth/logout').reply(204);
    apiMock.onPost('/auth/login').reply(200, tokens('jeton-b'));
    const router = renderApp('/clients');

    await userEvent.setup().click(await screen.findByRole('button', { name: 'Se déconnecter' }));
    expect(await screen.findByRole('heading', { name: 'Connexion' })).toBeInTheDocument();
    await fillAndSubmit('awa.diop@escale.sn', 'Correct-cheval-pile-2026');

    expect(await screen.findByText('Accueil protégé')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(paths.root);
  });
});
