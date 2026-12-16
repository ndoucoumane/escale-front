import * as React from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { RotateCcw } from 'lucide-react';
import { z } from 'zod';
import { StatusBadge } from '@/components/common/status-badge';
import { InlineAlert } from '@/components/feedback/inline-alert';
import { DatePicker } from '@/components/forms/date-picker';
import { FormField } from '@/components/forms/form-field';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  DialogBody,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import { toApiError, type ApiError } from '@/lib/api';
import { businessToday } from '@/lib/business-calendar';
import { formatDate } from '@/lib/format';
import { applyFieldErrors } from '@/lib/forms';
import { BAD_RETURN_ISSUER_LABELS, BESC_STATUS } from '../../constants';
import { documentApi, documentKeys } from '../../documents-api';
import type { BadReturn, BadReturnIssuer, DossierFee } from '../../types';
import { useInvalidateDocuments } from './use-invalidate-documents';

const ISSUERS = Object.keys(BAD_RETURN_ISSUER_LABELS) as BadReturnIssuer[];
const notInFuture = (value: string) => value <= businessToday();

/** Renvoi en attente d'une facture : le dernier, s'il n'est pas encore resoumis. */
const openReturn = (fee: DossierFee): BadReturn | undefined =>
  fee.returns.find((r) => r.resubmittedOn === null);

const returnSchema = z.object({
  returnedOn: z
    .string()
    .min(1, 'Indiquez la date du renvoi.')
    .refine(notInFuture, 'La date ne peut pas être dans le futur.'),
  returnedBy: z.enum(ISSUERS as [BadReturnIssuer, ...BadReturnIssuer[]]),
  reason: z
    .string()
    .trim()
    .min(1, 'Indiquez ce qu’il manque pour valider la facture.')
    .max(1000, '1000 caractères maximum.'),
});
type ReturnValues = z.infer<typeof returnSchema>;

