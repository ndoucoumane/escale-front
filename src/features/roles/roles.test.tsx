import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MockAdapter from 'axios-mock-adapter';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { http } from '@/lib/api/http-client';
import { ALL_IDENTITY_PERMISSIONS, envelope, Placeholder, renderApp } from '@/test/render-app';
import type { PermissionInfo } from '@/features/users/types';
import RoleFormPage from './pages/role-form-page';

const catalog: PermissionInfo[] = [
  { code: 'USER_READ', module: 'IDENTITY', description: 'Consulter les utilisateurs' },
  { code: 'CLIENT_READ', module: 'CLIENT', description: 'Consulter les clients' },
  { code: 'TRANSIT_DOSSIER_READ', module: 'TRANSIT', description: 'Consulter les dossiers' },
];

describe('Rôles', () => {
  let apiMock: MockAdapter;

  beforeEach(() => {
    apiMock = new MockAdapter(http);
    apiMock.onGet('/permissions').reply(200, envelope(catalog));
  });

  afterEach(() => apiMock.restore());

  it('crée un rôle avec un code dérivé du libellé et les seules permissions détenues', async () => {
    apiMock.onPost('/roles').reply(201, envelope({ id: 'r-9' }));
    renderApp({
      permissions: [...ALL_IDENTITY_PERMISSIONS, 'CLIENT_READ'],
      routes: [
        { path: '/roles/nouveau', element: <RoleFormPage /> },
        { path: '/roles/:roleId', element: <Placeholder text="Rôle créé" /> },
      ],
      initialPath: '/roles/nouveau',
    });

    const ue = userEvent.setup();
    await ue.type(await screen.findByLabelText(/Libellé/), 'Agent de quai');
    expect(screen.getByLabelText(/Code/)).toHaveValue('AGENT_DE_QUAI');

    // Permission non détenue : verrouillée.
    expect(screen.getByLabelText(/Consulter les dossiers/)).toBeDisabled();
    await ue.click(screen.getByLabelText(/Consulter les clients/));
    await ue.click(screen.getByRole('button', { name: 'Créer le rôle' }));

    expect(await screen.findByText('Rôle créé')).toBeInTheDocument();
    expect(JSON.parse(apiMock.history.post[0]?.data as string)).toEqual({
      code: 'AGENT_DE_QUAI',
      name: 'Agent de quai',
      description: null,
      permissionCodes: ['CLIENT_READ'],
    });
  });

  it('ne modifie pas les permissions du rôle Administrateur', async () => {
    apiMock.onGet('/roles/r-1').reply(
      200,
      envelope({
        id: 'r-1',
        code: 'ADMIN',
        name: 'Administrateur',
        description: null,
        systemRole: true,
        permissions: catalog,
        createdAt: '2026-12-01T10:00:00Z',
        updatedAt: '2026-12-01T10:00:00Z',
      }),
    );
    renderApp({
      permissions: [...ALL_IDENTITY_PERMISSIONS, 'CLIENT_READ', 'TRANSIT_DOSSIER_READ'],
      routes: [{ path: '/roles/:roleId', element: <RoleFormPage /> }],
      initialPath: '/roles/r-1',
    });

    expect(await screen.findByText(/détient toutes les permissions/)).toBeInTheDocument();
    for (const permission of catalog) {
      expect(screen.getByLabelText(new RegExp(permission.description))).toBeDisabled();
    }
    expect(screen.queryByRole('button', { name: 'Supprimer' })).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Enregistrer' })).toBeDisabled());
  });
});
