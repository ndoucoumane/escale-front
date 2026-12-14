import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MockAdapter from 'axios-mock-adapter';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { http } from '@/lib/api/http-client';
import {
  ALL_IDENTITY_PERMISSIONS,
  envelope,
  pageOf,
  Placeholder,
  problem,
  renderApp,
  testUser,
} from '@/test/render-app';
import type { Role, User } from './types';
import UserDetailPage from './pages/user-detail-page';
import UsersListPage from './pages/users-list-page';

const agent: User = {
  id: '00000000-0000-4000-8000-000000000002',
  email: 'moussa.fall@escale.sn',
  firstName: 'Moussa',
  lastName: 'Fall',
  phone: null,
  enabled: true,
  locked: false,
  lockedUntil: null,
  lastLoginAt: null,
  passwordChangedAt: null,
  roles: [{ code: 'TRANSIT_AGENT', name: 'Agent de transit' }],
  createdAt: '2026-12-01T10:00:00Z',
  updatedAt: '2026-12-01T10:00:00Z',
};

const roles: Role[] = [
  {
    id: 'r-1',
    code: 'TRANSIT_AGENT',
    name: 'Agent de transit',
    description: null,
    systemRole: true,
    permissions: [{ code: 'TRANSIT_DOSSIER_READ', module: 'TRANSIT', description: 'Consulter' }],
    createdAt: '2026-12-01T10:00:00Z',
    updatedAt: '2026-12-01T10:00:00Z',
  },
];

describe('Utilisateurs', () => {
  let apiMock: MockAdapter;

  beforeEach(() => {
    apiMock = new MockAdapter(http);
    apiMock.onGet('/roles').reply(200, envelope(roles));
  });

  afterEach(() => apiMock.restore());

  it('liste les utilisateurs et transmet la recherche à l’API', async () => {
    apiMock.onGet('/users').reply(200, pageOf([agent]));
    renderApp({
      permissions: ['USER_READ', 'ROLE_READ'],
      routes: [{ path: '/utilisateurs', element: <UsersListPage /> }],
      initialPath: '/utilisateurs',
    });

    const row = (await screen.findByRole('link', { name: 'Moussa Fall' })).closest('tr');
    expect(row).not.toBeNull();
    expect(within(row as HTMLElement).getByText('Agent de transit')).toBeInTheDocument();
    expect(within(row as HTMLElement).getByText('Actif')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Nouvel utilisateur/ })).not.toBeInTheDocument();

    await userEvent.setup().type(screen.getByRole('searchbox', { name: 'Rechercher un utilisateur' }), 'mou');
    await waitFor(() =>
      expect(apiMock.history.get.some((r) => (r.params as { q?: string } | undefined)?.q === 'mou')).toBe(
        true,
      ),
    );
  });

  it('signale les comptes désactivés dans la liste', async () => {
    apiMock.onGet('/users').reply(200, pageOf([{ ...agent, enabled: false }]));
    renderApp({
      permissions: ['USER_READ', 'ROLE_READ'],
      routes: [{ path: '/utilisateurs', element: <UsersListPage /> }],
      initialPath: '/utilisateurs',
    });

    const row = (await screen.findByRole('link', { name: 'Moussa Fall' })).closest('tr');
    expect(within(row as HTMLElement).getByText('Compte désactivé')).toBeInTheDocument();
  });

  it('désactive un autre utilisateur après confirmation', async () => {
    // Faux backend avec état : le rechargement qui suit la désactivation renvoie le compte désactivé.
    let current = agent;
    apiMock.onGet(`/users/${agent.id}`).reply(() => [200, envelope(current)]);
    apiMock.onPatch(`/users/${agent.id}/disable`).reply(() => {
      current = { ...agent, enabled: false };
      return [200, envelope(current)];
    });
    renderApp({
      permissions: [...ALL_IDENTITY_PERMISSIONS, 'TRANSIT_DOSSIER_READ'],
      routes: [
        { path: '/utilisateurs/:userId', element: <UserDetailPage /> },
        { path: '/utilisateurs', element: <Placeholder text="Liste" /> },
      ],
      initialPath: `/utilisateurs/${agent.id}`,
    });

    const ue = userEvent.setup();
    await ue.click(await screen.findByRole('button', { name: 'Autres actions' }));
    await ue.click(await screen.findByRole('menuitem', { name: 'Désactiver le compte' }));
    await ue.click(await screen.findByRole('button', { name: 'Désactiver' }));

    await waitFor(() => expect(apiMock.history.patch).toHaveLength(1));
    expect(await screen.findByText('Désactivé')).toBeInTheDocument();
  });

  it("n'offre pas les actions interdites sur son propre compte", async () => {
    const self: User = { ...agent, id: testUser.id, roles: [] };
    apiMock.onGet(`/users/${self.id}`).reply(200, envelope(self));
    renderApp({
      permissions: ALL_IDENTITY_PERMISSIONS,
      routes: [{ path: '/utilisateurs/:userId', element: <UserDetailPage /> }],
      initialPath: `/utilisateurs/${self.id}`,
    });

    expect(await screen.findByText(/C'est votre compte/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Modifier$/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Autres actions' })).not.toBeInTheDocument();
  });

  it("signale qu'un utilisateur plus privilégié ne peut pas être administré", async () => {
    apiMock.onGet(`/users/${agent.id}`).reply(200, envelope(agent));
    renderApp({
      // Sans TRANSIT_DOSSIER_READ, que détient le rôle de l'agent.
      permissions: ALL_IDENTITY_PERMISSIONS,
      routes: [{ path: '/utilisateurs/:userId', element: <UserDetailPage /> }],
      initialPath: `/utilisateurs/${agent.id}`,
    });

    expect(await screen.findByText(/détient des permissions que vous n'avez pas/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Autres actions' })).not.toBeInTheDocument();
  });

  it('affiche le refus du backend pour le dernier administrateur', async () => {
    apiMock.onGet(`/users/${agent.id}`).reply(200, envelope(agent));
    apiMock
      .onPatch(`/users/${agent.id}/disable`)
      .reply(
        409,
        problem(409, 'LAST_ACTIVE_ADMIN', 'La plateforme doit conserver au moins un administrateur actif.'),
      );
    renderApp({
      permissions: [...ALL_IDENTITY_PERMISSIONS, 'TRANSIT_DOSSIER_READ'],
      routes: [{ path: '/utilisateurs/:userId', element: <UserDetailPage /> }],
      initialPath: `/utilisateurs/${agent.id}`,
    });

    const ue = userEvent.setup();
    await ue.click(await screen.findByRole('button', { name: 'Autres actions' }));
    await ue.click(await screen.findByRole('menuitem', { name: 'Désactiver le compte' }));
    await ue.click(await screen.findByRole('button', { name: 'Désactiver' }));

    await waitFor(() => expect(apiMock.history.patch).toHaveLength(1));
    expect(screen.getByText('Actif')).toBeInTheDocument();
  });
});
