import * as React from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery } from '@tanstack/react-query';
import { CircleCheck, Pencil, Receipt, Trash2 } from 'lucide-react';
import { z } from 'zod';
import { StatusBadge } from '@/components/common/status-badge';
import { ConfirmDialog } from '@/components/feedback/confirm-dialog';
import { InlineAlert } from '@/components/feedback/inline-alert';
import { DatePicker } from '@/components/forms/date-picker';
import { FormField } from '@/components/forms/form-field';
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
import { Textarea } from '@/components/ui/textarea';
import { ErrorCodes, toApiError, type ApiError } from '@/lib/api';
import { businessToday } from '@/lib/business-calendar';
import { formatDate, formatDateTime, formatMoney } from '@/lib/format';
import { applyFieldErrors } from '@/lib/forms';
import { FEE_PAYMENT_STATUS, FEE_TYPE_HINTS, FEE_TYPE_LABELS } from '../../constants';
import { parseDecimal } from '../../container-number';
import { documentApi, documentKeys, type FeeRequest } from '../../documents-api';
import type { DossierFee, FeePaymentStatus, FeeTotal, FeeType } from '../../types';
import { AttachmentList, AttachmentsField } from './attachments';
import { DetailsSheet } from './details-sheet';
import { DocumentCard } from './document-card';
import { RowActions } from './row-actions';
import { reportAttachmentFailures, useAttachmentDraft } from './use-attachment-draft';
import { useInvalidateDocuments } from './use-invalidate-documents';

const FEE_TYPES = Object.keys(FEE_TYPE_LABELS) as FeeType[];
const PAYMENT_STATUSES = Object.keys(FEE_PAYMENT_STATUS) as FeePaymentStatus[];
const DEFAULT_CURRENCY = 'XOF';
const text = (max: number) => z.string().trim().max(max, `${max} caractères maximum.`);
const notInFuture = (value: string) => value === '' || value <= businessToday();

const feeSchema = z
  .object({
    feeType: z.enum(FEE_TYPES as [FeeType, ...FeeType[]]),
    feeTypeOther: text(100),
    amount: z
      .string()
      .trim()
      .min(1, 'Saisissez le montant.')
      .refine((v) => !Number.isNaN(parseDecimal(v)), 'Montant invalide (ex. 150 000 ou 1 250,50).')
      .refine((v) => (parseDecimal(v) ?? 0) > 0, 'Le montant doit être positif.')
      .refine((v) => !/[.,]\d{3,}$/.test(v), 'Deux décimales au maximum.'),
    currency: z
      .string()
      .trim()
      .regex(/^[A-Za-z]{3}$/, 'Code devise à 3 lettres (ex. XOF, EUR).'),
    reference: text(100),
    payee: text(150),
    feeDate: z.string().refine(notInFuture, 'La date ne peut pas être dans le futur.'),
    paymentStatus: z.enum(PAYMENT_STATUSES as [FeePaymentStatus, ...FeePaymentStatus[]]),
    paidDate: z.string().refine(notInFuture, 'La date ne peut pas être dans le futur.'),
    notes: text(2000),
  })
  .refine((v) => v.feeType !== 'OTHER' || v.feeTypeOther !== '', {
    path: ['feeTypeOther'],
    message: 'Précisez la nature du frais.',
  })
  .refine((v) => v.paymentStatus !== 'PAID' || v.paidDate !== '', {
    path: ['paidDate'],
    message: 'Indiquez la date de paiement.',
  })
  .refine(
    (v) => v.paymentStatus !== 'PAID' || v.feeDate === '' || v.paidDate === '' || v.paidDate >= v.feeDate,
    { path: ['paidDate'], message: 'La date de paiement précède la date de la facture.' },
  );
type FeeValues = z.infer<typeof feeSchema>;
const FIELDS = [
  'feeType',
  'feeTypeOther',
  'amount',
  'currency',
  'reference',
  'payee',
  'feeDate',
  'paymentStatus',
  'paidDate',
  'notes',
] as const;

