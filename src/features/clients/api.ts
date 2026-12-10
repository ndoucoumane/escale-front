import { api, toPageParams, type Page, type PageRequest } from '@/lib/api';
import type { Client, ClientStatus, ClientType } from './types';

/** Critères de `GET /clients`. */
export interface ClientSearchParams {
  /** Recherche libre (code, raison sociale…). */
  q?: string;
  clientType?: ClientType;
  status?: ClientStatus;
  city?: string;
}

export const clientKeys = {
  all: ['clients'] as const,
  count: (params: ClientSearchParams) => [...clientKeys.all, 'count', params] as const,
};

export const clientApi = {
  search: (params: ClientSearchParams = {}, page: PageRequest = {}) =>
    api.get<Page<Client>>('/clients', { params: { ...params, ...toPageParams(page) } }),

  count: async (params: ClientSearchParams = {}) =>
    (await clientApi.search(params, { size: 1 })).totalElements,
};
