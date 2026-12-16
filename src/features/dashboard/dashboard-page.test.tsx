import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MockAdapter from 'axios-mock-adapter';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { http } from '@/lib/api/http-client';
import { AuthContext, type AuthContextValue } from '@/features/auth/auth-context';
import { satisfies } from '@/features/auth/permissions';
import type { CurrentUser } from '@/features/auth/types';
import DashboardPage from './dashboard-page';

const envelope = <T,>(data: T) => ({ success: true, message: null, data, timestamp: '2026-12-10T08:00:00Z' });
const page = (totalElements: number) =>
  envelope({ content: [], page: 0, size: 1, totalElements, totalPages: 1, first: true, last: true });

const statusTotals: Record<string, number> = { OPEN: 4, IN_PROGRESS: 7, BLOCKED: 2, COMPLETED: 3 };

function renderDashboard(permissions: string[]) {
  const user: CurrentUser = {
    id: 'u-1',
    email: 'awa.diop@escale.sn',
    firstName: 'Awa',
    lastName: 'Diop',
    phone: null,
    roles: [],
    permissions,
    lastLoginAt: null,
    passwordChangedAt: null,
  };
  const granted = new Set(permissions);
  const auth: AuthContextValue = {
    status: 'authenticated',
    user,
    sessionEndedReason: null,
    signedOut: false,
    permissions: granted,
    login: async () => {},
    logout: async () => {},
    can: (requirement) => satisfies(granted, requirement),
  };
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <AuthContext.Provider value={auth}>
        <MemoryRouter>
          <DashboardPage />
        </MemoryRouter>
      </AuthContext.Provider>
    </QueryClientProvider>,
  );
}

describe('Tableau de bord', () => {
  let apiMock: MockAdapter;

  beforeEach(() => {
    apiMock = new MockAdapter(http);
    apiMock.onGet('/transit/dossiers').reply((config) => {
      const params = (config.params ?? {}) as { status?: string[]; createdFrom?: string };
      if (params.status) return [200, page(statusTotals[params.status[0] ?? ''] ?? 0)];
      if (params.createdFrom) return [200, page(1)];
      return [200, page(0)];
    });
    apiMock.onGet('/clients').reply(200, page(12));
  });

  afterEach(() => apiMock.restore());

  it('affiche des comptages exacts issus de recherches filtrées', async () => {
    renderDashboard(['TRANSIT_DOSSIER_READ', 'CLIENT_READ']);

    const kpis = screen.getByRole('region', { name: 'Indicateurs clés' });
    // Actifs = ouverts + en cours + bloqués.
    expect(await within(kpis).findByText('13')).toBeInTheDocument();
    expect(within(kpis).getByText('7')).toBeInTheDocument();
    expect(within(kpis).getByText('2')).toBeInTheDocument();
    expect(await within(kpis).findByText('12')).toBeInTheDocument();
    expect(await screen.findByText('Aucun dossier pour le moment')).toBeInTheDocument();
  });

  it('recherche les derniers dossiers par numéro', async () => {
    renderDashboard(['TRANSIT_DOSSIER_READ']);
    const ue = userEvent.setup();

    await ue.type(screen.getByRole('searchbox', { name: 'Rechercher un dossier par numéro' }), '2026-00012');
    // Recherche temporisée (350 ms) : marge pour une suite de tests chargée.
    expect(
      await screen.findByText('Aucun dossier ne correspond', undefined, { timeout: 3000 }),
    ).toBeInTheDocument();
    const search = apiMock.history.get.find(
      (request) => (request.params as { dossierNumber?: string } | undefined)?.dossierNumber,
    );
    expect(search?.params).toMatchObject({ dossierNumber: '2026-00012', size: 6 });
  });

  it("n'interroge pas l'API sans la permission de lecture des dossiers", () => {
    renderDashboard([]);
    expect(screen.getByText('Aucun indicateur disponible')).toBeInTheDocument();
    expect(apiMock.history.get).toHaveLength(0);
  });
});
