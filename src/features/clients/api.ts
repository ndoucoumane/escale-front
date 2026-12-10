import { api, toPageParams, type Page, type PageRequest, type Uuid } from '@/lib/api';
import type { TransitDossier } from '@/features/transit/types';
import type { Client, ClientContact, ClientStatus, ClientType } from './types';

export type ClientSortField =
  'code' | 'companyName' | 'clientType' | 'status' | 'city' | 'countryCode' | 'createdAt' | 'updatedAt';

/** Critères de `GET /clients`. */
export interface ClientSearchParams {
  /** Recherche dans le code, la raison sociale, le NINEA, le NIF et l'e-mail. */
  q?: string;
  clientType?: ClientType;
  status?: ClientStatus;
  city?: string;
  countryCode?: string;
}

/** Corps de `POST /clients` ; `PUT` y ajoute la version lue (verrouillage optimiste). */
export interface ClientRequest {
  companyName: string;
  clientType: ClientType;
  ninea: string | null;
  nif: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  city: string | null;
  countryCode: string;
  notes: string | null;
}

/** `ClientContactRequest` (e-mail ou téléphone obligatoire). */
export interface ClientContactRequest {
  firstName: string;
  lastName: string;
  jobTitle: string | null;
  email: string | null;
  phone: string | null;
  primary: boolean;
}

export const clientKeys = {
  all: ['clients'] as const,
  list: (params: ClientSearchParams, page: PageRequest<ClientSortField>) =>
    [...clientKeys.all, 'list', params, page] as const,
  count: (params: ClientSearchParams) => [...clientKeys.all, 'count', params] as const,
  detail: (id: Uuid) => [...clientKeys.all, 'detail', id] as const,
  contacts: (id: Uuid) => [...clientKeys.all, 'contacts', id] as const,
  dossiers: (id: Uuid, page: PageRequest) => [...clientKeys.all, 'dossiers', id, page] as const,
};

export const clientApi = {
  search: (params: ClientSearchParams = {}, page: PageRequest<ClientSortField> = {}) =>
    api.get<Page<Client>>('/clients', { params: { ...params, ...toPageParams(page) } }),
  count: async (params: ClientSearchParams = {}) =>
    (await clientApi.search(params, { size: 1 })).totalElements,
  get: (id: Uuid) => api.get<Client>(`/clients/${id}`),
  create: (request: ClientRequest) => api.post<Client, ClientRequest>('/clients', request),
  update: (id: Uuid, request: ClientRequest & { version: number }) =>
    api.put<Client>(`/clients/${id}`, request),
  activate: (id: Uuid) => api.patch<Client>(`/clients/${id}/activate`),
  deactivate: (id: Uuid) => api.patch<Client>(`/clients/${id}/deactivate`),

  contacts: (id: Uuid) => api.get<ClientContact[]>(`/clients/${id}/contacts`),
  addContact: (id: Uuid, request: ClientContactRequest) =>
    api.post<ClientContact, ClientContactRequest>(`/clients/${id}/contacts`, request),
  updateContact: (id: Uuid, contactId: Uuid, request: ClientContactRequest) =>
    api.put<ClientContact, ClientContactRequest>(`/clients/${id}/contacts/${contactId}`, request),
  deleteContact: (id: Uuid, contactId: Uuid) => api.delete(`/clients/${id}/contacts/${contactId}`),

  /** Dossiers du client, archivés compris (requiert aussi TRANSIT_DOSSIER_READ). */
  dossiers: (id: Uuid, page: PageRequest = {}) =>
    api.get<Page<TransitDossier>>(`/clients/${id}/dossiers`, { params: toPageParams(page) }),
};