const orNull = (value: string) => (value === '' ? null : value);

/** Libellé complet d'un frais : « Autre : précision » pour le type OTHER. */
function feeLabel(fee: Pick<DossierFee, 'feeType' | 'feeTypeOther'>): string {
  return fee.feeType === 'OTHER' && fee.feeTypeOther
    ? `${FEE_TYPE_LABELS.OTHER} : ${fee.feeTypeOther}`
    : FEE_TYPE_LABELS[fee.feeType];
}

/** Totaux par devise (les montants de devises différentes ne s'additionnent pas). */
function totalsByCurrency(fees: readonly DossierFee[]): FeeTotal[] {
  const totals = new Map<string, FeeTotal>();
  for (const fee of fees) {
    const total = totals.get(fee.currency) ?? {
      currency: fee.currency,
      count: 0,
      total: 0,
      paid: 0,
      toPay: 0,
    };
    total.count += 1;
    total.total += fee.amount;
    if (fee.paymentStatus === 'PAID') total.paid += fee.amount;
    else total.toPay += fee.amount;
    totals.set(fee.currency, total);
  }
  return [...totals.values()].sort((a, b) => a.currency.localeCompare(b.currency));
}

function FeeForm({
  dossierId,
  fee,
  markPaid,
  onDone,
}: {
  dossierId: string;
  fee: DossierFee | null;
  /** Ouvert depuis « Marquer réglé » : statut réglé et date du jour pré-remplis. */
  markPaid: boolean;
  onDone: () => void;
}) {
  const invalidate = useInvalidateDocuments(dossierId);
  const [formError, setFormError] = React.useState<ApiError | null>(null);
  const mutation = useMutation({
    mutationFn: (request: FeeRequest) =>
      fee
        ? documentApi.updateFee(fee.id, { ...request, version: fee.version })
        : documentApi.addFee(dossierId, request),
    meta: { silentError: true, successMessage: fee ? 'Frais enregistré.' : 'Frais ajouté.' },
    onSuccess: () => invalidate(documentKeys.fees(dossierId)),
  });

  const {
    register,
    control,
    handleSubmit,
    setError,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<FeeValues>({
    resolver: zodResolver(feeSchema),
    defaultValues: {
      feeType: fee?.feeType ?? 'BAD_INVOICE',
      feeTypeOther: fee?.feeTypeOther ?? '',
      amount: fee ? String(fee.amount).replace('.', ',') : '',
      currency: fee?.currency ?? DEFAULT_CURRENCY,
      reference: fee?.reference ?? '',
      payee: fee?.payee ?? '',
      feeDate: fee?.feeDate ?? '',
      paymentStatus: markPaid ? 'PAID' : (fee?.paymentStatus ?? 'TO_PAY'),
      paidDate: fee?.paidDate ?? (markPaid ? businessToday() : ''),
      notes: fee?.notes ?? '',
    },
  });
  const feeType = useWatch({ control, name: 'feeType' });
  const paymentStatus = useWatch({ control, name: 'paymentStatus' });
  const attachments = useAttachmentDraft('FEE', fee?.id ?? null);

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const saved = await mutation.mutateAsync({
        feeType: values.feeType,
        feeTypeOther: values.feeType === 'OTHER' ? values.feeTypeOther : null,
        amount: parseDecimal(values.amount) ?? 0,
        currency: values.currency.toUpperCase(),
        reference: orNull(values.reference),
        payee: orNull(values.payee),
        feeDate: orNull(values.feeDate),
        paymentStatus: values.paymentStatus,
        paidDate: values.paymentStatus === 'PAID' ? orNull(values.paidDate) : null,
        notes: orNull(values.notes),
      });
      reportAttachmentFailures(await attachments.commit(saved.id));
      onDone();
    } catch (error) {
      const apiError = toApiError(error);
      if (!applyFieldErrors(apiError, setError, FIELDS)) {
        setFormError(apiError);
        if (apiError.code === ErrorCodes.CONCURRENT_MODIFICATION) invalidate(documentKeys.fees(dossierId));
      }
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex min-h-0 flex-col">
      <DialogHeader>
        <DialogTitle>
          {fee ? (markPaid ? 'Régler le frais' : 'Modifier le frais') : 'Nouveau frais'}
        </DialogTitle>
        <DialogDescription>
          Facture BAD, taxe de port, manutention, BSC, escorte, brigade ou autre frais du dossier.
        </DialogDescription>
      </DialogHeader>
      <DialogBody className="space-y-5">
        {formError && <InlineAlert tone="danger">{formError.message}</InlineAlert>}
        <div className="grid gap-5 sm:grid-cols-2">
          <FormField
            label="Type de frais"
            required
            error={errors.feeType?.message}
            hint={FEE_TYPE_HINTS[feeType]}
            className={feeType === 'OTHER' ? undefined : 'sm:col-span-2'}
          >
            {(field) => (
              <Controller
                control={control}
                name="feeType"
                render={({ field: { value, onChange } }) => (
                  <Select
                    value={value}
                    onValueChange={(next) => {
                      onChange(next);
                      if (next !== 'OTHER') setValue('feeTypeOther', '', { shouldValidate: false });
                    }}
                  >
                    <SelectTrigger {...field}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {FEE_TYPES.map((type) => (
                        <SelectItem key={type} value={type}>
                          {FEE_TYPE_LABELS[type]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            )}
          </FormField>
          {feeType === 'OTHER' && (
            <FormField label="Précisez la nature du frais" required error={errors.feeTypeOther?.message}>
              {(field) => (
                <Input
                  {...field}
                  {...register('feeTypeOther')}
                  autoComplete="off"
                  placeholder="Ex. Frais de magasinage"
                  autoFocus={!fee?.feeTypeOther}
                />
              )}
            </FormField>
          )}
          <FormField label="Montant" required error={errors.amount?.message}>
            {(field) => (
              <Input
                {...field}
                {...register('amount')}
                inputMode="decimal"
                autoComplete="off"
                className="tabular"
              />
            )}
          </FormField>
          <FormField
            label="Devise"
            required
            error={errors.currency?.message}
            hint="XOF (franc CFA) par défaut."
          >
            {(field) => (
              <Input
                {...field}
                {...register('currency')}
                autoComplete="off"
                maxLength={3}
                className="font-mono uppercase"
              />
            )}
          </FormField>
          <FormField label="N° de facture ou de quittance" error={errors.reference?.message}>
            {(field) => <Input {...field} {...register('reference')} autoComplete="off" />}
          </FormField>
          <FormField label="Bénéficiaire" error={errors.payee?.message} hint="Compagnie, port, terminal...">
            {(field) => <Input {...field} {...register('payee')} autoComplete="off" />}
          </FormField>
          <FormField label="Date de la facture" error={errors.feeDate?.message}>
            {(field) => (
              <Controller
                control={control}
                name="feeDate"
                render={({ field: { value, onChange } }) => (
                  <DatePicker {...field} value={value} onChange={onChange} />
                )}
              />
            )}
          </FormField>
          <FormField label="Statut de paiement" required error={errors.paymentStatus?.message}>
            {(field) => (
              <Controller
                control={control}
                name="paymentStatus"
                render={({ field: { value, onChange } }) => (
                  <Select
                    value={value}
                    onValueChange={(next) => {
                      onChange(next);
                      setValue('paidDate', next === 'PAID' ? businessToday() : '', { shouldValidate: false });
                    }}
                  >
                    <SelectTrigger {...field}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PAYMENT_STATUSES.map((status) => (
                        <SelectItem key={status} value={status}>
                          {FEE_PAYMENT_STATUS[status].label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            )}
          </FormField>
          {paymentStatus === 'PAID' && (
            <FormField label="Date de paiement" required error={errors.paidDate?.message}>
              {(field) => (
                <Controller
                  control={control}
                  name="paidDate"
                  render={({ field: { value, onChange } }) => (
                    <DatePicker {...field} value={value} onChange={onChange} />
                  )}
                />
              )}
            </FormField>
          )}
          <FormField label="Notes" error={errors.notes?.message} className="sm:col-span-2">
            {(field) => <Textarea {...field} {...register('notes')} rows={3} />}
          </FormField>
          <AttachmentsField draft={attachments} />
        </div>
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={onDone} disabled={isSubmitting}>
          Annuler
        </Button>
        <Button type="submit" loading={isSubmitting}>
          {fee ? 'Enregistrer' : 'Ajouter le frais'}
        </Button>
      </DialogFooter>
    </form>
  );
}

function FeeTotals({ totals }: { totals: FeeTotal[] }) {
  return (
    <dl className="grid gap-3 border-b border-border p-4 sm:grid-cols-3">
      {totals.map((total) => (
        <React.Fragment key={total.currency}>
          <div>
            <dt className="text-[13px] text-muted-foreground">
              Total ({total.count} frais{totals.length > 1 ? `, ${total.currency}` : ''})
            </dt>
            <dd className="tabular font-display text-lg font-semibold">
              {formatMoney(total.total, total.currency)}
            </dd>
          </div>
          <div>
            <dt className="text-[13px] text-muted-foreground">Réglé</dt>
            <dd className="tabular font-display text-lg font-semibold text-success">
              {formatMoney(total.paid, total.currency)}
            </dd>
          </div>
          <div>
            <dt className="text-[13px] text-muted-foreground">Reste à payer</dt>
            <dd className="tabular font-display text-lg font-semibold">
              {formatMoney(total.toPay, total.currency)}
            </dd>
          </div>
        </React.Fragment>
      ))}
    </dl>
  );
}

interface Editing {
  fee: DossierFee | null;
  markPaid: boolean;
}

/**
 * Frais du dossier. Saisie et règlement réservés à TRANSIT_FEE_MANAGE sur un dossier modifiable ;
 * un frais réglé ne se supprime pas, il doit d'abord repasser « à payer ».
 */
export function FeesTab({ dossierId, canEdit }: { dossierId: string; canEdit: boolean }) {
  const invalidate = useInvalidateDocuments(dossierId);
  const fees = useQuery({
    queryKey: documentKeys.fees(dossierId),
    queryFn: () => documentApi.fees(dossierId),
  });
  const [editing, setEditing] = React.useState<Editing | null>(null);
  const [deleting, setDeleting] = React.useState<DossierFee | null>(null);
  const [viewing, setViewing] = React.useState<DossierFee | null>(null);
  const remove = useMutation({
    mutationFn: (fee: DossierFee) => documentApi.deleteFee(fee.id),
    meta: { successMessage: 'Frais supprimé.' },
    onSuccess: () => invalidate(documentKeys.fees(dossierId)),
    onSettled: () => setDeleting(null),
  });
  const totals = React.useMemo(() => totalsByCurrency(fees.data ?? []), [fees.data]);

  return (
    <>
      <DocumentCard
        title="Frais du dossier"
        description="Factures et taxes engagées pour le dossier, et leur règlement."
        addLabel="Ajouter"
        onAdd={canEdit ? () => setEditing({ fee: null, markPaid: false }) : undefined}
        query={fees}
        emptyIcon={<Receipt />}
        emptyTitle="Aucun frais"
        emptyDescription="Ajoutez la facture BAD, la taxe de port, la manutention et les autres frais du dossier."
      >
        <FeeTotals totals={totals} />
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Type de frais</TableHead>
                <TableHead>N° de facture</TableHead>
                <TableHead>Bénéficiaire</TableHead>
                <TableHead>Date</TableHead>
                <TableHead className="text-right">Montant</TableHead>
                <TableHead>Paiement</TableHead>
                {canEdit && <TableHead className="w-20 text-right">Actions</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {fees.data?.map((fee) => (
                <TableRow key={fee.id} className="cursor-pointer" onClick={() => setViewing(fee)}>
                  <TableCell>
                    <button
                      type="button"
                      className="text-left font-medium text-brand-800 hover:underline"
                      onClick={(event) => {
                        event.stopPropagation();
                        setViewing(fee);
                      }}
                    >
                      {feeLabel(fee)}
                    </button>
                  </TableCell>
                  <TableCell>{fee.reference ?? '—'}</TableCell>
                  <TableCell>{fee.payee ?? '—'}</TableCell>
                  <TableCell className="whitespace-nowrap">{formatDate(fee.feeDate)}</TableCell>
                  <TableCell className="tabular text-right font-medium whitespace-nowrap">
                    {formatMoney(fee.amount, fee.currency)}
                  </TableCell>
                  <TableCell>
                    <span className="flex flex-col items-start gap-0.5">
                      <StatusBadge status={fee.paymentStatus} presentation={FEE_PAYMENT_STATUS} />
                      {fee.paidDate && (
                        <span className="text-xs text-muted-foreground">le {formatDate(fee.paidDate)}</span>
                      )}
                    </span>
                  </TableCell>
                  {canEdit && (
                    <TableCell className="text-right">
                      <RowActions
                        label={feeLabel(fee)}
                        actions={[
                          ...(fee.paymentStatus === 'TO_PAY'
                            ? [
                                {
                                  label: 'Marquer réglé',
                                  icon: <CircleCheck />,
                                  onSelect: () => setEditing({ fee, markPaid: true }),
                                },
                              ]
                            : []),
                          {
                            label: 'Modifier',
                            icon: <Pencil />,
                            onSelect: () => setEditing({ fee, markPaid: false }),
                          },
                          ...(fee.deletable
                            ? [
                                {
                                  label: 'Supprimer',
                                  icon: <Trash2 />,
                                  onSelect: () => setDeleting(fee),
                                  destructive: true,
                                },
                              ]
                            : []),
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
        title={viewing ? feeLabel(viewing) : ''}
        description={viewing ? (FEE_TYPE_HINTS[viewing.feeType] ?? 'Frais du dossier') : undefined}
        rows={
          viewing
            ? [
                { label: 'Montant', value: formatMoney(viewing.amount, viewing.currency) },
                {
                  label: 'Paiement',
                  value: <StatusBadge status={viewing.paymentStatus} presentation={FEE_PAYMENT_STATUS} />,
                },
                { label: 'Date de paiement', value: viewing.paidDate && formatDate(viewing.paidDate) },
                { label: 'N° de facture ou de quittance', value: viewing.reference },
                { label: 'Bénéficiaire', value: viewing.payee },
                { label: 'Date de la facture', value: viewing.feeDate && formatDate(viewing.feeDate) },
                { label: 'Dossier', value: viewing.dossierNumber },
                { label: 'Modifié le', value: formatDateTime(viewing.updatedAt) },
                { label: 'Notes', value: viewing.notes, wide: true },
                {
                  label: 'Documents',
                  value: <AttachmentList ownerType="FEE" ownerId={viewing.id} />,
                  wide: true,
                },
              ]
            : []
        }
        onEdit={
          canEdit && viewing
            ? () => {
                setEditing({ fee: viewing, markPaid: false });
                setViewing(null);
              }
            : undefined
        }
      />
      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent size="lg">
          {editing !== null && (
            <FeeForm
              dossierId={dossierId}
              fee={editing.fee}
              markPaid={editing.markPaid}
              onDone={() => setEditing(null)}
            />
          )}
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={`Supprimer le frais « ${deleting ? feeLabel(deleting) : ''} » ?`}
        description="Seul un frais à payer peut être supprimé. Un frais réglé doit d'abord repasser « à payer »."
        confirmLabel="Supprimer"
        destructive
        loading={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting)}
      />
    </>
  );
}
