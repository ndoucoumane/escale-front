import { z } from 'zod';
import type { ClientSummary } from '@/features/clients/types';
import { businessToday } from '@/lib/business-calendar';
import type { DossierRequest, DossierUpdateRequest } from './api';
import { DOSSIER_PRIORITIES, DOSSIER_TYPES, TRANSPORT_MODES } from './constants';
import type { DossierPriority, DossierType, TransitDossier, TransportMode } from './types';

/** Valeur des listes facultatives (Radix Select n'accepte pas la chaîne vide). */
export const NONE = 'NONE';

const optionalText = (max: number) => z.string().trim().max(max, `${max} caractères maximum.`);
const optionalDate = z.string();

const clientSummarySchema = z.object({
  id: z.string(),
  code: z.string(),
  companyName: z.string(),
  status: z.enum(['ACTIVE', 'INACTIVE']),
});

/** Règles de `CreateTransitDossierRequest` / `UpdateTransitDossierRequest` et de cohérence des dates. */
export const dossierSchema = z
  .object({
    client: clientSummarySchema.nullable(),
    dossierType: z.enum(DOSSIER_TYPES as [DossierType, ...DossierType[]]),
    transportMode: z.enum(TRANSPORT_MODES as [TransportMode, ...TransportMode[]]),
    operationType: optionalText(100),
    subject: z.string().trim().min(1, "Saisissez l'objet du dossier.").max(200, '200 caractères maximum.'),
    goodsDescription: optionalText(2000),
    originCountry: z.string(),
    destinationCountry: z.string(),
    portOfLoading: optionalText(100),
    portOfDischarge: optionalText(100),
    vesselName: optionalText(100),
    departureDate: optionalDate,
    arrivalDate: optionalDate,
    estimatedDeliveryDate: optionalDate,
    actualDeliveryDate: optionalDate,
    priority: z.enum(DOSSIER_PRIORITIES as [DossierPriority, ...DossierPriority[]]),
    assignedUserId: z.string(),
    notes: optionalText(4000),
  })
  .superRefine((v, ctx) => {
    if (v.client === null) {
      ctx.addIssue({ code: 'custom', path: ['client'], message: 'Choisissez le client du dossier.' });
    }
    // Comparaison lexicale valable pour des dates AAAA-MM-JJ.
    const before = (a: string, b: string) => a !== '' && b !== '' && a < b;
    if (before(v.arrivalDate, v.departureDate)) {
      ctx.addIssue({ code: 'custom', path: ['arrivalDate'], message: "L'arrivée précède le départ." });
    }
    if (before(v.estimatedDeliveryDate, v.departureDate)) {
      ctx.addIssue({
        code: 'custom',
        path: ['estimatedDeliveryDate'],
        message: 'La livraison prévue précède le départ.',
      });
    }
    if (before(v.actualDeliveryDate, v.departureDate)) {
      ctx.addIssue({
        code: 'custom',
        path: ['actualDeliveryDate'],
        message: 'La livraison effective précède le départ.',
      });
    }
    if (v.actualDeliveryDate !== '' && v.actualDeliveryDate > businessToday()) {
      ctx.addIssue({
        code: 'custom',
        path: ['actualDeliveryDate'],
        message: 'La livraison effective ne peut pas être dans le futur.',
      });
    }
  });

export type DossierFormValues = z.infer<typeof dossierSchema>;

/** Champs du formulaire ; `client` correspond au champ `clientId` de l'API. */
export const DOSSIER_FIELDS = [
  'dossierType',
  'transportMode',
  'operationType',
  'subject',
  'goodsDescription',
  'originCountry',
  'destinationCountry',
  'portOfLoading',
  'portOfDischarge',
  'vesselName',
  'departureDate',
  'arrivalDate',
  'estimatedDeliveryDate',
  'actualDeliveryDate',
  'priority',
  'assignedUserId',
  'notes',
] as const;

export function toDossierFormValues(
  dossier: TransitDossier | null,
  client: ClientSummary | null,
): DossierFormValues {
  return {
    client: dossier?.client ?? client,
    dossierType: dossier?.dossierType ?? 'IMPORT',
    transportMode: dossier?.transportMode ?? 'MARITIME',
    operationType: dossier?.operationType ?? '',
    subject: dossier?.subject ?? '',
    goodsDescription: dossier?.goodsDescription ?? '',
    originCountry: dossier?.originCountry ?? NONE,
    destinationCountry: dossier?.destinationCountry ?? NONE,
    portOfLoading: dossier?.portOfLoading ?? '',
    portOfDischarge: dossier?.portOfDischarge ?? '',
    vesselName: dossier?.vesselName ?? '',
    departureDate: dossier?.departureDate ?? '',
    arrivalDate: dossier?.arrivalDate ?? '',
    estimatedDeliveryDate: dossier?.estimatedDeliveryDate ?? '',
    actualDeliveryDate: dossier?.actualDeliveryDate ?? '',
    priority: dossier?.priority ?? 'NORMAL',
    assignedUserId: dossier?.assignedUser?.id ?? NONE,
    notes: dossier?.notes ?? '',
  };
}

const orNull = (value: string) => (value === '' || value === NONE ? null : value);

export function toDossierRequest(values: DossierFormValues): DossierRequest {
  return {
    clientId: values.client?.id ?? '',
    dossierType: values.dossierType,
    transportMode: values.transportMode,
    operationType: orNull(values.operationType),
    subject: values.subject,
    goodsDescription: orNull(values.goodsDescription),
    originCountry: orNull(values.originCountry),
    destinationCountry: orNull(values.destinationCountry),
    portOfLoading: orNull(values.portOfLoading),
    portOfDischarge: orNull(values.portOfDischarge),
    vesselName: orNull(values.vesselName),
    departureDate: orNull(values.departureDate),
    arrivalDate: orNull(values.arrivalDate),
    estimatedDeliveryDate: orNull(values.estimatedDeliveryDate),
    priority: values.priority,
    assignedUserId: orNull(values.assignedUserId),
    notes: orNull(values.notes),
  };
}

export function toDossierUpdateRequest(values: DossierFormValues, version: number): DossierUpdateRequest {
  return { ...toDossierRequest(values), actualDeliveryDate: orNull(values.actualDeliveryDate), version };
}
