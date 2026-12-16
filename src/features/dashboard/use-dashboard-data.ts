import { keepPreviousData, useQueries, useQuery } from '@tanstack/react-query';
import { clientApi, clientKeys } from '@/features/clients/api';
import { DOSSIER_STATUSES } from '@/features/transit/constants';
import { dossierApi, dossierKeys, type DossierSearchParams } from '@/features/transit/api';
import type { DossierStatus } from '@/features/transit/types';
import { recentMonths } from '@/lib/business-calendar';

/**
 * Indicateurs du tableau de bord. Faute d'endpoint statistique côté backend, chaque valeur est un
 * comptage exact (`totalElements` d'une recherche filtrée) : aucune donnée n'est estimée.
 */

export const MONTHS_SHOWN = 6;

export function useStatusCounts(enabled: boolean) {
  return useQueries({
    queries: DOSSIER_STATUSES.map((status) => {
      const params: DossierSearchParams = { status: [status] };
      return {
        queryKey: dossierKeys.count(params),
        queryFn: () => dossierApi.count(params),
        enabled,
      };
    }),
    combine: (results) => ({
      data: results.every((r) => r.data !== undefined)
        ? (Object.fromEntries(DOSSIER_STATUSES.map((s, i) => [s, results[i]?.data ?? 0])) as Record<
            DossierStatus,
            number
          >)
        : undefined,
      isPending: results.some((r) => r.isPending),
      error: results.find((r) => r.error)?.error ?? null,
      refetch: () => results.forEach((r) => void r.refetch()),
    }),
  });
}

export function useMonthlyCreations(enabled: boolean) {
  const months = recentMonths(MONTHS_SHOWN);
  return useQueries({
    queries: months.map((month) => {
      const params: DossierSearchParams = { createdFrom: month.from, createdTo: month.to };
      return {
        queryKey: dossierKeys.count(params),
        queryFn: () => dossierApi.count(params),
        enabled,
      };
    }),
    combine: (results) => ({
      data: results.every((r) => r.data !== undefined)
        ? months.map((month, i) => ({ ...month, count: results[i]?.data ?? 0 }))
        : undefined,
      isPending: results.some((r) => r.isPending),
      error: results.find((r) => r.error)?.error ?? null,
      refetch: () => results.forEach((r) => void r.refetch()),
    }),
  });
}

export function useActiveClientCount(enabled: boolean) {
  return useQuery({
    queryKey: clientKeys.count({ status: 'ACTIVE' }),
    queryFn: () => clientApi.count({ status: 'ACTIVE' }),
    enabled,
  });
}

export const RECENT_DOSSIERS_SHOWN = 6;

/** Derniers dossiers modifiés, éventuellement filtrés par fragment de numéro. */
export function useRecentDossiers(enabled: boolean, dossierNumber = '') {
  const page = { size: RECENT_DOSSIERS_SHOWN, sort: { field: 'updatedAt', direction: 'desc' } } as const;
  const params: DossierSearchParams = dossierNumber ? { dossierNumber } : {};
  return useQuery({
    queryKey: dossierKeys.list(params, page),
    queryFn: () => dossierApi.search(params, page),
    enabled,
    placeholderData: keepPreviousData,
  });
}
