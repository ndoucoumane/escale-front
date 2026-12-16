import * as React from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Ship, Trash2 } from 'lucide-react';
import { z } from 'zod';
import { ConfirmDialog } from '@/components/feedback/confirm-dialog';
import { EmptyState } from '@/components/feedback/empty-state';
import { ErrorState } from '@/components/feedback/error-state';
import { TableSkeleton } from '@/components/feedback/loading-state';
import { InlineAlert } from '@/components/feedback/inline-alert';
import { FormField } from '@/components/forms/form-field';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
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
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/features/auth/auth-context';
import { Permissions } from '@/features/auth/permissions';
import { ErrorCodes, toApiError, type ApiError } from '@/lib/api';
import { formatDate, formatMoney } from '@/lib/format';
import { applyFieldErrors } from '@/lib/forms';
import { parseDecimal } from '../container-number';
import { documentApi, documentKeys } from '../documents-api';
import type { ShippingLineFreeTime } from '../types';
import { ShippingLinePicker } from './shipping-line-picker';
import { RowActions } from './documents/row-actions';

const freeDays = z
  .string()
  .refine((v) => /^\d+$/.test(v.trim()) && Number(v) <= 365, 'Entre 0 et 365 jours.');
const rate = z.string().refine((v) => !Number.isNaN(parseDecimal(v)), 'Montant invalide (ex. 25 000).');

const schema = z.object({
  shippingLine: z.string().trim().min(1, 'Choisissez la compagnie.').max(100, '100 caractères maximum.'),
  demurrageFreeDays: freeDays,
  demurrageDailyRate: rate,
  detentionFreeDays: freeDays,
  detentionDailyRate: rate,
  notes: z.string().trim().max(500, '500 caractères maximum.'),
});
type Values = z.infer<typeof schema>;
const FIELDS = Object.keys(schema.shape) as (keyof Values)[];

const decimalText = (value: number | null) => (value === null ? '' : String(value).replace('.', ','));

/** Jours gratuits et tarif d'une période, sur deux lignes. */
function Terms({ days, rate: dailyRate }: { days: number; rate: number | null }) {
  return (
    <div>
      <p className="tabular font-medium">
        {days} jour{days > 1 ? 's' : ''} gratuit{days > 1 ? 's' : ''}
      </p>
      <p className="tabular text-xs text-muted-foreground">
        {dailyRate === null ? 'Tarif non renseigné' : `puis ${formatMoney(dailyRate, 'XOF')} / jour`}
      </p>
    </div>
  );
}

function LineForm({ line, onDone }: { line: ShippingLineFreeTime | null; onDone: () => void }) {
  const queryClient = useQueryClient();
  const [formError, setFormError] = React.useState<ApiError | null>(null);
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      shippingLine: line?.shippingLine ?? '',
      demurrageFreeDays: line ? String(line.demurrageFreeDays) : '',
      demurrageDailyRate: decimalText(line?.demurrageDailyRate ?? null),
      detentionFreeDays: line ? String(line.detentionFreeDays) : '',
      detentionDailyRate: decimalText(line?.detentionDailyRate ?? null),
      notes: line?.notes ?? '',
    },
  });

  const mutation = useMutation({
    mutationFn: (values: Values) => {
      const request = {
        shippingLine: values.shippingLine,
        demurrageFreeDays: Number(values.demurrageFreeDays),
        demurrageDailyRate: parseDecimal(values.demurrageDailyRate),
        detentionFreeDays: Number(values.detentionFreeDays),
        detentionDailyRate: parseDecimal(values.detentionDailyRate),
        notes: values.notes.trim() || null,
      };
      return line
        ? documentApi.updateFreeTimeLine(line.id, { ...request, version: line.version })
        : documentApi.createFreeTimeLine(request);
    },
    meta: { silentError: true, successMessage: line ? 'Grille modifiée.' : 'Armateur ajouté à la grille.' },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: documentKeys.freeTimeGrid }),
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await mutation.mutateAsync(values);
      onDone();
    } catch (error) {
      const apiError = toApiError(error);
      if (apiError.code === ErrorCodes.DUPLICATE_RESOURCE) {
        setError('shippingLine', { message: apiError.message }, { shouldFocus: true });
      } else if (!applyFieldErrors(apiError, setError, FIELDS)) {
        setFormError(apiError);
      }
    }
  });

  const daysField = (name: 'demurrageFreeDays' | 'detentionFreeDays', label: string) => (
    <FormField label={label} required error={errors[name]?.message}>
      {(field) => <Input {...field} {...register(name)} inputMode="numeric" autoComplete="off" />}
    </FormField>
  );
  const rateField = (name: 'demurrageDailyRate' | 'detentionDailyRate', label: string) => (
    <FormField label={label} error={errors[name]?.message}>
      {(field) => <Input {...field} {...register(name)} inputMode="decimal" autoComplete="off" />}
    </FormField>
  );

  return (
    <form onSubmit={onSubmit} noValidate className="flex min-h-0 flex-col">
      <DialogHeader>
        <DialogTitle>{line ? `Franchise ${line.shippingLine}` : 'Ajouter un armateur'}</DialogTitle>
        <DialogDescription>
          Conditions habituelles de la compagnie. Elles préremplissent la franchise des conteneurs, qui reste
          modifiable au cas par cas.
        </DialogDescription>
      </DialogHeader>
      <DialogBody className="space-y-5">
        {formError && <InlineAlert tone="danger">{formError.message}</InlineAlert>}
        <FormField label="Compagnie maritime" required error={errors.shippingLine?.message}>
          {(field) => (
            <Controller
              control={control}
              name="shippingLine"
              render={({ field: { value, onChange } }) => (
                <ShippingLinePicker {...field} value={value} onChange={onChange} />
              )}
            />
          )}
        </FormField>
        <div className="grid gap-5 sm:grid-cols-2">
          {daysField('demurrageFreeDays', 'Franchise surestaries (jours)')}
          {rateField('demurrageDailyRate', 'Surestaries par jour (FCFA)')}
          {daysField('detentionFreeDays', 'Franchise détention (jours)')}
          {rateField('detentionDailyRate', 'Détention par jour (FCFA)')}
        </div>
        <FormField
          label="Remarques"
          error={errors.notes?.message}
          hint="Ex. contrat 2026, tarif reefer différent."
        >
          {(field) => <Textarea {...field} {...register('notes')} rows={2} />}
        </FormField>
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={onDone} disabled={isSubmitting}>
          Annuler
        </Button>
        <Button type="submit" loading={isSubmitting}>
          {line ? 'Enregistrer' : 'Ajouter'}
        </Button>
      </DialogFooter>
    </form>
  );
}

