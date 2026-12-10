import * as React from 'react';
import { Link, useNavigate } from 'react-router';
import { Controller, useForm, useWatch, type UseFormRegisterReturn } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Container as ContainerIcon, Pencil, Unlink } from 'lucide-react';
import { z } from 'zod';
import { ConfirmDialog } from '@/components/feedback/confirm-dialog';
import { InlineAlert } from '@/components/feedback/inline-alert';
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
import { containerPath } from '@/app/router/paths';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { ErrorCodes, toApiError, type ApiError } from '@/lib/api';
import { formatNumber, formatWeightKg } from '@/lib/format';
import { applyFieldErrors } from '@/lib/forms';
import { CONTAINER_TYPE_LABELS } from '../../constants';
import { isContainerNumberFormat, normalizeContainerNumber, parseDecimal } from '../../container-number';
import { documentApi, documentKeys } from '../../documents-api';
import type { Container, ContainerType, DossierContainer } from '../../types';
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

/** Chargement du conteneur pour ce dossier (commun au rattachement et à la modification). */
const loadSchema = z.object({
  sealNumber: text(50),
  goodsDescription: text(1000),
  grossWeightKg: decimal,
  packageCount: count,
});

const attachSchema = loadSchema.extend({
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
});
type AttachValues = z.infer<typeof attachSchema>;
type LoadValues = z.infer<typeof loadSchema>;

const LOAD_FIELDS = ['sealNumber', 'goodsDescription', 'grossWeightKg', 'packageCount'] as const;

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

function AttachForm({ dossierId, onDone }: { dossierId: string; onDone: () => void }) {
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
      }),
    meta: { silentError: true, successMessage: 'Conteneur rattaché.' },
    onSuccess: () => invalidate(documentKeys.containers(dossierId)),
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
  onDone,
}: {
  dossierId: string;
  association: DossierContainer;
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
        version: association.version,
      }),
    meta: { silentError: true, successMessage: 'Chargement enregistré.' },
    onSuccess: () => invalidate(documentKeys.containers(dossierId)),
  });
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoadValues>({
    resolver: zodResolver(loadSchema),
    defaultValues: {
      sealNumber: association.sealNumber ?? '',
      goodsDescription: association.goodsDescription ?? '',
      grossWeightKg:
        association.grossWeightKg === null ? '' : String(association.grossWeightKg).replace('.', ','),
      packageCount: association.packageCount === null ? '' : String(association.packageCount),
    },
  });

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
        <DialogTitle>Chargement de {association.container.containerNumber}</DialogTitle>
        <DialogDescription>Le conteneur lui-même (type, taille, tare) ne change pas.</DialogDescription>
      </DialogHeader>
      <DialogBody className="space-y-5">
        {formError && <InlineAlert tone="danger">{formError.message}</InlineAlert>}
        <div className="grid gap-5 sm:grid-cols-2">
          <LoadFields register={(name) => register(name)} errors={errors} />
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

/** Conteneurs rattachés au dossier, avec leur chargement. */
export function ContainersTab({ dossierId, canEdit }: { dossierId: string; canEdit: boolean }) {
  const navigate = useNavigate();
  const invalidate = useInvalidateDocuments(dossierId);
  const containers = useQuery({
    queryKey: documentKeys.containers(dossierId),
    queryFn: () => documentApi.containers(dossierId),
  });
  const [attaching, setAttaching] = React.useState(false);
  const [editing, setEditing] = React.useState<DossierContainer | null>(null);
  const [detaching, setDetaching] = React.useState<DossierContainer | null>(null);
  const detach = useMutation({
    mutationFn: (association: DossierContainer) => documentApi.detachContainer(dossierId, association.id),
    meta: { successMessage: 'Conteneur détaché.' },
    onSuccess: () => invalidate(documentKeys.containers(dossierId)),
    onSettled: () => setDetaching(null),
  });

  return (
    <>
      <DocumentCard
        title="Conteneurs"
        description="Conteneurs du dossier, scellés et chargement."
        addLabel="Rattacher"
        onAdd={canEdit ? () => setAttaching(true) : undefined}
        query={containers}
        emptyIcon={<ContainerIcon />}
        emptyTitle="Aucun conteneur"
        emptyDescription="Rattachez les conteneurs transportés pour ce dossier."
      >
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
                  {canEdit && (
                    <TableCell className="text-right">
                      <RowActions
                        label={association.container.containerNumber}
                        actions={[
                          {
                            label: 'Modifier le chargement',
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
          {attaching && <AttachForm dossierId={dossierId} onDone={() => setAttaching(false)} />}
        </DialogContent>
      </Dialog>
      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent size="lg">
          {editing && (
            <LoadForm dossierId={dossierId} association={editing} onDone={() => setEditing(null)} />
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
