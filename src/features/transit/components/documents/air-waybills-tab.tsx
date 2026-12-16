import * as React from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Pencil, Plane, Trash2 } from 'lucide-react';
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ErrorCodes, toApiError, type ApiError } from '@/lib/api';
import { formatDate, formatDateTime, formatNumber, formatWeightKg } from '@/lib/format';
import { applyFieldErrors } from '@/lib/forms';
import { AWB_TYPE_LABELS, AWB_TYPE_SHORT_LABELS } from '../../constants';
import { parseDecimal } from '../../container-number';
import { documentApi, documentKeys, type AirWaybillRequest } from '../../documents-api';
import type { AirWaybill, AirWaybillType } from '../../types';
import { AttachmentList, AttachmentsField } from './attachments';
import { DetailsSheet } from './details-sheet';
import { DocumentCard } from './document-card';
import { RowActions } from './row-actions';
import { reportAttachmentFailures, useAttachmentDraft } from './use-attachment-draft';
import { useInvalidateDocuments } from './use-invalidate-documents';

const AWB_TYPES = Object.keys(AWB_TYPE_LABELS) as AirWaybillType[];
const text = (max: number) => z.string().trim().max(max, `${max} caractères maximum.`);
const weight = z
  .string()
  .refine((v) => !Number.isNaN(parseDecimal(v)), 'Nombre invalide (ex. 350,5).')
  .refine((v) => (parseDecimal(v) ?? 1) > 0, 'Doit être positif.');

const awbSchema = z
  .object({
    awbNumber: z.string().trim().min(1, 'Saisissez le numéro de la LTA.').max(50, '50 caractères maximum.'),
    awbType: z.enum(AWB_TYPES as [AirWaybillType, ...AirWaybillType[]]),
    airline: text(100),
    flightNumber: text(20).refine(
      (v) => /^[A-Za-z0-9\s]*$/.test(v),
      'Lettres et chiffres uniquement (ex. AF 718).',
    ),
    airportOfDeparture: text(100),
    airportOfDestination: text(100),
    flightDate: z.string(),
    arrivalDate: z.string(),
    packageCount: z
      .string()
      .refine((v) => v.trim() === '' || /^[1-9]\d*$/.test(v.trim()), 'Nombre entier positif attendu.'),
    grossWeightKg: weight,
    chargeableWeightKg: weight,
  })
  .refine((v) => v.flightDate === '' || v.arrivalDate === '' || v.arrivalDate >= v.flightDate, {
    path: ['arrivalDate'],
    message: "L'arrivée précède la date du vol.",
  })
  .refine(
    (v) => {
      const gross = parseDecimal(v.grossWeightKg);
      const chargeable = parseDecimal(v.chargeableWeightKg);
      return gross === null || chargeable === null || chargeable >= gross;
    },
    { path: ['chargeableWeightKg'], message: 'Le poids taxable ne peut pas être inférieur au poids brut.' },
  );
type AwbValues = z.infer<typeof awbSchema>;
const FIELDS = [
  'awbNumber',
  'awbType',
  'airline',
  'flightNumber',
  'airportOfDeparture',
  'airportOfDestination',
  'flightDate',
  'arrivalDate',
  'packageCount',
  'grossWeightKg',
  'chargeableWeightKg',
] as const;
const orNull = (value: string) => (value === '' ? null : value);
const decimalText = (value: number | null) => (value === null ? '' : String(value).replace('.', ','));

