import * as React from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Pencil, Ship, Trash2 } from 'lucide-react';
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
import { formatDate, formatDateTime } from '@/lib/format';
import { applyFieldErrors } from '@/lib/forms';
import { BL_TYPE_LABELS, BL_TYPE_SHORT_LABELS, FREIGHT_TERMS_LABELS } from '../../constants';
import { documentApi, documentKeys, type BillOfLadingRequest } from '../../documents-api';
import type { BillOfLading, BillOfLadingType, FreightTerms } from '../../types';
import { ShippingLinePicker } from '../shipping-line-picker';
import { AttachmentList, AttachmentsField } from './attachments';
import { DetailsSheet } from './details-sheet';
import { DocumentCard } from './document-card';
import { RowActions } from './row-actions';
import { reportAttachmentFailures, useAttachmentDraft } from './use-attachment-draft';
import { useInvalidateDocuments } from './use-invalidate-documents';

const BL_TYPES = Object.keys(BL_TYPE_LABELS) as BillOfLadingType[];
const FREIGHT_TERMS = Object.keys(FREIGHT_TERMS_LABELS) as FreightTerms[];
/** Conditions de fret non renseignées (Radix Select n'accepte pas la chaîne vide). */
const NO_FREIGHT = 'NONE';
const text = (max: number) => z.string().trim().max(max, `${max} caractères maximum.`);

const blSchema = z
  .object({
    blNumber: z.string().trim().min(1, 'Saisissez le numéro du BL.').max(50, '50 caractères maximum.'),
    blType: z.enum(BL_TYPES as [BillOfLadingType, ...BillOfLadingType[]]),
    blTypeOther: text(100),
    shippingCompany: text(100),
    vesselName: text(100),
    portOfLoading: text(100),
    portOfDischarge: text(100),
    shipmentDate: z.string(),
    arrivalDate: z.string(),
    freightTerms: z.enum([NO_FREIGHT, ...FREIGHT_TERMS] as [string, ...string[]]),
    freightPayableAt: text(100),
  })
  .refine((v) => v.blType !== 'OTHER' || v.blTypeOther !== '', {
    path: ['blTypeOther'],
    message: 'Précisez le type de connaissement.',
  })
  .refine((v) => v.freightTerms !== 'PAYABLE_ELSEWHERE' || v.freightPayableAt !== '', {
    path: ['freightPayableAt'],
    message: 'Précisez le lieu de paiement du fret.',
  })
  .refine((v) => v.shipmentDate === '' || v.arrivalDate === '' || v.arrivalDate >= v.shipmentDate, {
    path: ['arrivalDate'],
    message: "L'arrivée précède l'embarquement.",
  });
type BlValues = z.infer<typeof blSchema>;
const FIELDS = [
  'blNumber',
  'blType',
  'blTypeOther',
  'shippingCompany',
  'vesselName',
  'portOfLoading',
  'portOfDischarge',
  'shipmentDate',
  'arrivalDate',
  'freightTerms',
  'freightPayableAt',
] as const;
const orNull = (value: string) => (value === '' ? null : value);

