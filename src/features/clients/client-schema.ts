import { z } from 'zod';
import { PHONE_PATTERN } from '@/features/users/constants';
import type { ClientRequest } from './api';
import { CLIENT_TYPES, isValidFiscalIdentifier } from './constants';
import type { Client, ClientType } from './types';

const optionalText = (max: number) => z.string().trim().max(max, `${max} caractères maximum.`);

const fiscalIdentifier = (label: string) =>
  optionalText(30).refine(
    (value) => value === '' || isValidFiscalIdentifier(value),
    `${label} invalide : 5 à 20 lettres ou chiffres (séparateurs ignorés).`,
  );

/** Règles de `CreateClientRequest` / `UpdateClientRequest`, avec les messages en français. */
export const clientSchema = z.object({
  companyName: z
    .string()
    .trim()
    .min(1, 'Saisissez la raison sociale ou le nom.')
    .max(200, '200 caractères maximum.'),
  clientType: z.enum(CLIENT_TYPES as [ClientType, ...ClientType[]], {
    error: 'Choisissez le type de client.',
  }),
  ninea: fiscalIdentifier('NINEA'),
  nif: fiscalIdentifier('NIF'),
  email: optionalText(254).refine(
    (value) => value === '' || z.email().safeParse(value).success,
    'Adresse e-mail invalide.',
  ),
  phone: optionalText(30).refine(
    (value) => value === '' || PHONE_PATTERN.test(value),
    'Numéro de téléphone invalide.',
  ),
  address: optionalText(255),
  city: optionalText(100),
  countryCode: z.string().regex(/^[A-Z]{2}$/, 'Choisissez un pays.'),
  notes: optionalText(2000),
});

export type ClientFormValues = z.infer<typeof clientSchema>;

export const CLIENT_FIELDS = [
  'companyName',
  'clientType',
  'ninea',
  'nif',
  'email',
  'phone',
  'address',
  'city',
  'countryCode',
  'notes',
] as const;

export function toClientFormValues(client: Client | null, defaultCountry: string): ClientFormValues {
  return {
    companyName: client?.companyName ?? '',
    clientType: client?.clientType ?? 'COMPANY',
    ninea: client?.ninea ?? '',
    nif: client?.nif ?? '',
    email: client?.email ?? '',
    phone: client?.phone ?? '',
    address: client?.address ?? '',
    city: client?.city ?? '',
    countryCode: client?.countryCode ?? defaultCountry,
    notes: client?.notes ?? '',
  };
}

/** Champs facultatifs vides → `null`, comme l'attend l'API. */
export function toClientRequest(values: ClientFormValues): ClientRequest {
  const orNull = (value: string) => (value === '' ? null : value);
  return {
    companyName: values.companyName,
    clientType: values.clientType,
    ninea: orNull(values.ninea),
    nif: orNull(values.nif),
    email: orNull(values.email),
    phone: orNull(values.phone),
    address: orNull(values.address),
    city: orNull(values.city),
    countryCode: values.countryCode,
    notes: orNull(values.notes),
  };
}
