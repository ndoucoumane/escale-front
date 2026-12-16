import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MockAdapter from 'axios-mock-adapter';
import { toast } from 'sonner';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Toaster } from '@/components/ui/sonner';
import { http } from '@/lib/api/http-client';
import { envelope, renderApp } from '@/test/render-app';
import { FreeTimeNotifier } from './components/free-time-notifier';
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

function renderNotifier() {
  return renderApp({
    permissions: ['TRANSIT_DOSSIER_READ'],
    routes: [
      {
        path: '/',
        element: (
          <>
            <Toaster />
            <FreeTimeNotifier />
          </>
        ),
      },
      { path: '/dossiers/:id', element: <p>Dossier ouvert</p> },
    ],
    initialPath: '/',
  });
}

describe('Notifications de franchise', () => {
  let apiMock: MockAdapter;

  beforeEach(() => {
    localStorage.clear();
    apiMock = new MockAdapter(http);
    apiMock.onGet('/transit/containers/free-time-alerts').reply(
      200,
      envelope([
        alert({}),
        alert({
          associationId: 'a-2',
          containerNumber: 'MSCU1234565',
          dossierId: 'd-2',
          dossierNumber: 'ESC-2026-00002',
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
          status: 'EXPIRING',
          daysRemaining: 3,
          daysExceeded: 0,
        }),
      ]),
    );
  });

  afterEach(() => {
    apiMock.restore();
    // Le magasin de notifications est global : on repart d'une pile vide à chaque test.
    toast.dismiss();
  });

  it('affiche les franchises dépassées ou urgentes jusqu’à ce qu’on les ferme', async () => {
    renderNotifier();

    const late = (await screen.findByText('MSKU9070323 · Surestaries')).closest('li');
    expect(late).toHaveTextContent(
      /Dépassée de 5 jours · 125\s000\sF\s?CFA à ce jour · Dossier ESC-2026-00001/,
    );
    const soon = screen.getByText('MSCU1234565 · Surestaries').closest('li');
    expect(soon).toHaveTextContent(/Plus que 1 jour de franchise · jusqu'au 15\/12\/2026 · .*circuit rouge/);
    // « À surveiller » (3 jours) : pas de notification.
    expect(screen.queryByText(/TGHU6627192/)).not.toBeInTheDocument();

    const ue = userEvent.setup();
    await ue.click(within(late as HTMLElement).getByRole('button', { name: /Close|Fermer/i }));
    await waitFor(() => expect(screen.queryByText('MSKU9070323 · Surestaries')).not.toBeInTheDocument());
    expect(JSON.parse(localStorage.getItem('escale.free-time.snoozed') ?? '{}')).toHaveProperty([
      'a-1:DEMURRAGE:critical',
    ]);
  });

  it('ouvre le dossier depuis la notification', async () => {
    const { router } = renderNotifier();
    const ue = userEvent.setup();
    const soon = (await screen.findByText('MSCU1234565 · Surestaries')).closest('li') as HTMLElement;
    await ue.click(within(soon).getByRole('button', { name: 'Voir le dossier' }));
    expect(await screen.findByText('Dossier ouvert')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/dossiers/d-2');
  });

  it('ne réaffiche pas une alerte mise en sourdine', async () => {
    localStorage.setItem(
      'escale.free-time.snoozed',
      JSON.stringify({ 'a-1:DEMURRAGE:critical': Date.now() + 60_000 }),
    );
    renderNotifier();
    expect(await screen.findByText('MSCU1234565 · Surestaries')).toBeInTheDocument();
    expect(screen.queryByText('MSKU9070323 · Surestaries')).not.toBeInTheDocument();
  });
});
