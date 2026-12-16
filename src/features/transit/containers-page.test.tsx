import { screen, within } from '@testing-library/react';
import { waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MockAdapter from 'axios-mock-adapter';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { http } from '@/lib/api/http-client';
import { envelope, pageOf, renderApp } from '@/test/render-app';
import ContainersPage from './pages/containers-page';
import type { FreeTimeAlert } from './types';

const alert = (overrides: Partial<FreeTimeAlert>): FreeTimeAlert => ({
  associationId: 'a-1',
  containerId: 'k-1',
  containerNumber: 'MSKU9070323',
  dossierId: 'd-1',
  dossierNumber: 'ESC-2026-00001',
  dossierStatus: 'IN_PROGRESS',
  redCircuit: false,
  kind: 'DEMURRAGE',
  status: 'EXCEEDED',
  freeDays: 10,
  lastFreeDay: '2026-12-05',
  daysRemaining: null,
  daysExceeded: 5,
  dailyRate: 25000,
  penaltyAmount: 125000,
  ...overrides,
});

const alerts = [
  alert({}),
  alert({
    associationId: 'a-2',
    containerNumber: 'MSCU1234565',
    dossierId: 'd-2',
    dossierNumber: 'ESC-2026-00002',
    dossierStatus: 'BLOCKED',
    redCircuit: true,
    status: 'EXPIRING',
    lastFreeDay: '2026-12-15',
    daysRemaining: 1,
    daysExceeded: 0,
    penaltyAmount: 0,
  }),
  alert({
    associationId: 'a-3',
    containerNumber: 'TGHU6627192',
    kind: 'DETENTION',
    status: 'EXPIRING',
    freeDays: 7,
    lastFreeDay: '2026-12-17',
    daysRemaining: 3,
    daysExceeded: 0,
    dailyRate: null,
    penaltyAmount: null,
  }),
];

function renderPage(initialPath = '/conteneurs', permissions = ['TRANSIT_DOSSIER_READ']) {
  return renderApp({
    permissions,
    routes: [
      { path: '/conteneurs', element: <ContainersPage /> },
      { path: '/dossiers/:id', element: <p>Dossier</p> },
    ],
    initialPath,
  });
}

describe('Page Conteneurs', () => {
  let apiMock: MockAdapter;

  beforeEach(() => {
    apiMock = new MockAdapter(http);
    apiMock.onGet('/transit/containers/free-time-alerts').reply(200, envelope(alerts));
    apiMock.onGet('/transit/containers/search').reply(200, pageOf([]));
  });

  afterEach(() => apiMock.restore());

  it('ouvre le suivi des franchises avec la synthèse et l’urgence de chaque conteneur', async () => {
    renderPage();
    const tab = await screen.findByRole('tab', { name: /Suivi des franchises/ });
    expect(tab).toHaveAttribute('aria-selected', 'true');
    expect(await within(tab).findByText('3', { exact: false })).toHaveTextContent('3 en alerte');
    const summary = screen.getByRole('region', { name: 'Synthèse des franchises' });
    expect(await within(summary).findByText(/125\s000\sF\s?CFA/)).toBeInTheDocument();

    const rows = within(screen.getByRole('list', { name: 'Conteneurs en alerte' })).getAllByRole('listitem');
    expect(rows.map((row) => within(row).getByText(/Critique|Urgent|À surveiller/).textContent)).toEqual([
      'Critique',
      'Urgent',
      'À surveiller',
    ]);
    const [late, soon, watched] = rows as [HTMLElement, HTMLElement, HTMLElement];
    expect(within(late).getByText('Dépassée de 5 jours')).toBeInTheDocument();
    expect(within(late).getByRole('meter')).toHaveAttribute('aria-valuenow', '100');
    expect(within(soon).getByText('Plus que 1 jour')).toBeInTheDocument();
    expect(within(soon).getByRole('meter')).toHaveAttribute('aria-valuenow', '90');
    expect(within(soon).getByText('Circuit rouge')).toBeInTheDocument();
    expect(within(soon).getByText('Dossier bloqué')).toBeInTheDocument();
    expect(within(watched).getByText('Tarif non saisi')).toBeInTheDocument();
    expect(within(watched).getByText(/Détention · Conteneur vide à rendre/)).toBeInTheDocument();
  });

  it('filtre par urgence et par période, puis mène au dossier', async () => {
    const { router } = renderPage();
    const ue = userEvent.setup();

    await screen.findByText('MSKU9070323');
    expect(screen.getByRole('group', { name: 'Filtrer par urgence' })).toHaveTextContent(
      /^Toutes\s*3Urgentes\s*1$/,
    );
    await ue.click(screen.getByRole('button', { name: /Urgentes/ }));
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    expect(screen.getByText('MSCU1234565')).toBeInTheDocument();
    expect(router.state.location.search).toBe('?urgence=urgent');

    await ue.click(screen.getByRole('button', { name: /Toutes\s*3/ }));
    await ue.click(screen.getByRole('button', { name: 'Détention' }));
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    expect(screen.getByText('TGHU6627192')).toBeInTheDocument();

    await ue.click(screen.getByRole('button', { name: /Urgentes/ }));
    expect(screen.getByText('Aucune alerte pour ce filtre')).toBeInTheDocument();

    await ue.click(screen.getByRole('button', { name: 'Toutes périodes' }));
    await ue.click(screen.getByText('MSCU1234565'));
    expect(await screen.findByText('Dossier')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/dossiers/d-2');
    expect(router.state.location.search).toBe('?onglet=conteneurs');
  });

  it('rassure quand aucune franchise n’est en alerte', async () => {
    apiMock.onGet('/transit/containers/free-time-alerts').reply(200, envelope([]));
    renderPage();
    expect(await screen.findByText('Aucune franchise en alerte')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Suivi des franchises/ })).not.toHaveTextContent(/\d/);
  });

  it('ouvre le référentiel quand une recherche figure dans l’URL', async () => {
    renderPage('/conteneurs?q=CSQU');
    expect(await screen.findByRole('tab', { name: 'Référentiel' })).toHaveAttribute('aria-selected', 'true');
    expect(await screen.findByText('Aucun conteneur ne correspond')).toBeInTheDocument();
  });

  it('affiche la grille des armateurs et la laisse gérer aux seuls responsables', async () => {
    apiMock.onGet('/transit/free-time-grid').reply(
      200,
      envelope([
        {
          id: 'g-1',
          shippingLine: 'MSC',
          demurrageFreeDays: 10,
          demurrageDailyRate: 25000,
          detentionFreeDays: 7,
          detentionDailyRate: null,
          notes: 'Contrat 2026',
          updatedAt: '2026-12-01T10:00:00Z',
          version: 0,
        },
      ]),
    );
    apiMock.onPost('/transit/free-time-grid').reply(201, envelope({ id: 'g-2' }));

    const agent = renderPage('/conteneurs?vue=grille');
    expect(await screen.findByText('MSC')).toBeInTheDocument();
    expect(screen.getByText('10 jours gratuits')).toBeInTheDocument();
    expect(screen.getByText('Tarif non renseigné')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Ajouter un armateur/ })).not.toBeInTheDocument();
    agent.unmount();

    renderPage('/conteneurs?vue=grille', ['TRANSIT_DOSSIER_READ', 'TRANSIT_FREE_TIME_MANAGE']);
    const ue = userEvent.setup();
    await ue.click(await screen.findByRole('button', { name: /Ajouter un armateur/ }));
    const dialog = await screen.findByRole('dialog');
    await ue.click(within(dialog).getByLabelText(/Compagnie maritime/));
    await ue.click(await screen.findByRole('option', { name: 'Maersk' }));
    await ue.type(within(dialog).getByLabelText(/Franchise surestaries/), '7');
    await ue.type(within(dialog).getByLabelText(/Surestaries par jour/), '30 000');
    await ue.type(within(dialog).getByLabelText(/Franchise détention/), '14');
    await ue.click(within(dialog).getByRole('button', { name: 'Ajouter' }));

    await waitFor(() => expect(apiMock.history.post).toHaveLength(1));
    expect(JSON.parse(apiMock.history.post[0]?.data as string)).toEqual({
      shippingLine: 'Maersk',
      demurrageFreeDays: 7,
      demurrageDailyRate: 30000,
      detentionFreeDays: 14,
      detentionDailyRate: null,
      notes: null,
    });
  });
});
