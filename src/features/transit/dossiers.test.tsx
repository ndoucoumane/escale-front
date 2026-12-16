import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MockAdapter from 'axios-mock-adapter';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { http } from '@/lib/api/http-client';
import { envelope, pageOf, Placeholder, problem, renderApp, testUser } from '@/test/render-app';
import type { TransitDossier } from './types';
import { GlobalSearch } from './components/global-search';
import DossierCreatePage from './pages/dossier-create-page';
import DossierDetailPage from './pages/dossier-detail-page';
import DossiersListPage from './pages/dossiers-list-page';

const AGENT = ['TRANSIT_DOSSIER_READ', 'TRANSIT_DOSSIER_CREATE', 'TRANSIT_DOSSIER_UPDATE', 'CLIENT_READ'];
const MANAGER = [...AGENT, 'TRANSIT_DOSSIER_CLOSE', 'TRANSIT_DOSSIER_ARCHIVE', 'TRANSIT_DOSSIER_ASSIGN'];

const dossier: TransitDossier = {
  id: 'd-1',
  dossierNumber: 'ESC-2026-00001',
  client: { id: 'c-1', code: 'CLI-00001', companyName: 'Exemple Négoce SARL', status: 'ACTIVE' },
  dossierType: 'IMPORT',
  transportMode: 'MARITIME',
  operationType: null,
  subject: 'Importation de matériel agricole',
  goodsDescription: null,
  originCountry: 'CN',
  destinationCountry: 'SN',
  portOfLoading: 'Shanghai',
  portOfDischarge: 'Dakar',
  shippingLine: null,
  vesselName: null,
  departureDate: null,
  arrivalDate: null,
  estimatedDeliveryDate: null,
  actualDeliveryDate: null,
  status: 'IN_PROGRESS',
  allowedTransitions: ['BLOCKED', 'COMPLETED', 'CANCELLED'],
  assignedUser: null,
  editable: true,
  archived: false,
  closedAt: null,
  archivedAt: null,
  notes: null,
  createdBy: null,
  createdAt: '2026-12-01T10:00:00Z',
  updatedAt: '2026-12-01T10:00:00Z',
  version: 2,
};

const detailRoutes = [
  { path: '/dossiers/:dossierId', element: <DossierDetailPage /> },
  { path: '/dossiers/:dossierId/modifier', element: <Placeholder text="Modification" /> },
];

