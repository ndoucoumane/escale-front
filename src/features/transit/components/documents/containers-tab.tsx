import * as React from 'react';
import { Link, useNavigate } from 'react-router';
import { Controller, useForm, useWatch, type UseFormRegisterReturn } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Container as ContainerIcon, Pencil, Unlink, Wand2 } from 'lucide-react';
import { z } from 'zod';
import { ConfirmDialog } from '@/components/feedback/confirm-dialog';
import { InlineAlert } from '@/components/feedback/inline-alert';
import { DatePicker } from '@/components/forms/date-picker';
import { FormField } from '@/components/forms/form-field';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import { containerPath } from '@/app/router/paths';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { ErrorCodes, toApiError, type ApiError } from '@/lib/api';
import { businessToday } from '@/lib/business-calendar';
import { formatDate, formatMoney, formatNumber, formatWeightKg } from '@/lib/format';
import { applyFieldErrors } from '@/lib/forms';
import { dossierApi, dossierKeys } from '../../api';
import { CONTAINER_TYPE_LABELS, FREE_TIME_KIND_LABELS, freeTimePresentation } from '../../constants';
import { isContainerNumberFormat, normalizeContainerNumber, parseDecimal } from '../../container-number';
import { documentApi, documentKeys, type ContainerFreeTimeRequest } from '../../documents-api';
import { findGridLine } from '../../free-time';
import type {
  Container,
  ContainerType,
  DossierContainer,
  FreeTime,
  FreeTimeKind,
  ShippingLineFreeTime,
} from '../../types';
import { DocumentCard } from './document-card';
import { RowActions } from './row-actions';
import { useInvalidateDocuments } from './use-invalidate-documents';

const CONTAINER_TYPES = Object.keys(CONTAINER_TYPE_LABELS) as ContainerType[];
const SIZES = ['20', '40', '45', '10'];
const text = (max: number) => z.string().trim().max(max, `${max} caractères maximum.`);
const decimal = z
  .string()
  .refine((v) => !Number.isNaN(parseDecimal(v)), 'Nombre invalide (ex. 12 480,5).')
  .refine((v) => (parseDecimal(v) ?? 1) > 0, 'Doit être positif.');
const count = z
  .string()
  .refine((v) => v.trim() === '' || /^[1-9]\d*$/.test(v.trim()), 'Nombre entier positif attendu.');
const orNull = (value: string) => (value.trim() === '' ? null : value.trim());
const date = z
  .string()
  .refine((v) => v === '' || v <= businessToday(), 'La date ne peut pas être dans le futur.');
const freeDays = z
  .string()
  .refine((v) => v.trim() === '' || (/^\d+$/.test(v.trim()) && Number(v) <= 365), 'Entre 0 et 365 jours.');
const rate = z.string().refine((v) => !Number.isNaN(parseDecimal(v)), 'Montant invalide (ex. 25 000).');

/** Chargement du conteneur pour ce dossier (commun au rattachement et à la modification). */
const loadShape = {
  sealNumber: text(50),
  goodsDescription: text(1000),
  grossWeightKg: decimal,
  packageCount: count,
};

/** Franchise saisie à la main : la compagnie maritime fixe les jours gratuits et le tarif journalier. */
const freeTimeShape = {
  dischargeDate: date,
  demurrageFreeDays: freeDays,
  demurrageDailyRate: rate,
  portExitDate: date,
  detentionFreeDays: freeDays,
  detentionDailyRate: rate,
  emptyReturnDate: date,
};
type FreeTimeValues = z.infer<z.ZodObject<typeof freeTimeShape>>;

