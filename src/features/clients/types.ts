import type { IsoInstant, Uuid } from '@/lib/api';

export type ClientType = 'COMPANY' | 'INDIVIDUAL' | 'PUBLIC_INSTITUTION' | 'NGO' | 'OTHER';
export type ClientStatus = 'ACTIVE' | 'INACTIVE';

/** `ClientSummaryResponse` */
export interface ClientSummary {
  id: Uuid;
  code: string;
  companyName: string;
  status: ClientStatus;
}

/** `ClientResponse` */
export interface Client {
  id: Uuid;
  code: string;
  companyName: string;
  clientType: ClientType;
  ninea: string | null;
  nif: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  city: string | null;
  countryCode: string;
  status: ClientStatus;
  notes: string | null;
  version: number;
  createdAt: IsoInstant;
  updatedAt: IsoInstant;
}

/** `ClientContactResponse` */
export interface ClientContact {
  id: Uuid;
  clientId: Uuid;
  firstName: string;
  lastName: string;
  jobTitle: string | null;
  email: string | null;
  phone: string | null;
  primary: boolean;
  createdAt: IsoInstant;
  updatedAt: IsoInstant;
}
