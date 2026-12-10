import type { StatusPresentation } from '@/types/status';
import type { ClientStatus, ClientType } from './types';

export const CLIENT_TYPES: readonly ClientType[] = [
  'COMPANY',
  'INDIVIDUAL',
  'PUBLIC_INSTITUTION',
  'NGO',
  'OTHER',
];

export const CLIENT_TYPE_LABELS: Record<ClientType, string> = {
  COMPANY: 'Entreprise',
  INDIVIDUAL: 'Particulier',
  PUBLIC_INSTITUTION: 'Institution publique',
  NGO: 'ONG',
  OTHER: 'Autre',
};

export const CLIENT_STATUS: Record<ClientStatus, StatusPresentation> = {
  ACTIVE: { label: 'Actif', tone: 'success' },
  INACTIVE: { label: 'Inactif', tone: 'muted' },
};

/** NINEA / NIF : 5 à 20 lettres ou chiffres, séparateurs ignorés (`ClientService.fiscalIdentifier`). */
export function isValidFiscalIdentifier(value: string): boolean {
  return /^[A-Z0-9]{5,20}$/.test(value.toUpperCase().replace(/[^A-Za-z0-9]/g, ''));
}