/** Débarquement → sortie du port → retour à vide : chaque date suppose la précédente. */
function checkJourney(values: FreeTimeValues, ctx: z.RefinementCtx) {
  const { dischargeDate, portExitDate, emptyReturnDate } = values;
  if (portExitDate && !dischargeDate) {
    ctx.addIssue({ code: 'custom', path: ['portExitDate'], message: "Renseignez d'abord le débarquement." });
  } else if (portExitDate && portExitDate < dischargeDate) {
    ctx.addIssue({
      code: 'custom',
      path: ['portExitDate'],
      message: 'La sortie du port ne peut pas précéder le débarquement.',
    });
  }
  if (emptyReturnDate && !portExitDate) {
    ctx.addIssue({
      code: 'custom',
      path: ['emptyReturnDate'],
      message: "Renseignez d'abord la sortie du port.",
    });
  } else if (emptyReturnDate && emptyReturnDate < portExitDate) {
    ctx.addIssue({
      code: 'custom',
      path: ['emptyReturnDate'],
      message: 'Le retour à vide ne peut pas précéder la sortie du port.',
    });
  }
}

const loadSchema = z.object({ ...loadShape, ...freeTimeShape }).superRefine(checkJourney);

const attachSchema = z
  .object({
    ...loadShape,
    ...freeTimeShape,
    containerNumber: z
      .string()
      .refine(
        isContainerNumberFormat,
        '4 lettres (U, J ou Z en 4e position) suivies de 7 chiffres, ex. CSQU3054383.',
      ),
    containerType: z.string(),
    sizeFeet: z.string(),
    tareWeightKg: decimal,
    maxWeightKg: decimal,
  })
  .superRefine(checkJourney);
type AttachValues = z.infer<typeof attachSchema>;
type LoadValues = z.infer<typeof loadSchema>;

const FREE_TIME_FIELDS = Object.keys(freeTimeShape) as (keyof FreeTimeValues)[];
const LOAD_FIELDS = [
  'sealNumber',
  'goodsDescription',
  'grossWeightKg',
  'packageCount',
  ...FREE_TIME_FIELDS,
] as const;

const integerOrNull = (value: string) => (value.trim() === '' ? null : Number(value.trim()));
const decimalText = (value: number | null) => (value === null ? '' : String(value).replace('.', ','));

function toFreeTimeRequest(values: FreeTimeValues): ContainerFreeTimeRequest {
  return {
    dischargeDate: orNull(values.dischargeDate),
    demurrageFreeDays: integerOrNull(values.demurrageFreeDays),
    demurrageDailyRate: parseDecimal(values.demurrageDailyRate),
    portExitDate: orNull(values.portExitDate),
    detentionFreeDays: integerOrNull(values.detentionFreeDays),
    detentionDailyRate: parseDecimal(values.detentionDailyRate),
    emptyReturnDate: orNull(values.emptyReturnDate),
  };
}

function freeTimeDefaults(association?: DossierContainer): FreeTimeValues {
  return {
    dischargeDate: association?.dischargeDate ?? '',
    demurrageFreeDays: association?.demurrageFreeDays?.toString() ?? '',
    demurrageDailyRate: decimalText(association?.demurrageDailyRate ?? null),
    portExitDate: association?.portExitDate ?? '',
    detentionFreeDays: association?.detentionFreeDays?.toString() ?? '',
    detentionDailyRate: decimalText(association?.detentionDailyRate ?? null),
    emptyReturnDate: association?.emptyReturnDate ?? '',
  };
}

interface FreeTimeSources {
  /** Compagnie du dossier (ou, à défaut, du BL). */
  shippingLine: string | null;
  gridLine: ShippingLineFreeTime | null;
  /** Date de débarquement proposée : arrivée du BL le plus récent, sinon arrivée prévue au dossier. */
  discharge: { date: string; source: string } | null;
  loading: boolean;
}