describe('Dossiers de transit', () => {
  let apiMock: MockAdapter;

  beforeEach(() => {
    apiMock = new MockAdapter(http);
    apiMock.onGet('/transit/dossiers/d-1/history').reply(200, envelope([]));
  });

  afterEach(() => apiMock.restore());

  it('recherche par numéro de conteneur et parmi les archives', async () => {
    apiMock.onGet('/transit/dossiers').reply(200, pageOf([dossier]));
    renderApp({
      permissions: AGENT,
      routes: [{ path: '/dossiers', element: <DossiersListPage /> }],
      initialPath: '/dossiers?champ=conteneur&q=CSQU&vue=archives',
    });

    expect(await screen.findByRole('link', { name: 'ESC-2026-00001' })).toBeInTheDocument();
    const params = apiMock.history.get[0]?.params as Record<string, unknown>;
    expect(params).toMatchObject({ containerNumber: 'CSQU', archived: true, sort: 'createdAt,desc' });
    expect(params.dossierNumber).toBeUndefined();
  });

  it('recherche par numéro de LTA', async () => {
    apiMock.onGet('/transit/dossiers').reply(200, pageOf([dossier]));
    renderApp({
      permissions: AGENT,
      routes: [{ path: '/dossiers', element: <DossiersListPage /> }],
      initialPath: '/dossiers?champ=lta&q=057-123',
    });

    expect(await screen.findByRole('link', { name: 'ESC-2026-00001' })).toBeInTheDocument();
    expect(apiMock.history.get[0]?.params).toMatchObject({ awbNumber: '057-123' });
  });

  it('propose la LTA en aérien, le BL en maritime et les deux en multimodal', async () => {
    const tabsFor = async (transportMode: TransitDossier['transportMode'], counts = [0, 0]) => {
      apiMock.reset();
      apiMock.onGet('/transit/dossiers/d-1/history').reply(200, envelope([]));
      apiMock.onGet('/transit/dossiers/d-1').reply(200, envelope({ ...dossier, transportMode }));
      apiMock.onGet('/transit/dossiers/d-1/summary').reply(
        200,
        envelope({
          id: 'd-1',
          dossierNumber: 'ESC-2026-00001',
          status: 'IN_PROGRESS',
          client: dossier.client,
          activeAssignees: [],
          declarations: { total: 0, byStatus: {} },
          billOfLadingCount: counts[0],
          airWaybillCount: counts[1],
          containers: { count: 0, totalGrossWeightKg: null, totalPackages: 0 },
          fees: [],
          lastStatusChange: null,
          createdAt: '2026-12-01T10:00:00Z',
          closedAt: null,
          archived: false,
        }),
      );
      const view = renderApp({ permissions: AGENT, routes: detailRoutes, initialPath: '/dossiers/d-1' });
      await screen.findByRole('tab', { name: 'Synthèse' });
      // Les cartes de synthèse arrivent avec les compteurs : les onglets sont alors définitifs.
      await screen.findByText('Agents affectés');
      const names = screen.getAllByRole('tab').map((tab) => tab.textContent);
      view.unmount();
      return names;
    };

    expect(await tabsFor('AERIEN')).toEqual(expect.arrayContaining(['LTA']));
    expect(await tabsFor('AERIEN')).not.toContain('Connaissements (BL)');
    expect(await tabsFor('MARITIME')).toContain('Connaissements (BL)');
    expect(await tabsFor('MARITIME')).not.toContain('LTA');
    expect(await tabsFor('MULTIMODAL')).toEqual(expect.arrayContaining(['Connaissements (BL)', 'LTA']));
    // Un BL saisi avant le passage en aérien reste accessible.
    expect(await tabsFor('AERIEN', [1, 0])).toEqual(expect.arrayContaining(['Connaissements (BL)', 'LTA']));
  });

  it("exige le client avant de passer à l'étape suivante", async () => {
    renderApp({
      permissions: AGENT,
      routes: [{ path: '/dossiers/nouveau', element: <DossierCreatePage /> }],
      initialPath: '/dossiers/nouveau',
    });

    const ue = userEvent.setup();
    await ue.type(await screen.findByLabelText(/Objet/), 'Import test');
    await ue.click(screen.getByRole('button', { name: /Suivant/ }));

    expect(await screen.findByText('Choisissez le client du dossier.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Client et nature du dossier' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Créer le dossier' })).not.toBeInTheDocument();
  });

  it('refuse des dates incohérentes à l’étape des dates', async () => {
    apiMock
      .onGet('/clients/c-1')
      .reply(200, envelope({ ...dossier.client, clientType: 'COMPANY', version: 1 }));
    renderApp({
      permissions: AGENT,
      routes: [{ path: '/dossiers/nouveau', element: <DossierCreatePage /> }],
      initialPath: '/dossiers/nouveau?client=c-1',
    });

    const ue = userEvent.setup();
    await ue.type(await screen.findByLabelText(/Objet/), 'Import test');
    await ue.click(screen.getByRole('button', { name: /Suivant/ }));
    await ue.click(await screen.findByRole('button', { name: /Suivant/ }));
    // Départ aujourd'hui, arrivée la veille (le calendrier s'ouvre sur le jour courant).
    await ue.click(await screen.findByLabelText('Départ'));
    await ue.keyboard('{Enter}');
    await ue.click(screen.getByLabelText('Arrivée'));
    await ue.keyboard('{ArrowLeft}{Enter}');
    await ue.click(screen.getByRole('button', { name: /Suivant/ }));

    expect(await screen.findByText("L'arrivée précède le départ.")).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Dates' })).toBeInTheDocument();
    expect(apiMock.history.post).toHaveLength(0);
  });

  it('crée un dossier pour un client présélectionné', async () => {
    apiMock
      .onGet('/clients/c-1')
      .reply(200, envelope({ ...dossier.client, clientType: 'COMPANY', version: 1 }));
    apiMock.onPost('/transit/dossiers').reply(201, envelope({ ...dossier, id: 'd-9' }));
    renderApp({
      permissions: AGENT,
      routes: [
        { path: '/dossiers/nouveau', element: <DossierCreatePage /> },
        { path: '/dossiers/:dossierId', element: <Placeholder text="Dossier créé" /> },
      ],
      initialPath: '/dossiers/nouveau?client=c-1',
    });

    const ue = userEvent.setup();
    await ue.type(await screen.findByLabelText(/Objet/), 'Import test');
    await ue.click(screen.getByRole('button', { name: /Suivant/ }));
    await ue.click(await screen.findByLabelText('Compagnie maritime'));
    await ue.type(screen.getByLabelText('Rechercher une compagnie maritime'), 'hapag');
    await ue.click(screen.getByRole('option', { name: 'Hapag-Lloyd' }));
    await ue.click(screen.getByRole('button', { name: /Suivant/ }));
    await ue.click(await screen.findByRole('button', { name: /Suivant/ }));
    await ue.click(await screen.findByRole('button', { name: 'Créer le dossier' }));

    expect(await screen.findByText('Dossier créé')).toBeInTheDocument();
    expect(JSON.parse(apiMock.history.post[0]?.data as string)).toMatchObject({
      clientId: 'c-1',
      subject: 'Import test',
      dossierType: 'IMPORT',
      originCountry: null,
      shippingLine: 'Hapag-Lloyd',
      departureDate: null,
      assignedUserId: null,
    });
  });

  it('change le statut depuis la fenêtre dédiée, sans motif, selon les droits', async () => {
    apiMock.onGet('/transit/dossiers/d-1').reply(200, envelope(dossier));
    apiMock.onPatch('/transit/dossiers/d-1/status').reply(200, envelope({ ...dossier, status: 'CANCELLED' }));

    const agent = renderApp({ permissions: AGENT, routes: detailRoutes, initialPath: '/dossiers/d-1' });
    const ue = userEvent.setup();
    await ue.click(await screen.findByRole('button', { name: 'Marquer terminé' }));
    let dialog = await screen.findByRole('dialog', { name: 'Changer le statut' });
    // Étape suivante présélectionnée ; statut actuel et annulation (responsables) non sélectionnables.
    expect(within(dialog).getByRole('radio', { name: /^Terminé/ })).toBeChecked();
    expect(within(dialog).getByRole('radio', { name: /^En cours/ })).toBeDisabled();
    expect(within(dialog).getByRole('radio', { name: /^Annulé/ })).toBeDisabled();
    expect(within(dialog).getByRole('radio', { name: /^Bloqué/ })).toBeEnabled();
    expect(within(dialog).queryByLabelText(/Motif/)).not.toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Valider : Terminé' })).toBeInTheDocument();
    agent.unmount();

    renderApp({ permissions: MANAGER, routes: detailRoutes, initialPath: '/dossiers/d-1' });
    await ue.click(await screen.findByRole('button', { name: 'Marquer terminé' }));
    dialog = await screen.findByRole('dialog', { name: 'Changer le statut' });
    await ue.click(within(dialog).getByRole('radio', { name: /^Annulé/ }));
    expect(within(dialog).getByText(/Action définitive/)).toBeInTheDocument();
    await ue.click(within(dialog).getByRole('button', { name: 'Valider : Annulé' }));

    await waitFor(() => expect(apiMock.history.patch).toHaveLength(1));
    expect(JSON.parse(apiMock.history.patch[0]?.data as string)).toEqual({
      status: 'CANCELLED',
      reason: null,
      version: 2,
    });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it("propose l'archivage d'un dossier clôturé, sans modification", async () => {
    apiMock
      .onGet('/transit/dossiers/d-1')
      .reply(200, envelope({ ...dossier, status: 'CLOSED', allowedTransitions: [], editable: false }));
    renderApp({ permissions: MANAGER, routes: detailRoutes, initialPath: '/dossiers/d-1' });

    expect(await screen.findByRole('button', { name: 'Archiver' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Modifier/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Changer le statut/ })).not.toBeInTheDocument();
  });

  it('ouvre directement un dossier depuis la recherche globale, sinon filtre la liste', async () => {
    apiMock.onGet('/transit/dossiers/reference/ESC-2026-00001').reply(200, envelope(dossier));
    apiMock
      .onGet('/transit/dossiers/reference/00042')
      .reply(404, problem(404, 'RESOURCE_NOT_FOUND', 'Introuvable'));
    const { router } = renderApp({
      permissions: AGENT,
      routes: [
        { path: '/', element: <GlobalSearch /> },
        { path: '/dossiers/:dossierId', element: <Placeholder text="Fiche" /> },
        { path: '/dossiers', element: <Placeholder text="Liste" /> },
      ],
      initialPath: '/',
    });

    const ue = userEvent.setup();
    await ue.type(screen.getByRole('searchbox'), 'esc-2026-00001{Enter}');
    expect(await screen.findByText('Fiche')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/dossiers/d-1');

    await router.navigate('/');
    await ue.type(await screen.findByRole('searchbox'), '00042{Enter}');
    expect(await screen.findByText('Liste')).toBeInTheDocument();
    expect(router.state.location.search).toBe('?q=00042');
  });

  it('se désigne responsable à la création sans droit d’affectation', async () => {
    apiMock
      .onGet('/clients/c-1')
      .reply(200, envelope({ ...dossier.client, clientType: 'COMPANY', version: 1 }));
    renderApp({
      permissions: AGENT,
      routes: [{ path: '/dossiers/nouveau', element: <DossierCreatePage /> }],
      initialPath: '/dossiers/nouveau?client=c-1',
    });
    const ue = userEvent.setup();
    await ue.type(await screen.findByLabelText(/Objet/), 'Import test');
    for (let i = 0; i < 3; i++) await ue.click(await screen.findByRole('button', { name: /Suivant/ }));
    await ue.click(await screen.findByLabelText('Responsable principal'));
    const options = await screen.findAllByRole('option');
    expect(options.map((o) => o.textContent)).toEqual([
      'Non désigné',
      `${testUser.firstName} ${testUser.lastName} (moi)`,
    ]);
  });
});