/** Grille de franchise par armateur : consultée par tous, gérée par les responsables. */
export function FreeTimeGrid() {
  const { can } = useAuth();
  const canManage = can({ allOf: [Permissions.TRANSIT_FREE_TIME_MANAGE] });
  const queryClient = useQueryClient();
  const grid = useQuery({ queryKey: documentKeys.freeTimeGrid, queryFn: documentApi.freeTimeGrid });
  const [editing, setEditing] = React.useState<ShippingLineFreeTime | 'new' | null>(null);
  const [removing, setRemoving] = React.useState<ShippingLineFreeTime | null>(null);
  const remove = useMutation({
    mutationFn: (line: ShippingLineFreeTime) => documentApi.deleteFreeTimeLine(line.id),
    meta: { successMessage: 'Armateur retiré de la grille.' },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: documentKeys.freeTimeGrid }),
    onSettled: () => setRemoving(null),
  });

  return (
    <>
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Grille des armateurs</CardTitle>
            <CardDescription>
              Franchise habituelle de chaque compagnie maritime. Elle préremplit celle des conteneurs du
              dossier de la même compagnie.
            </CardDescription>
          </div>
          {canManage && (
            <Button variant="outline" size="sm" onClick={() => setEditing('new')}>
              <Plus />
              Ajouter un armateur
            </Button>
          )}
        </CardHeader>
        {grid.error ? (
          <ErrorState error={grid.error} onRetry={() => void grid.refetch()} />
        ) : !grid.data ? (
          <TableSkeleton rows={3} columns={4} />
        ) : grid.data.length === 0 ? (
          <EmptyState
            className="py-12"
            icon={<Ship />}
            title="Aucun armateur dans la grille"
            description={
              canManage
                ? 'Ajoutez les compagnies avec lesquelles vous travaillez : la franchise des conteneurs sera préremplie.'
                : 'Un responsable doit renseigner la franchise habituelle de chaque compagnie.'
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Compagnie</TableHead>
                  <TableHead>Surestaries</TableHead>
                  <TableHead>Détention</TableHead>
                  <TableHead>Remarques</TableHead>
                  <TableHead>Mise à jour</TableHead>
                  {canManage && <TableHead className="w-20 text-right">Actions</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {grid.data.map((line) => (
                  <TableRow key={line.id}>
                    <TableCell className="font-semibold">{line.shippingLine}</TableCell>
                    <TableCell>
                      <Terms days={line.demurrageFreeDays} rate={line.demurrageDailyRate} />
                    </TableCell>
                    <TableCell>
                      <Terms days={line.detentionFreeDays} rate={line.detentionDailyRate} />
                    </TableCell>
                    <TableCell className="max-w-64 truncate text-muted-foreground">
                      {line.notes ?? '—'}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">
                      {formatDate(line.updatedAt)}
                    </TableCell>
                    {canManage && (
                      <TableCell className="text-right">
                        <RowActions
                          label={line.shippingLine}
                          actions={[
                            { label: 'Modifier', icon: <Pencil />, onSelect: () => setEditing(line) },
                            {
                              label: 'Retirer de la grille',
                              icon: <Trash2 />,
                              onSelect: () => setRemoving(line),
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
        )}
      </Card>

      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent>
          {editing && <LineForm line={editing === 'new' ? null : editing} onDone={() => setEditing(null)} />}
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(open) => !open && setRemoving(null)}
        title={`Retirer ${removing?.shippingLine ?? ''} de la grille ?`}
        description="Les conteneurs déjà saisis gardent leur franchise. Les prochains ne seront plus préremplis."
        confirmLabel="Retirer"
        destructive
        loading={remove.isPending}
        onConfirm={() => removing && remove.mutate(removing)}
      />
    </>
  );
}
