import { api, toPageParams, type IsoDate, type Page, type PageRequest, type Uuid } from '@/lib/api';
import type { DossierPriority, DossierSortField, DossierStatus, DossierType, TransitDossier } from './types';

/** Critères de `GET /transit/dossiers` (dates `AAAA-MM-JJ`, bornes incluses, fuseau métier). */
export interface DossierSearchParams {
  dossierNumber?: string;
  clientId?: Uuid;
  dossierType?: DossierType;
  status?: readonly DossierStatus[];
  priority?: DossierPriority;
  assignedUserId?: Uuid;
  createdFrom?: IsoDate;
  createdTo?: IsoDate;
  /** `false` (défaut) : non archivés ; `true` : archivés uniquement. */
  archived?: boolean;
}

export const dossierKeys = {
  all: ['dossiers'] as const,
  list: (params: DossierSearchParams, page: PageRequest<DossierSortField>) =>
    [...dossierKeys.all, 'list', params, page] as const,
  count: (params: DossierSearchParams) => [...dossierKeys.all, 'count', params] as const,
};

export const dossierApi = {
  search: (params: DossierSearchParams = {}, page: PageRequest<DossierSortField> = {}) =>
    api.get<Page<TransitDossier>>('/transit/dossiers', { params: { ...params, ...toPageParams(page) } }),

  /** Nombre exact de dossiers correspondant aux critères (une page d'un élément suffit). */
  count: async (params: DossierSearchParams = {}) =>
    (await dossierApi.search(params, { size: 1 })).totalElements,
};
