import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MockAdapter from 'axios-mock-adapter';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { http } from '@/lib/api/http-client';
import { envelope, pageOf, Placeholder, problem, renderApp } from '@/test/render-app';
import type { Client, ClientContact } from './types';
import ClientCreatePage from './pages/client-create-page';
import ClientDetailPage from './pages/client-detail-page';
import ClientEditPage from './pages/client-edit-page';
import ClientsListPage from './pages/clients-list-page';

const CLIENT_PERMISSIONS = ['CLIENT_READ', 'CLIENT_CREATE', 'CLIENT_UPDATE', 'CLIENT_ACTIVATION'];

const client: Client = {
  id: 'c-1',
  code: 'CLI-00001',
  companyName: 'Exemple Négoce SARL',
  clientType: 'COMPANY',
  ninea: '0012345672A2',
  nif: null,
  email: 'contact@exemple.sn',
  phone: '+221 33 800 00 00',
  address: null,
  city: 'Dakar',
  countryCode: 'SN',
  status: 'ACTIVE',
  notes: null,
  version: 3,
  createdAt: '2026-12-01T10:00:00Z',
  updatedAt: '2026-12-01T10:00:00Z',
};

describe('Clients', () => {
  let apiMock: MockAdapter;

  beforeEach(() => {
    apiMock = new MockAdapter(http);
  });

  afterEach(() => apiMock.restore());

  it('liste les clients avec leur localisation en français', async () => {
    apiMock.onGet('/clients').reply(200, pageOf([client]));
    renderApp({
      permissions: ['CLIENT_READ'],
      routes: [{ path: '/clients', element: <ClientsListPage /> }],
      initialPath: '/clients',
    });

    expect(await screen.findByRole('link', { name: 'Exemple Négoce SARL' })).toBeInTheDocument();
    expect(screen.getByText('CLI-00001')).toBeInTheDocument();
    expect(screen.getByText('Sénégal')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Nouveau client/ })).not.toBeInTheDocument();
  });

  it('crée un client en envoyant null pour les champs vides', async () => {
    apiMock.onPost('/clients').reply(201, envelope({ ...client, id: 'c-9' }));
    renderApp({
      permissions: CLIENT_PERMISSIONS,
      routes: [
        { path: '/clients/nouveau', element: <ClientCreatePage /> },
        { path: '/clients/:clientId', element: <Placeholder text="Fiche créée" /> },
      ],
      initialPath: '/clients/nouveau',
    });

    const ue = userEvent.setup();
    await ue.type(await screen.findByLabelText(/Raison sociale/), '  Société Test  ');
    await ue.type(screen.getByLabelText('NINEA'), '12-3');
    await ue.click(screen.getByRole('button', { name: 'Créer le client' }));
    expect(await screen.findByText(/NINEA invalide/)).toBeInTheDocument();

    await ue.clear(screen.getByLabelText('NINEA'));
    await ue.click(screen.getByRole('button', { name: 'Créer le client' }));

    expect(await screen.findByText('Fiche créée')).toBeInTheDocument();
    expect(JSON.parse(apiMock.history.post[0]?.data as string)).toEqual({
      companyName: 'Société Test',
      clientType: 'COMPANY',
      ninea: null,
      nif: null,
      email: null,
      phone: null,
      address: null,
      city: null,
      countryCode: 'SN',
      notes: null,
    });
  });

  it('propose de recharger le client après une modification concurrente', async () => {
    let served = client;
    apiMock.onGet('/clients/c-1').reply(() => [200, envelope(served)]);
    apiMock.onPut('/clients/c-1').reply(() => {
      served = { ...client, companyName: 'Nom modifié ailleurs', version: 4 };
      return [409, problem(409, 'CONCURRENT_MODIFICATION', 'Ce client a été modifié entre-temps.')];
    });
    renderApp({
      permissions: CLIENT_PERMISSIONS,
      routes: [{ path: '/clients/:clientId/modifier', element: <ClientEditPage /> }],
      initialPath: '/clients/c-1/modifier',
    });

    const ue = userEvent.setup();
    await ue.click(await screen.findByRole('button', { name: 'Enregistrer' }));
    expect(JSON.parse(apiMock.history.put[0]?.data as string)).toMatchObject({ version: 3 });
    await ue.click(await screen.findByRole('button', { name: 'Recharger le client' }));

    await waitFor(() => expect(screen.getByLabelText(/Raison sociale/)).toHaveValue('Nom modifié ailleurs'));
  });

  it('exige un e-mail ou un téléphone pour un contact', async () => {
    apiMock.onGet('/clients/c-1').reply(200, envelope(client));
    apiMock.onGet('/clients/c-1/contacts').reply(200, envelope([] as ClientContact[]));
    renderApp({
      permissions: CLIENT_PERMISSIONS,
      routes: [{ path: '/clients/:clientId', element: <ClientDetailPage /> }],
      initialPath: '/clients/c-1?onglet=contacts',
    });

    const ue = userEvent.setup();
    await ue.click(await screen.findByRole('button', { name: 'Ajouter' }));
    await ue.type(screen.getByLabelText(/Prénom/), 'Fatou');
    await ue.type(screen.getByLabelText(/^Nom/), 'Sarr');
    await ue.click(screen.getByRole('button', { name: 'Ajouter le contact' }));

    expect(await screen.findByText(/Renseignez un e-mail ou un téléphone/)).toBeInTheDocument();
    expect(apiMock.history.post).toHaveLength(0);
  });

  it("masque l'onglet Dossiers sans la permission de lecture des dossiers", async () => {
    apiMock.onGet('/clients/c-1').reply(200, envelope(client));
    renderApp({
      permissions: ['CLIENT_READ'],
      routes: [{ path: '/clients/:clientId', element: <ClientDetailPage /> }],
      initialPath: '/clients/c-1?onglet=dossiers',
    });

    expect(await screen.findByRole('tab', { name: 'Informations', selected: true })).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Dossiers' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Modifier/ })).not.toBeInTheDocument();
  });
});