/** Signale le renvoi d'une facture BAD / BSC : elle passe « Renvoyé » avec son motif. */
export function BadReturnForm({
  dossierId,
  fee,
  label,
  onDone,
}: {
  dossierId: string;
  fee: DossierFee;
  label: string;
  onDone: () => void;
}) {
  const invalidate = useInvalidateDocuments(dossierId);
  const [formError, setFormError] = React.useState<ApiError | null>(null);
  const mutation = useMutation({
    mutationFn: (values: ReturnValues) => documentApi.returnBad(fee.id, values),
    meta: { silentError: true, successMessage: 'Renvoi enregistré.' },
    onSuccess: () => invalidate(documentKeys.fees(dossierId)),
  });
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ReturnValues>({
    resolver: zodResolver(returnSchema),
    defaultValues: { returnedOn: businessToday(), returnedBy: 'CUSTOMS', reason: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await mutation.mutateAsync(values);
      onDone();
    } catch (error) {
      const apiError = toApiError(error);
      if (!applyFieldErrors(apiError, setError, ['returnedOn', 'returnedBy', 'reason'] as const)) {
        setFormError(apiError);
      }
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex min-h-0 flex-col">
      <DialogHeader>
        <DialogTitle>Signaler un renvoi</DialogTitle>
        <DialogDescription>
          {label}
          {fee.reference ? ` n° ${fee.reference}` : ''} renvoyée : elle passe « Renvoyé » jusqu’à sa
          resoumission.
        </DialogDescription>
      </DialogHeader>
      <DialogBody className="space-y-5">
        {formError && <InlineAlert tone="danger">{formError.message}</InlineAlert>}
        <div className="grid gap-5 sm:grid-cols-2">
          <FormField label="Date du renvoi" required error={errors.returnedOn?.message}>
            {(field) => (
              <Controller
                control={control}
                name="returnedOn"
                render={({ field: { value, onChange } }) => (
                  <DatePicker {...field} value={value} onChange={onChange} />
                )}
              />
            )}
          </FormField>
          <FormField label="Renvoyé par" required error={errors.returnedBy?.message}>
            {(field) => (
              <Controller
                control={control}
                name="returnedBy"
                render={({ field: { value, onChange } }) => (
                  <Select value={value} onValueChange={onChange}>
                    <SelectTrigger {...field}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ISSUERS.map((issuer) => (
                        <SelectItem key={issuer} value={issuer}>
                          {BAD_RETURN_ISSUER_LABELS[issuer]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            )}
          </FormField>
          <FormField
            label="Motif du renvoi"
            required
            error={errors.reason?.message}
            hint="Informations ou pièces manquantes à compléter."
            className="sm:col-span-2"
          >
            {(field) => (
              <Textarea
                {...field}
                {...register('reason')}
                rows={3}
                placeholder="Ex. Facture commerciale non signée"
              />
            )}
          </FormField>
        </div>
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={onDone} disabled={isSubmitting}>
          Annuler
        </Button>
        <Button type="submit" loading={isSubmitting}>
          Enregistrer le renvoi
        </Button>
      </DialogFooter>
    </form>
  );
}

/** Resoumission d'une facture complétée : le renvoi est clos et le traitement repasse « En cours ». */
export function BadResubmissionForm({
  dossierId,
  fee,
  onDone,
}: {
  dossierId: string;
  fee: DossierFee;
  onDone: () => void;
}) {
  const invalidate = useInvalidateDocuments(dossierId);
  const pending = openReturn(fee);
  const [formError, setFormError] = React.useState<ApiError | null>(null);
  const mutation = useMutation({
    mutationFn: (resubmittedOn: string) => documentApi.resubmitBad(fee.id, resubmittedOn),
    meta: { silentError: true, successMessage: 'Facture resoumise.' },
    onSuccess: () => invalidate(documentKeys.fees(dossierId)),
  });
  const schema = z.object({
    resubmittedOn: z
      .string()
      .min(1, 'Indiquez la date de resoumission.')
      .refine(notInFuture, 'La date ne peut pas être dans le futur.')
      .refine((v) => !pending || v >= pending.returnedOn, 'La resoumission précède le renvoi.'),
  });
  const {
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<{ resubmittedOn: string }>({
    resolver: zodResolver(schema),
    defaultValues: { resubmittedOn: businessToday() },
  });

  const onSubmit = handleSubmit(async ({ resubmittedOn }) => {
    setFormError(null);
    try {
      await mutation.mutateAsync(resubmittedOn);
      onDone();
    } catch (error) {
      const apiError = toApiError(error);
      if (!applyFieldErrors(apiError, setError, ['resubmittedOn'] as const)) setFormError(apiError);
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex min-h-0 flex-col">
      <DialogHeader>
        <DialogTitle>Marquer resoumis</DialogTitle>
        <DialogDescription>
          La facture complétée a été resoumise : son traitement repasse « En cours ».
        </DialogDescription>
      </DialogHeader>
      <DialogBody className="space-y-5">
        {formError && <InlineAlert tone="danger">{formError.message}</InlineAlert>}
        {pending && (
          <InlineAlert tone="warning">
            Renvoyée le {formatDate(pending.returnedOn)} par {BAD_RETURN_ISSUER_LABELS[pending.returnedBy]} :{' '}
            {pending.reason}
          </InlineAlert>
        )}
        <FormField label="Date de resoumission" required error={errors.resubmittedOn?.message}>
          {(field) => (
            <Controller
              control={control}
              name="resubmittedOn"
              render={({ field: { value, onChange } }) => (
                <DatePicker {...field} value={value} onChange={onChange} />
              )}
            />
          )}
        </FormField>
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={onDone} disabled={isSubmitting}>
          Annuler
        </Button>
        <Button type="submit" loading={isSubmitting}>
          Marquer resoumis
        </Button>
      </DialogFooter>
    </form>
  );
}

/** Statut d'un renvoi : à compléter tant qu'il n'est pas resoumis. */
function ReturnState({ badReturn }: { badReturn: BadReturn }) {
  return badReturn.resubmittedOn === null ? (
    <Badge tone="danger">À compléter</Badge>
  ) : (
    <Badge tone="success">Resoumis le {formatDate(badReturn.resubmittedOn)}</Badge>
  );
}

/** Historique des renvois d'une facture, dans ses détails. */
export function BadReturnHistory({ returns }: { returns: readonly BadReturn[] }) {
  if (returns.length === 0) return <span className="text-muted-foreground">Aucun renvoi</span>;
  return (
    <ol className="space-y-3">
      {[...returns].reverse().map((r) => (
        <li key={r.id} className="rounded-lg border border-border p-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>
              {formatDate(r.returnedOn)} · {BAD_RETURN_ISSUER_LABELS[r.returnedBy]}
            </span>
            <ReturnState badReturn={r} />
          </div>
          <p className="mt-1.5 text-sm whitespace-pre-line">{r.reason}</p>
        </li>
      ))}
    </ol>
  );
}

/**
 * Tableau des renvois de facture BAD / BSC du dossier : renvois en attente d'abord, puis l'historique
 * des renvois resoumis, du plus récent au plus ancien.
 */
export function BadReturnsTable({
  fees,
  labelOf,
  onResubmit,
  onView,
}: {
  fees: readonly DossierFee[];
  labelOf: (fee: DossierFee) => string;
  /** Absent : consultation seule. */
  onResubmit?: (fee: DossierFee) => void;
  onView: (fee: DossierFee) => void;
}) {
  const rows = fees
    .flatMap((fee) => fee.returns.map((badReturn) => ({ fee, badReturn })))
    .sort(
      (a, b) =>
        Number(b.badReturn.resubmittedOn === null) - Number(a.badReturn.resubmittedOn === null) ||
        b.badReturn.returnedOn.localeCompare(a.badReturn.returnedOn),
    );

  if (rows.length === 0) {
    return (
      <p className="px-4 py-10 text-center text-sm text-muted-foreground">
        Aucune facture BAD / BSC renvoyée pour ce dossier.
      </p>
    );
  }
  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Facture</TableHead>
            <TableHead>Renvoyée le</TableHead>
            <TableHead>Par</TableHead>
            <TableHead>Motif du renvoi</TableHead>
            <TableHead>Suivi</TableHead>
            <TableHead>Traitement</TableHead>
            {onResubmit && <TableHead className="w-36 text-right">Action</TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map(({ fee, badReturn }) => (
            <TableRow key={badReturn.id}>
              <TableCell>
                <button
                  type="button"
                  className="text-left font-medium text-brand-800 hover:underline"
                  onClick={() => onView(fee)}
                >
                  {labelOf(fee)}
                </button>
                {fee.reference && <p className="text-xs text-muted-foreground">N° {fee.reference}</p>}
              </TableCell>
              <TableCell className="whitespace-nowrap">{formatDate(badReturn.returnedOn)}</TableCell>
              <TableCell>{BAD_RETURN_ISSUER_LABELS[badReturn.returnedBy]}</TableCell>
              <TableCell className="max-w-sm min-w-48 whitespace-pre-line">{badReturn.reason}</TableCell>
              <TableCell className="whitespace-nowrap">
                <ReturnState badReturn={badReturn} />
              </TableCell>
              <TableCell>
                {fee.bescStatus && <StatusBadge status={fee.bescStatus} presentation={BESC_STATUS} />}
              </TableCell>
              {onResubmit && (
                <TableCell className="text-right">
                  {badReturn.resubmittedOn === null && fee.bescStatus === 'RETURNED' && (
                    <Button variant="outline" size="sm" onClick={() => onResubmit(fee)}>
                      <RotateCcw />
                      Marquer resoumis
                    </Button>
                  )}
                </TableCell>
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