function AirWaybillForm({
  dossierId,
  awb,
  onDone,
}: {
  dossierId: string;
  awb: AirWaybill | null;
  onDone: () => void;
}) {
  const invalidate = useInvalidateDocuments(dossierId);
  const [formError, setFormError] = React.useState<ApiError | null>(null);
  const mutation = useMutation({
    mutationFn: (request: AirWaybillRequest) =>
      awb
        ? documentApi.updateAirWaybill(awb.id, { ...request, version: awb.version })
        : documentApi.addAirWaybill(dossierId, request),
    meta: { silentError: true, successMessage: awb ? 'LTA enregistrée.' : 'LTA ajoutée.' },
    onSuccess: () => invalidate(documentKeys.airWaybills(dossierId)),
  });

  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<AwbValues>({
    resolver: zodResolver(awbSchema),
    defaultValues: {
      awbNumber: awb?.awbNumber ?? '',
      awbType: awb?.awbType ?? 'MASTER',
      airline: awb?.airline ?? '',
      flightNumber: awb?.flightNumber ?? '',
      airportOfDeparture: awb?.airportOfDeparture ?? '',
      airportOfDestination: awb?.airportOfDestination ?? '',
      flightDate: awb?.flightDate ?? '',
      arrivalDate: awb?.arrivalDate ?? '',
      packageCount: awb?.packageCount == null ? '' : String(awb.packageCount),
      grossWeightKg: decimalText(awb?.grossWeightKg ?? null),
      chargeableWeightKg: decimalText(awb?.chargeableWeightKg ?? null),
    },
  });

  const attachments = useAttachmentDraft('AIR_WAYBILL', awb?.id ?? null);

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const saved = await mutation.mutateAsync({
        awbNumber: values.awbNumber,
        awbType: values.awbType,
        airline: orNull(values.airline),
        flightNumber: orNull(values.flightNumber),
        airportOfDeparture: orNull(values.airportOfDeparture),
        airportOfDestination: orNull(values.airportOfDestination),
        flightDate: orNull(values.flightDate),
        arrivalDate: orNull(values.arrivalDate),
        packageCount: values.packageCount.trim() ? Number(values.packageCount) : null,
        grossWeightKg: parseDecimal(values.grossWeightKg),
        chargeableWeightKg: parseDecimal(values.chargeableWeightKg),
      });
      reportAttachmentFailures(await attachments.commit(saved.id));
      onDone();
    } catch (error) {
      const apiError = toApiError(error);
      if (apiError.code === ErrorCodes.DUPLICATE_RESOURCE) {
        setError('awbNumber', { message: apiError.message }, { shouldFocus: true });
      } else if (!applyFieldErrors(apiError, setError, FIELDS)) {
        setFormError(apiError);
        if (apiError.code === ErrorCodes.CONCURRENT_MODIFICATION)
          invalidate(documentKeys.airWaybills(dossierId));
      }
    }
  });

  const renderDate =
    (name: 'flightDate' | 'arrivalDate') =>
    (field: { id: string; 'aria-invalid'?: true; 'aria-describedby'?: string }) => (
      <Controller
        control={control}
        name={name}
        render={({ field: { value, onChange } }) => (
          <DatePicker {...field} value={value} onChange={onChange} />
        )}
      />
    );

  return (
    <form onSubmit={onSubmit} noValidate className="flex min-h-0 flex-col">
      <DialogHeader>
        <DialogTitle>{awb ? 'Modifier la LTA' : 'Nouvelle lettre de transport aérien (LTA)'}</DialogTitle>
        <DialogDescription>Le numéro de LTA est unique au sein du dossier.</DialogDescription>
      </DialogHeader>
      <DialogBody className="space-y-5">
        {formError && <InlineAlert tone="danger">{formError.message}</InlineAlert>}
        <div className="grid gap-5 sm:grid-cols-2">
          <FormField
            label="N° de LTA"
            required
            error={errors.awbNumber?.message}
            hint="Préfixe de la compagnie et numéro, ex. 057-12345675."
          >
            {(field) => (
              <Input
                {...field}
                {...register('awbNumber')}
                autoComplete="off"
                className="font-mono uppercase"
              />
            )}
          </FormField>
          <FormField label="Type de LTA" required error={errors.awbType?.message}>
            {(field) => (
              <Controller
                control={control}
                name="awbType"
                render={({ field: { value, onChange } }) => (
                  <Select value={value} onValueChange={onChange}>
                    <SelectTrigger {...field}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="w-(--radix-select-trigger-width)">
                      {AWB_TYPES.map((type) => (
                        <SelectItem key={type} value={type}>
                          {AWB_TYPE_LABELS[type]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            )}
          </FormField>
          <FormField label="Compagnie aérienne" error={errors.airline?.message}>
            {(field) => (
              <Input {...field} {...register('airline')} autoComplete="off" placeholder="Ex. Air France" />
            )}
          </FormField>
          <FormField label="N° de vol" error={errors.flightNumber?.message}>
            {(field) => (
              <Input
                {...field}
                {...register('flightNumber')}
                autoComplete="off"
                placeholder="Ex. AF 718"
                className="font-mono uppercase"
              />
            )}
          </FormField>
          <FormField label="Aéroport de départ" error={errors.airportOfDeparture?.message}>
            {(field) => (
              <Input
                {...field}
                {...register('airportOfDeparture')}
                autoComplete="off"
                placeholder="Ex. CDG - Paris-Charles de Gaulle"
              />
            )}
          </FormField>
          <FormField label="Aéroport d'arrivée" error={errors.airportOfDestination?.message}>
            {(field) => (
              <Input
                {...field}
                {...register('airportOfDestination')}
                autoComplete="off"
                placeholder="Ex. DSS - Dakar Blaise Diagne"
              />
            )}
          </FormField>
          <FormField label="Date du vol" error={errors.flightDate?.message}>
            {renderDate('flightDate')}
          </FormField>
          <FormField label="Date d'arrivée" error={errors.arrivalDate?.message}>
            {renderDate('arrivalDate')}
          </FormField>
          <FormField label="Nombre de colis" error={errors.packageCount?.message}>
            {(field) => (
              <Input {...field} {...register('packageCount')} inputMode="numeric" autoComplete="off" />
            )}
          </FormField>
          <FormField label="Poids brut (kg)" error={errors.grossWeightKg?.message}>
            {(field) => (
              <Input {...field} {...register('grossWeightKg')} inputMode="decimal" autoComplete="off" />
            )}
          </FormField>
          <FormField
            label="Poids taxable (kg)"
            error={errors.chargeableWeightKg?.message}
            hint="Poids facturé par la compagnie : le plus élevé du poids brut et du poids volumétrique."
          >
            {(field) => (
              <Input {...field} {...register('chargeableWeightKg')} inputMode="decimal" autoComplete="off" />
            )}
          </FormField>
          <AttachmentsField draft={attachments} />
        </div>
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={onDone} disabled={isSubmitting}>
          Annuler
        </Button>
        <Button type="submit" loading={isSubmitting}>
          {awb ? 'Enregistrer' : 'Ajouter la LTA'}
        </Button>
      </DialogFooter>
    </form>
  );
}

/** Lettres de transport aérien (LTA) du dossier : l'équivalent aérien des connaissements. */
export function AirWaybillsTab({ dossierId, canEdit }: { dossierId: string; canEdit: boolean }) {
  const invalidate = useInvalidateDocuments(dossierId);
  const airWaybills = useQuery({
    queryKey: documentKeys.airWaybills(dossierId),
    queryFn: () => documentApi.airWaybills(dossierId),
  });
  const [editing, setEditing] = React.useState<AirWaybill | 'new' | null>(null);
  const [deleting, setDeleting] = React.useState<AirWaybill | null>(null);
  const [viewing, setViewing] = React.useState<AirWaybill | null>(null);
  const remove = useMutation({
    mutationFn: (awb: AirWaybill) => documentApi.deleteAirWaybill(awb.id),
    meta: { successMessage: 'LTA retirée.' },
    onSuccess: () => invalidate(documentKeys.airWaybills(dossierId)),
    onSettled: () => setDeleting(null),
  });

  return (
    <>
      <DocumentCard
        title="Lettres de transport aérien (LTA)"
        description="LTA principales (MAWB) et maisons (HAWB) rattachées au dossier."
        addLabel="Ajouter"
        onAdd={canEdit ? () => setEditing('new') : undefined}
        query={airWaybills}
        emptyIcon={<Plane />}
        emptyTitle="Aucune LTA"
        emptyDescription="Ajoutez les LTA émises par la compagnie aérienne ou le groupeur pour ce dossier."
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>N° de LTA</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Compagnie / vol</TableHead>
                <TableHead>Trajet</TableHead>
                <TableHead>Vol</TableHead>
                <TableHead className="text-right">Colis</TableHead>
                <TableHead className="text-right">Poids taxable</TableHead>
                {canEdit && <TableHead className="w-20 text-right">Actions</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {airWaybills.data?.map((awb) => (
                <TableRow key={awb.id} className="cursor-pointer" onClick={() => setViewing(awb)}>
                  <TableCell>
                    <button
                      type="button"
                      className="tabular font-mono font-medium text-brand-800 hover:underline"
                      onClick={(event) => {
                        event.stopPropagation();
                        setViewing(awb);
                      }}
                    >
                      {awb.awbNumber}
                    </button>
                  </TableCell>
                  <TableCell>
                    <Badge tone={awb.awbType === 'MASTER' ? 'brand' : 'neutral'}>
                      {AWB_TYPE_SHORT_LABELS[awb.awbType]}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <p>{awb.airline ?? '—'}</p>
                    {awb.flightNumber && (
                      <p className="font-mono text-xs text-muted-foreground">{awb.flightNumber}</p>
                    )}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {awb.airportOfDeparture || awb.airportOfDestination
                      ? `${awb.airportOfDeparture ?? '?'} → ${awb.airportOfDestination ?? '?'}`
                      : '—'}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">{formatDate(awb.flightDate)}</TableCell>
                  <TableCell className="tabular text-right">
                    {awb.packageCount === null ? '—' : formatNumber(awb.packageCount)}
                  </TableCell>
                  <TableCell className="tabular text-right whitespace-nowrap">
                    {formatWeightKg(awb.chargeableWeightKg)}
                  </TableCell>
                  {canEdit && (
                    <TableCell className="text-right">
                      <RowActions
                        label={awb.awbNumber}
                        actions={[
                          { label: 'Modifier', icon: <Pencil />, onSelect: () => setEditing(awb) },
                          {
                            label: 'Retirer du dossier',
                            icon: <Trash2 />,
                            onSelect: () => setDeleting(awb),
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

      <DetailsSheet
        open={viewing !== null}
        onOpenChange={(open) => !open && setViewing(null)}
        title={<span className="font-mono">{viewing?.awbNumber}</span>}
        description="Lettre de transport aérien (LTA)"
        rows={
          viewing
            ? [
                { label: 'Type de LTA', value: AWB_TYPE_LABELS[viewing.awbType], wide: true },
                { label: 'Compagnie aérienne', value: viewing.airline },
                { label: 'N° de vol', value: viewing.flightNumber },
                { label: 'Aéroport de départ', value: viewing.airportOfDeparture },
                { label: "Aéroport d'arrivée", value: viewing.airportOfDestination },
                { label: 'Date du vol', value: formatDate(viewing.flightDate) },
                { label: "Date d'arrivée", value: formatDate(viewing.arrivalDate) },
                {
                  label: 'Nombre de colis',
                  value: viewing.packageCount === null ? null : formatNumber(viewing.packageCount),
                },
                {
                  label: 'Poids brut',
                  value: viewing.grossWeightKg === null ? null : formatWeightKg(viewing.grossWeightKg),
                },
                {
                  label: 'Poids taxable',
                  value:
                    viewing.chargeableWeightKg === null ? null : formatWeightKg(viewing.chargeableWeightKg),
                },
                { label: 'Dossier', value: viewing.dossierNumber },
                { label: 'Modifié le', value: formatDateTime(viewing.updatedAt) },
                {
                  label: 'Documents',
                  value: <AttachmentList ownerType="AIR_WAYBILL" ownerId={viewing.id} />,
                  wide: true,
                },
              ]
            : []
        }
        onEdit={
          canEdit && viewing
            ? () => {
                setEditing(viewing);
                setViewing(null);
              }
            : undefined
        }
      />
      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent size="xl">
          {editing !== null && (
            <AirWaybillForm
              dossierId={dossierId}
              awb={editing === 'new' ? null : editing}
              onDone={() => setEditing(null)}
            />
          )}
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={`Retirer la LTA ${deleting?.awbNumber ?? ''} ?`}
        description="La lettre de transport aérien est retirée du dossier, avec ses pièces jointes."
        confirmLabel="Retirer"
        destructive
        loading={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting)}
      />
    </>
  );
}