/** Données qui préremplissent la franchise : grille de l'armateur et date d'arrivée du BL. */
function useFreeTimeSources(dossierId: string): FreeTimeSources {
  const dossier = useQuery({
    queryKey: dossierKeys.detail(dossierId),
    queryFn: () => dossierApi.get(dossierId),
  });
  const bills = useQuery({
    queryKey: documentKeys.billsOfLading(dossierId),
    queryFn: () => documentApi.billsOfLading(dossierId),
  });
  const grid = useQuery({ queryKey: documentKeys.freeTimeGrid, queryFn: documentApi.freeTimeGrid });
  const today = businessToday();

  const shippingLine =
    dossier.data?.shippingLine ?? bills.data?.find((bl) => bl.shippingCompany)?.shippingCompany ?? null;
  // Une date future ne peut pas être saisie : seule une arrivée effective sert de débarquement.
  const arrivedBill = bills.data
    ?.filter((bl) => bl.arrivalDate !== null && bl.arrivalDate <= today)
    .sort((a, b) => (b.arrivalDate ?? '').localeCompare(a.arrivalDate ?? ''))[0];
  const dossierArrival = dossier.data?.arrivalDate;
  const discharge = arrivedBill?.arrivalDate
    ? { date: arrivedBill.arrivalDate, source: `l'arrivée du BL ${arrivedBill.blNumber}` }
    : dossierArrival && dossierArrival <= today
      ? { date: dossierArrival, source: "l'arrivée indiquée sur le dossier" }
      : null;

  return {
    shippingLine,
    gridLine: findGridLine(grid.data, shippingLine),
    discharge,
    // Une erreur sur l'une des sources ne bloque pas la saisie : on renonce simplement au préremplissage.
    loading: [dossier, bills, grid].some((query) => query.isPending && !query.isError),
  };
}

const gridValues = (line: ShippingLineFreeTime) => ({
  demurrageFreeDays: String(line.demurrageFreeDays),
  demurrageDailyRate: decimalText(line.demurrageDailyRate),
  detentionFreeDays: String(line.detentionFreeDays),
  detentionDailyRate: decimalText(line.detentionDailyRate),
});

/** Ce qui a été prérempli, pour que l'agent vérifie avant d'enregistrer. */
function PrefillNotice({ sources }: { sources: FreeTimeSources }) {
  const { shippingLine, gridLine, discharge } = sources;
  if (!gridLine && !discharge && !shippingLine) return null;
  return (
    <InlineAlert tone="info" className="sm:col-span-3">
      {gridLine && <>Franchise préremplie avec la grille {gridLine.shippingLine}. </>}
      {!gridLine && shippingLine && (
        <>{shippingLine} n'est pas dans la grille des armateurs : saisissez la franchise à la main. </>
      )}
      {discharge && (
        <>
          Débarquement prérempli avec {discharge.source} ({formatDate(discharge.date)}).{' '}
        </>
      )}
      {(gridLine || discharge) && 'Vérifiez avant d’enregistrer.'}
    </InlineAlert>
  );
}

function LoadFields({
  register,
  errors,
}: {
  register: (name: keyof LoadValues) => UseFormRegisterReturn;
  errors: Partial<Record<keyof LoadValues, { message?: string }>>;
}) {
  return (
    <>
      <FormField label="N° de scellé" error={errors.sealNumber?.message}>
        {(field) => <Input {...field} {...register('sealNumber')} autoComplete="off" className="font-mono" />}
      </FormField>
      <FormField label="Nombre de colis" error={errors.packageCount?.message}>
        {(field) => <Input {...field} {...register('packageCount')} inputMode="numeric" autoComplete="off" />}
      </FormField>
      <FormField label="Poids brut (kg)" error={errors.grossWeightKg?.message}>
        {(field) => (
          <Input {...field} {...register('grossWeightKg')} inputMode="decimal" autoComplete="off" />
        )}
      </FormField>
      <FormField label="Marchandises" error={errors.goodsDescription?.message} className="sm:col-span-2">
        {(field) => <Textarea {...field} {...register('goodsDescription')} rows={2} />}
      </FormField>
    </>
  );
}

type DateFieldName = 'dischargeDate' | 'portExitDate' | 'emptyReturnDate';
type FieldAria = Parameters<React.ComponentProps<typeof FormField>['children']>[0];

