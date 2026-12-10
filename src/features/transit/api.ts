import { api, toPageParams, type IsoDate, type Page, type PageRequest, type Uuid } from '@/lib/api';
import type {
  DossierPriority,
  DossierSortField,
  DossierStatus,
  DossierStatusHistoryEntry,
  DossierType,
  TransitDossier,
  TransportMode,
} from './types';

/** Critères de `GET /transit/dossiers` (dates `AAAA-MM-JJ`, bornes incluses, fuseau métier). */
export interface DossierSearchParams {
  /** Fragments de numéro : dossier, déclaration, BL, conteneur. */
  dossierNumber?: string;
  declarationNumber?: string;
  blNumber?: string;
  containerNumber?: string;
  clientId?: Uuid;
  dossierType?: DossierType;
  transportMode?: TransportMode;
  status?: readonly DossierStatus[];
  priority?: DossierPriority;
  assignedUserId?: Uuid;
  createdFrom?: IsoDate;
  createdTo?: IsoDate;
  /** `false` (défaut) : non archivés ; `true` : archivés uniquement. */
  archived?: boolean;
}

/** Corps de `POST /transit/dossiers` ; `PUT` y ajoute la livraison effective et la version lue. */
export interface DossierRequest {
  clientId: Uuid;
  dossierType: DossierType;
  transportMode: TransportMode;
  operationType: string | null;
  subject: string;
  goodsDescription: string | null;
  originCountry: string | null;
  destinationCountry: string | null;
  portOfLoading: string | null;
  portOfDischarge: string | null;
  vesselName: string | null;
  departureDate: IsoDate | null;
  arrivalDate: IsoDate | null;
  estimatedDeliveryDate: IsoDate | null;
  priority: DossierPriority;
  assignedUserId: Uuid | null;
  notes: string | null;
}

export interface DossierUpdateRequest extends DossierRequest {
  actualDeliveryDate: IsoDate | null;
  version: number;
}

export interface ChangeStatusRequest {
  status: DossierStatus;
  reason: string | null;
  version: number;
}

export const dossierKeys = {
  all: ['dossiers'] as const,
  list: (params: DossierSearchParams, page: PageRequest<DossierSortField>) =>
    [...dossierKeys.all, 'list', params, page] as const,
  count: (params: DossierSearchParams) => [...dossierKeys.all, 'count', params] as const,
  detail: (id: Uuid) => [...dossierKeys.all, 'detail', id] as const,
  history: (id: Uuid) => [...dossierKeys.all, 'history', id] as const,
};

export const dossierApi = {
  search: (params: DossierSearchParams = {}, page: PageRequest<DossierSortField> = {}) =>
    api.get<Page<TransitDossier>>('/transit/dossiers', { params: { ...params, ...toPageParams(page) } }),

  /** Nombre exact de dossiers correspondant aux critères (une page d'un élément suffit). */
  count: async (params: DossierSearchParams = {}) =>
    (await dossierApi.search(params, { size: 1 })).totalElements,

  get: (id: Uuid) => api.get<TransitDossier>(`/transit/dossiers/${id}`),
  getByNumber: (dossierNumber: string) =>
    api.get<TransitDossier>(`/transit/dossiers/reference/${encodeURIComponent(dossierNumber)}`),
  create: (request: DossierRequest) => api.post<TransitDossier, DossierRequest>('/transit/dossiers', request),
  update: (id: Uuid, request: DossierUpdateRequest) =>
    api.put<TransitDossier, DossierUpdateRequest>(`/transit/dossiers/${id}`, request),
  changeStatus: (id: Uuid, request: ChangeStatusRequest) =>
    api.patch<TransitDossier, ChangeStatusRequest>(`/transit/dossiers/${id}/status`, request),
  archive: (id: Uuid) => api.patch<TransitDossier>(`/transit/dossiers/${id}/archive`),
  history: (id: Uuid) => api.get<DossierStatusHistoryEntry[]>(`/transit/dossiers/${id}/history`),
};