function BillOfLadingForm({
  dossierId,
  bl,
  onDone,
}: {
  dossierId: string;
  bl: BillOfLading | null;
  onDone: () => void;
}) {
  const invalidate = useInvalidateDocuments(dossierId);
  const [formError, setFormError] = React.useState<ApiError | null>(null);
  const mutation = useMutation({
    mutationFn: (request: BillOfLadingRequest) =>
      bl
        ? documentApi.updateBillOfLading(bl.id, { ...request, version: bl.version })
        : documentApi.addBillOfLading(dossierId, request),
    meta: { silentError: true, successMessage: bl ? 'BL enregistré.' : 'BL ajouté.' },
    onSuccess: () => invalidate(documentKeys.billsOfLading(dossierId)),
  });

  const {
    register,
    control,
    handleSubmit,
    setError,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<BlValues>({
    resolver: zodResolver(blSchema),
    defaultValues: {
      blNumber: bl?.blNumber ?? '',
      blType: bl?.blType ?? 'MASTER',
      blTypeOther: bl?.blTypeOther ?? '',
      shippingCompany: bl?.shippingCompany ?? '',
      vesselName: bl?.vesselName ?? '',
      portOfLoading: bl?.portOfLoading ?? '',
      portOfDischarge: bl?.portOfDischarge ?? '',
      shipmentDate: bl?.shipmentDate ?? '',
      arrivalDate: bl?.arrivalDate ?? '',
      freightTerms: bl?.freightTerms ?? NO_FREIGHT,
      freightPayableAt: bl?.freightPayableAt ?? '',
    },
  });

  const blType = useWatch({ control, name: 'blType' });
  const freightTerms = useWatch({ control, name: 'freightTerms' });
  const attachments = useAttachmentDraft('BILL_OF_LADING', bl?.id ?? null);

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const saved = await mutation.mutateAsync({
        blNumber: values.blNumber,
        blType: values.blType,
        blTypeOther: values.blType === 'OTHER' ? values.blTypeOther : null,
        shippingCompany: orNull(values.shippingCompany),
        vesselName: orNull(values.vesselName),
        portOfLoading: orNull(values.portOfLoading),
        portOfDischarge: orNull(values.portOfDischarge),
        shipmentDate: orNull(values.shipmentDate),
        arrivalDate: orNull(values.arrivalDate),
        freightTerms: values.freightTerms === NO_FREIGHT ? null : (values.freightTerms as FreightTerms),
        freightPayableAt: values.freightTerms === 'PAYABLE_ELSEWHERE' ? values.freightPayableAt : null,
      });
      reportAttachmentFailures(await attachments.commit(saved.id));
      onDone();
    } catch (error) {
      const apiError = toApiError(error);
      if (apiError.code === ErrorCodes.DUPLICATE_RESOURCE) {
        setError('blNumber', { message: apiError.message }, { shouldFocus: true });
      } else if (!applyFieldErrors(apiError, setError, FIELDS)) {
        setFormError(apiError);
        if (apiError.code === ErrorCodes.CONCURRENT_MODIFICATION)
          invalidate(documentKeys.billsOfLading(dossierId));
      }
    }
  });

  const renderDate =
    (name: 'shipmentDate' | 'arrivalDate') =>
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
        <DialogTitle>{bl ? 'Modifier le connaissement' : 'Nouveau connaissement (BL)'}</DialogTitle>
        <DialogDescription>Le numéro de BL est unique au sein du dossier.</DialogDescription>
      </DialogHeader>
      <DialogBody className="space-y-5">
        {formError && <InlineAlert tone="danger">{formError.message}</InlineAlert>}
        <div className="grid gap-5 sm:grid-cols-2">
          <FormField label="N° de BL" required error={errors.blNumber?.message}>
            {(field) => (
              <Input
                {...field}
                {...register('blNumber')}
                autoComplete="off"
                className="font-mono uppercase"
              />
            )}
          </FormField>
          <FormField label="Type de connaissement (BL)" required error={errors.blType?.message}>
            {(field) => (
              <Controller
                control={control}
                name="blType"
                render={({ field: { value, onChange } }) => (
                  <Select
                    value={value}
                    onValueChange={(next) => {
                      onChange(next);
                      // La précision ne vaut que pour « Autre » : elle est effacée si l'on en sort.
                      if (next !== 'OTHER') setValue('blTypeOther', '', { shouldValidate: false });
                    }}
                  >
                    <SelectTrigger {...field}>
                      <SelectValue />
                    </SelectTrigger>
                    {/* Calé sur la largeur du champ : les libellés longs ne débordent pas du formulaire. */}
                    <SelectContent className="w-(--radix-select-trigger-width)">
                      {BL_TYPES.map((type) => (
                        <SelectItem key={type} value={type}>
                          {BL_TYPE_LABELS[type]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            )}
          </FormField>
          {blType === 'OTHER' && (
            <FormField
              label="Précisez le type de connaissement"
              required
              error={errors.blTypeOther?.message}
              className="sm:col-span-2"
            >
              {(field) => (
                <Input
                  {...field}
                  {...register('blTypeOther')}
                  autoComplete="off"
                  placeholder="Saisissez le type de connaissement"
                  autoFocus={!bl?.blTypeOther}
                />
              )}
            </FormField>
          )}
          <FormField label="Compagnie maritime" error={errors.shippingCompany?.message}>
            {(field) => (
              <Controller
                control={control}
                name="shippingCompany"
                render={({ field: { value, onChange } }) => (
                  <ShippingLinePicker {...field} value={value} onChange={onChange} />
                )}
              />
            )}
          </FormField>
          <FormField label="Navire" error={errors.vesselName?.message}>
            {(field) => <Input {...field} {...register('vesselName')} autoComplete="off" />}
          </FormField>
          <FormField label="Port de chargement" error={errors.portOfLoading?.message}>
            {(field) => <Input {...field} {...register('portOfLoading')} autoComplete="off" />}
          </FormField>
          <FormField label="Port de déchargement" error={errors.portOfDischarge?.message}>
            {(field) => <Input {...field} {...register('portOfDischarge')} autoComplete="off" />}
          </FormField>
          <FormField label="Date d'embarquement" error={errors.shipmentDate?.message}>
            {renderDate('shipmentDate')}
          </FormField>
          <FormField label="Date d'arrivée" error={errors.arrivalDate?.message}>
            {renderDate('arrivalDate')}
          </FormField>
          <FormField
            label="Conditions de fret"
            error={errors.freightTerms?.message}
            hint="Qui paie le transport maritime, et où."
          >
            {(field) => (
              <Controller
                control={control}
                name="freightTerms"
                render={({ field: { value, onChange } }) => (
                  <Select
                    value={value}
                    onValueChange={(next) => {
                      onChange(next);
                      // Le lieu de paiement ne vaut que pour « Payable ailleurs » : il est effacé si l'on en sort.
                      if (next !== 'PAYABLE_ELSEWHERE')
                        setValue('freightPayableAt', '', { shouldValidate: false });
                    }}
                  >
                    <SelectTrigger {...field}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="w-(--radix-select-trigger-width)">
                      <SelectItem value={NO_FREIGHT}>Non renseigné</SelectItem>
                      {FREIGHT_TERMS.map((terms) => (
                        <SelectItem key={terms} value={terms}>
                          {FREIGHT_TERMS_LABELS[terms]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            )}
          </FormField>
          {freightTerms === 'PAYABLE_ELSEWHERE' && (
            <FormField label="Lieu de paiement du fret" required error={errors.freightPayableAt?.message}>
              {(field) => (
                <Input
                  {...field}
                  {...register('freightPayableAt')}
                  autoComplete="off"
                  placeholder="Ex. Paris"
                  autoFocus={!bl?.freightPayableAt}
                />
              )}
            </FormField>
          )}
          <AttachmentsField draft={attachments} />
        </div>
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={onDone} disabled={isSubmitting}>
          Annuler
        </Button>
        <Button type="submit" loading={isSubmitting}>
          {bl ? 'Enregistrer' : 'Ajouter le BL'}
        </Button>
      </DialogFooter>
    </form>
  );
}

/** Connaissements (BL) du dossier. */
export function BillsOfLadingTab({ dossierId, canEdit }: { dossierId: string; canEdit: boolean }) {
  const invalidate = useInvalidateDocuments(dossierId);
  const bills = useQuery({
    queryKey: documentKeys.billsOfLading(dossierId),
    queryFn: () => documentApi.billsOfLading(dossierId),
  });
  const [editing, setEditing] = React.useState<BillOfLading | 'new' | null>(null);
  const [deleting, setDeleting] = React.useState<BillOfLading | null>(null);
  const [viewing, setViewing] = React.useState<BillOfLading | null>(null);
  const remove = useMutation({
    mutationFn: (bl: BillOfLading) => documentApi.deleteBillOfLading(bl.id),
    meta: { successMessage: 'BL retiré.' },
    onSuccess: () => invalidate(documentKeys.billsOfLading(dossierId)),
    onSettled: () => setDeleting(null),
  });

  return (
    <>
      <DocumentCard
        title="Connaissements (BL)"
        description="Connaissements principaux (Master) et maison (House) rattachés au dossier."
        addLabel="Ajouter"
        onAdd={canEdit ? () => setEditing('new') : undefined}
        query={bills}
        emptyIcon={<Ship />}
        emptyTitle="Aucun connaissement"
        emptyDescription="Ajoutez les BL émis par la compagnie maritime pour ce dossier."
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>N° de BL</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Compagnie / navire</TableHead>
                <TableHead>Trajet</TableHead>
                <TableHead>Embarquement</TableHead>
                <TableHead>Arrivée</TableHead>
                {canEdit && <TableHead className="w-20 text-right">Actions</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {bills.data?.map((bl) => (
                <TableRow key={bl.id} className="cursor-pointer" onClick={() => setViewing(bl)}>
                  <TableCell>
                    <button
                      type="button"
                      className="tabular font-mono font-medium text-brand-800 hover:underline"
                      onClick={(event) => {
                        event.stopPropagation();
                        setViewing(bl);
                      }}
                    >
                      {bl.blNumber}
                    </button>
                  </TableCell>
                  <TableCell>
                    <Badge tone={bl.blType === 'MASTER' ? 'brand' : 'neutral'}>
                      {BL_TYPE_SHORT_LABELS[bl.blType]}
                      {bl.blType === 'OTHER' && bl.blTypeOther && ` : ${bl.blTypeOther}`}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <p>{bl.shippingCompany ?? '—'}</p>
                    {bl.vesselName && <p className="text-xs text-muted-foreground">{bl.vesselName}</p>}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {bl.portOfLoading || bl.portOfDischarge
                      ? `${bl.portOfLoading ?? '?'} → ${bl.portOfDischarge ?? '?'}`
                      : '—'}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">{formatDate(bl.shipmentDate)}</TableCell>
                  <TableCell className="whitespace-nowrap">{formatDate(bl.arrivalDate)}</TableCell>
                  {canEdit && (
                    <TableCell className="text-right">
                      <RowActions
                        label={bl.blNumber}
                        actions={[
                          { label: 'Modifier', icon: <Pencil />, onSelect: () => setEditing(bl) },
                          {
                            label: 'Retirer du dossier',
                            icon: <Trash2 />,
                            onSelect: () => setDeleting(bl),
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
        title={<span className="font-mono">{viewing?.blNumber}</span>}
        description="Connaissement (BL)"
        rows={
          viewing
            ? [
                {
                  label: 'Type de connaissement',
                  value:
                    viewing.blType === 'OTHER' && viewing.blTypeOther
                      ? `${BL_TYPE_LABELS.OTHER} : ${viewing.blTypeOther}`
                      : BL_TYPE_LABELS[viewing.blType],
                  wide: true,
                },
                { label: 'Compagnie maritime', value: viewing.shippingCompany },
                { label: 'Navire', value: viewing.vesselName },
                { label: 'Port de chargement', value: viewing.portOfLoading },
                { label: 'Port de déchargement', value: viewing.portOfDischarge },
                { label: "Date d'embarquement", value: formatDate(viewing.shipmentDate) },
                { label: "Date d'arrivée", value: formatDate(viewing.arrivalDate) },
                {
                  label: 'Conditions de fret',
                  value: viewing.freightTerms && FREIGHT_TERMS_LABELS[viewing.freightTerms],
                },
                ...(viewing.freightTerms === 'PAYABLE_ELSEWHERE'
                  ? [{ label: 'Lieu de paiement du fret', value: viewing.freightPayableAt }]
                  : []),
                { label: 'Dossier', value: viewing.dossierNumber },
                { label: 'Modifié le', value: formatDateTime(viewing.updatedAt) },
                {
                  label: 'Documents',
                  value: <AttachmentList ownerType="BILL_OF_LADING" ownerId={viewing.id} />,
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
            <BillOfLadingForm
              dossierId={dossierId}
              bl={editing === 'new' ? null : editing}
              onDone={() => setEditing(null)}
            />
          )}
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={`Retirer le BL ${deleting?.blNumber ?? ''} ?`}
        description="Le connaissement est retiré du dossier."
        confirmLabel="Retirer"
        destructive
        loading={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting)}
      />
    </>
  );
}