function FreeTimeFields({
  register,
  errors,
  dateInput,
  notice,
  applyGrid,
}: {
  register: (name: keyof FreeTimeValues) => UseFormRegisterReturn;
  errors: Partial<Record<keyof FreeTimeValues, { message?: string }>>;
  /** Champ date contrôlé par le formulaire parent. */
  dateInput: (name: DateFieldName, field: FieldAria) => React.ReactNode;
  notice?: React.ReactNode;
  /** Reprend la grille de l'armateur du dossier (modification d'un conteneur déjà rattaché). */
  applyGrid?: { label: string; onApply: () => void };
}) {
  const dateField = (name: DateFieldName, label: string, hint?: string) => (
    <FormField label={label} error={errors[name]?.message} hint={hint}>
      {(field) => dateInput(name, field)}
    </FormField>
  );
  const daysField = (name: 'demurrageFreeDays' | 'detentionFreeDays', label: string) => (
    <FormField label={label} error={errors[name]?.message}>
      {(field) => <Input {...field} {...register(name)} inputMode="numeric" autoComplete="off" />}
    </FormField>
  );
  const rateField = (name: 'demurrageDailyRate' | 'detentionDailyRate', label: string) => (
    <FormField label={label} error={errors[name]?.message}>
      {(field) => <Input {...field} {...register(name)} inputMode="decimal" autoComplete="off" />}
    </FormField>
  );
  return (
    <div className="grid gap-5 sm:col-span-2 sm:grid-cols-3">
      <div className="flex flex-col gap-2 sm:col-span-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-sm font-semibold">Franchise</p>
          <p className="text-xs text-muted-foreground">
            Jours gratuits et tarifs fixés par la compagnie maritime. Le jour de débarquement compte comme
            premier jour de franchise.
          </p>
        </div>
        {applyGrid && (
          <Button type="button" variant="outline" size="sm" className="shrink-0" onClick={applyGrid.onApply}>
            <Wand2 />
            {applyGrid.label}
          </Button>
        )}
      </div>
      {notice}
      {dateField('dischargeDate', 'Débarquement au port')}
      {daysField('demurrageFreeDays', 'Franchise surestaries (jours)')}
      {rateField('demurrageDailyRate', 'Surestaries par jour (FCFA)')}
      {dateField('portExitDate', 'Sortie du port', 'Fin des surestaries, début de la détention.')}
      {daysField('detentionFreeDays', 'Franchise détention (jours)')}
      {rateField('detentionDailyRate', 'Détention par jour (FCFA)')}
      {dateField('emptyReturnDate', 'Retour du vide au dépôt')}
    </div>
  );
}

/** Conteneur du référentiel correspondant exactement au numéro saisi, s'il existe. */
function useKnownContainer(number: string): { known: Container | null; checking: boolean } {
  const normalized = normalizeContainerNumber(useDebouncedValue(number, 300));
  const valid = isContainerNumberFormat(normalized);
  const search = useQuery({
    queryKey: documentKeys.containerSearch(normalized, 0),
    queryFn: () => documentApi.searchContainers(normalized, 0, 5),
    enabled: valid,
  });
  const known = search.data?.content.find((c) => c.containerNumber === normalized) ?? null;
  return { known: valid ? known : null, checking: valid && search.isFetching };
}

function AttachForm({
  dossierId,
  sources,
  onDone,
}: {
  dossierId: string;
  sources: FreeTimeSources;
  onDone: () => void;
}) {
  const invalidate = useInvalidateDocuments(dossierId);
  const [formError, setFormError] = React.useState<ApiError | null>(null);
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<AttachValues>({
    resolver: zodResolver(attachSchema),
    defaultValues: {
      containerNumber: '',
      containerType: 'DRY',
      sizeFeet: '40',
      tareWeightKg: '',
      maxWeightKg: '',
      sealNumber: '',
      goodsDescription: '',
      grossWeightKg: '',
      packageCount: '',
      ...freeTimeDefaults(),
      ...(sources.gridLine && gridValues(sources.gridLine)),
      ...(sources.discharge && { dischargeDate: sources.discharge.date }),
    },
  });
  const { known, checking } = useKnownContainer(useWatch({ control, name: 'containerNumber' }));

  const mutation = useMutation({
    mutationFn: (values: AttachValues) =>
      documentApi.attachContainer(dossierId, {
        containerNumber: normalizeContainerNumber(values.containerNumber),
        // Conteneur déjà au référentiel : ses caractéristiques sont reprises côté serveur.
        containerType: known ? null : (values.containerType as ContainerType),
        sizeFeet: known ? null : Number(values.sizeFeet),
        tareWeightKg: known ? null : parseDecimal(values.tareWeightKg),
        maxWeightKg: known ? null : parseDecimal(values.maxWeightKg),
        sealNumber: orNull(values.sealNumber),
        goodsDescription: orNull(values.goodsDescription),
        grossWeightKg: parseDecimal(values.grossWeightKg),
        packageCount: values.packageCount.trim() ? Number(values.packageCount) : null,
        ...toFreeTimeRequest(values),
      }),
    meta: { silentError: true, successMessage: 'Conteneur rattaché.' },
    onSuccess: () => {
      invalidate(documentKeys.containers(dossierId));
      invalidate(documentKeys.freeTimeAlerts);
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await mutation.mutateAsync(values);
      onDone();
    } catch (error) {
      const apiError = toApiError(error);
      if (apiError.code === ErrorCodes.DUPLICATE_RESOURCE || apiError.code === ErrorCodes.CONTAINER_IN_USE) {
        setError('containerNumber', { message: apiError.message }, { shouldFocus: true });
      } else if (
        !applyFieldErrors(apiError, setError, [
          ...LOAD_FIELDS,
          'containerNumber',
          'containerType',
          'sizeFeet',
          'tareWeightKg',
          'maxWeightKg',
        ])
      ) {
        setFormError(apiError);
      }
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex min-h-0 flex-col">
      <DialogHeader>
        <DialogTitle>Rattacher un conteneur</DialogTitle>
        <DialogDescription>
          Un conteneur ne peut être rattaché qu'à un seul dossier en cours. Il est enregistré au référentiel
          s'il est nouveau.
        </DialogDescription>
      </DialogHeader>
      <DialogBody className="space-y-5">
        {formError && <InlineAlert tone="danger">{formError.message}</InlineAlert>}
        <div className="grid gap-5 sm:grid-cols-2">
          <FormField
            label="N° de conteneur"
            required
            error={errors.containerNumber?.message}
            hint={checking ? 'Recherche dans le référentiel…' : 'Norme ISO 6346, ex. CSQU3054383.'}
            className="sm:col-span-2"
          >
            {(field) => (
              <Input
                {...field}
                {...register('containerNumber')}
                autoComplete="off"
                className="font-mono uppercase"
              />
            )}
          </FormField>
          {known ? (
            <InlineAlert tone="info" className="sm:col-span-2">
              Conteneur connu : {CONTAINER_TYPE_LABELS[known.containerType]}, {known.sizeFeet} pieds
              {known.tareWeightKg !== null && <>, tare {formatWeightKg(known.tareWeightKg)}</>}
              {known.maxWeightKg !== null && <>, masse maximale {formatWeightKg(known.maxWeightKg)}</>}.
            </InlineAlert>
          ) : (
            <>
              <FormField label="Type de conteneur" required error={errors.containerType?.message}>
                {(field) => (
                  <Controller
                    control={control}
                    name="containerType"
                    render={({ field: { value, onChange } }) => (
                      <Select value={value} onValueChange={onChange}>
                        <SelectTrigger {...field}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {CONTAINER_TYPES.map((type) => (
                            <SelectItem key={type} value={type}>
                              {CONTAINER_TYPE_LABELS[type]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                )}
              </FormField>
              <FormField label="Taille" required error={errors.sizeFeet?.message}>
                {(field) => (
                  <Controller
                    control={control}
                    name="sizeFeet"
                    render={({ field: { value, onChange } }) => (
                      <Select value={value} onValueChange={onChange}>
                        <SelectTrigger {...field}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {SIZES.map((size) => (
                            <SelectItem key={size} value={size}>
                              {size} pieds
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                )}
              </FormField>
              <FormField label="Tare (kg)" error={errors.tareWeightKg?.message}>
                {(field) => (
                  <Input {...field} {...register('tareWeightKg')} inputMode="decimal" autoComplete="off" />
                )}
              </FormField>
              <FormField label="Masse maximale (kg)" error={errors.maxWeightKg?.message}>
                {(field) => (
                  <Input {...field} {...register('maxWeightKg')} inputMode="decimal" autoComplete="off" />
                )}
              </FormField>
            </>
          )}
          <p className="text-sm font-semibold sm:col-span-2">Chargement pour ce dossier</p>
          <LoadFields register={(name) => register(name)} errors={errors} />
          <FreeTimeFields
            register={(name) => register(name)}
            errors={errors}
            notice={<PrefillNotice sources={sources} />}
            dateInput={(name, field) => (
              <Controller
                control={control}
                name={name}
                render={({ field: { value, onChange } }) => (
                  <DatePicker {...field} value={value} onChange={onChange} />
                )}
              />
            )}
          />
        </div>
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={onDone} disabled={isSubmitting}>
          Annuler
        </Button>
        <Button type="submit" loading={isSubmitting}>
          Rattacher
        </Button>
      </DialogFooter>
    </form>
  );
}

function LoadForm({
  dossierId,
  association,
  sources,
  onDone,
}: {
  dossierId: string;
  association: DossierContainer;
  sources: FreeTimeSources;
  onDone: () => void;
}) {
  const invalidate = useInvalidateDocuments(dossierId);
  const [formError, setFormError] = React.useState<ApiError | null>(null);
  const mutation = useMutation({
    mutationFn: (values: LoadValues) =>
      documentApi.updateContainerLoad(dossierId, association.id, {
        sealNumber: orNull(values.sealNumber),
        goodsDescription: orNull(values.goodsDescription),
        grossWeightKg: parseDecimal(values.grossWeightKg),
        packageCount: values.packageCount.trim() ? Number(values.packageCount) : null,
        ...toFreeTimeRequest(values),
        version: association.version,
      }),
    meta: { silentError: true, successMessage: 'Conteneur enregistré.' },
    onSuccess: () => {
      invalidate(documentKeys.containers(dossierId));
      invalidate(documentKeys.freeTimeAlerts);
    },
  });
  const {
    register,
    control,
    handleSubmit,
    setError,
    setValue,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<LoadValues>({
    resolver: zodResolver(loadSchema),
    defaultValues: {
      sealNumber: association.sealNumber ?? '',
      goodsDescription: association.goodsDescription ?? '',
      grossWeightKg:
        association.grossWeightKg === null ? '' : String(association.grossWeightKg).replace('.', ','),
      packageCount: association.packageCount === null ? '' : String(association.packageCount),
      ...freeTimeDefaults(association),
    },
  });

  const { gridLine, discharge } = sources;
  const applyGrid = gridLine && {
    label: `Appliquer la grille ${gridLine.shippingLine}`,
    onApply: () => {
      for (const [name, value] of Object.entries(gridValues(gridLine))) {
        setValue(name as keyof FreeTimeValues, value, { shouldDirty: true, shouldValidate: true });
      }
      if (discharge && !getValues('dischargeDate')) {
        setValue('dischargeDate', discharge.date, { shouldDirty: true, shouldValidate: true });
      }
    },
  };

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await mutation.mutateAsync(values);
      onDone();
    } catch (error) {
      const apiError = toApiError(error);
      if (!applyFieldErrors(apiError, setError, LOAD_FIELDS)) {
        setFormError(apiError);
        if (apiError.code === ErrorCodes.CONCURRENT_MODIFICATION)
          invalidate(documentKeys.containers(dossierId));
      }
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex min-h-0 flex-col">
      <DialogHeader>
        <DialogTitle>Conteneur {association.container.containerNumber}</DialogTitle>
        <DialogDescription>
          Chargement et franchise pour ce dossier. Le conteneur lui-même (type, taille, tare) ne change pas.
        </DialogDescription>
      </DialogHeader>
      <DialogBody className="space-y-5">
        {formError && <InlineAlert tone="danger">{formError.message}</InlineAlert>}
        <div className="grid gap-5 sm:grid-cols-2">
          <LoadFields register={(name) => register(name)} errors={errors} />
          <FreeTimeFields
            register={(name) => register(name)}
            errors={errors}
            applyGrid={applyGrid || undefined}
            dateInput={(name, field) => (
              <Controller
                control={control}
                name={name}
                render={({ field: { value, onChange } }) => (
                  <DatePicker {...field} value={value} onChange={onChange} />
                )}
              />
            )}
          />
        </div>
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={onDone} disabled={isSubmitting}>
          Annuler
        </Button>
        <Button type="submit" loading={isSubmitting}>
          Enregistrer
        </Button>
      </DialogFooter>
    </form>
  );
}

const periodsOf = (association: DossierContainer): [FreeTimeKind, FreeTime][] => [
  ['DEMURRAGE', association.demurrage],
  ['DETENTION', association.detention],
];
const isAlert = (freeTime: FreeTime) => freeTime.status === 'EXPIRING' || freeTime.status === 'EXCEEDED';

/** Situation de chaque période suivie (surestaries, détention), avec sa date limite. */
function FreeTimeCell({ association }: { association: DossierContainer }) {
  const tracked = periodsOf(association).filter(([, freeTime]) => freeTime.status !== 'NOT_TRACKED');
  if (tracked.length === 0) return <span className="text-muted-foreground">Non suivie</span>;
  return (
    <div className="flex flex-col items-start gap-1">
      {tracked.map(([kind, freeTime]) => {
        const { label, tone } = freeTimePresentation(freeTime);
        return (
          <Badge
            key={kind}
            tone={tone}
            title={
              freeTime.lastFreeDay ? `Dernier jour gratuit : ${formatDate(freeTime.lastFreeDay)}` : undefined
            }
          >
            {FREE_TIME_KIND_LABELS[kind]} · {label}
          </Badge>
        );
      })}
    </div>
  );
}

/** Conteneurs dont la franchise arrive à échéance ou est dépassée, en tête de l'onglet. */
function FreeTimeWarning({ containers }: { containers: DossierContainer[] }) {
  const alerts = containers.flatMap((association) =>
    periodsOf(association)
      .filter(([, freeTime]) => isAlert(freeTime))
      .map(([kind, freeTime]) => ({ association, kind, freeTime })),
  );
  if (alerts.length === 0) return null;
  const exceeded = alerts.some(({ freeTime }) => freeTime.status === 'EXCEEDED');
  return (
    <InlineAlert
      tone={exceeded ? 'danger' : 'warning'}
      title={exceeded ? 'Franchise dépassée' : 'Franchise bientôt échue'}
      className="mx-5 mb-4"
    >
      <ul className="space-y-0.5">
        {alerts.map(({ association, kind, freeTime }) => (
          <li key={`${association.id}-${kind}`}>
            <span className="font-mono font-medium">{association.container.containerNumber}</span> ·{' '}
            {FREE_TIME_KIND_LABELS[kind].toLowerCase()} : {freeTimePresentation(freeTime).label.toLowerCase()}
            {freeTime.status === 'EXCEEDED'
              ? freeTime.penaltyAmount !== null && (
                  <>, soit {formatMoney(freeTime.penaltyAmount, 'XOF')} à ce jour</>
                )
              : freeTime.lastFreeDay && <> (jusqu'au {formatDate(freeTime.lastFreeDay)})</>}
            .
          </li>
        ))}
      </ul>
    </InlineAlert>
  );
}

/** Conteneurs rattachés au dossier, avec leur chargement et leur franchise. */
export function ContainersTab({ dossierId, canEdit }: { dossierId: string; canEdit: boolean }) {
  const navigate = useNavigate();
  const invalidate = useInvalidateDocuments(dossierId);
  const containers = useQuery({
    queryKey: documentKeys.containers(dossierId),
    queryFn: () => documentApi.containers(dossierId),
  });
  const [attaching, setAttaching] = React.useState(false);
  const sources = useFreeTimeSources(dossierId);
  const [editing, setEditing] = React.useState<DossierContainer | null>(null);
  const [detaching, setDetaching] = React.useState<DossierContainer | null>(null);
  const detach = useMutation({
    mutationFn: (association: DossierContainer) => documentApi.detachContainer(dossierId, association.id),
    meta: { successMessage: 'Conteneur détaché.' },
    onSuccess: () => {
      invalidate(documentKeys.containers(dossierId));
      invalidate(documentKeys.freeTimeAlerts);
    },
    onSettled: () => setDetaching(null),
  });

  return (
    <>
      <DocumentCard
        title="Conteneurs"
        description="Conteneurs du dossier, chargement et franchise."
        addLabel="Rattacher"
        onAdd={canEdit ? () => setAttaching(true) : undefined}
        query={containers}
        emptyIcon={<ContainerIcon />}
        emptyTitle="Aucun conteneur"
        emptyDescription="Rattachez les conteneurs transportés pour ce dossier."
      >
        <FreeTimeWarning containers={containers.data ?? []} />
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>N° de conteneur</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Scellé</TableHead>
                <TableHead>Marchandises</TableHead>
                <TableHead className="text-right">Poids brut</TableHead>
                <TableHead className="text-right">Colis</TableHead>
                <TableHead>Franchise</TableHead>
                {canEdit && <TableHead className="w-20 text-right">Actions</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {containers.data?.map((association) => (
                <TableRow
                  key={association.id}
                  className="cursor-pointer"
                  onClick={() => navigate(containerPath(association.container.id))}
                >
                  <TableCell>
                    <Link
                      to={containerPath(association.container.id)}
                      className="tabular font-mono font-medium text-brand-800 hover:underline"
                      onClick={(event) => event.stopPropagation()}
                    >
                      {association.container.containerNumber}
                    </Link>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {CONTAINER_TYPE_LABELS[association.container.containerType]} ·{' '}
                    {association.container.sizeFeet}'
                  </TableCell>
                  <TableCell className="font-mono">{association.sealNumber ?? '—'}</TableCell>
                  <TableCell className="max-w-64 truncate">{association.goodsDescription ?? '—'}</TableCell>
                  <TableCell className="tabular text-right whitespace-nowrap">
                    {formatWeightKg(association.grossWeightKg)}
                  </TableCell>
                  <TableCell className="tabular text-right">
                    {formatNumber(association.packageCount)}
                  </TableCell>
                  <TableCell>
                    <FreeTimeCell association={association} />
                  </TableCell>
                  {canEdit && (
                    <TableCell className="text-right">
                      <RowActions
                        label={association.container.containerNumber}
                        actions={[
                          {
                            label: 'Modifier',
                            icon: <Pencil />,
                            onSelect: () => setEditing(association),
                          },
                          {
                            label: 'Détacher du dossier',
                            icon: <Unlink />,
                            onSelect: () => setDetaching(association),
                            destructive: true,
                          },
                        ]}
                      />
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </DocumentCard>

      <Dialog open={attaching} onOpenChange={setAttaching}>
        <DialogContent size="lg">
          {attaching &&
            (sources.loading ? (
              <div className="space-y-3 p-6" aria-busy="true">
                <Skeleton className="h-6 w-48" />
                <Skeleton className="h-40 w-full" />
              </div>
            ) : (
              <AttachForm dossierId={dossierId} sources={sources} onDone={() => setAttaching(false)} />
            ))}
        </DialogContent>
      </Dialog>
      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent size="lg">
          {editing && (
            <LoadForm
              dossierId={dossierId}
              association={editing}
              sources={sources}
              onDone={() => setEditing(null)}
            />
          )}
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={detaching !== null}
        onOpenChange={(open) => !open && setDetaching(null)}
        title={`Détacher ${detaching?.container.containerNumber ?? ''} ?`}
        description="Le conteneur est retiré du dossier mais reste au référentiel, avec son historique."
        confirmLabel="Détacher"
        destructive
        loading={detach.isPending}
        onConfirm={() => detaching && detach.mutate(detaching)}
      />
    </>
  );
}
