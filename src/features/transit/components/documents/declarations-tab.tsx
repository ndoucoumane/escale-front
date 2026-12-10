import * as React from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery } from '@tanstack/react-query';
import { FileText, Pencil, Trash2 } from 'lucide-react';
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
import { formatDate, formatDateTime } from '@/lib/format';
import { applyFieldErrors } from '@/lib/forms';
import { CUSTOMS_CIRCUIT, CUSTOMS_CIRCUIT_HINTS, CUSTOMS_STATUS } from '../../constants';
import { documentApi, documentKeys, type DeclarationRequest } from '../../documents-api';
import type { CustomsCircuit, CustomsDeclaration, CustomsStatus } from '../../types';
import { AttachmentList, AttachmentsField } from './attachments';
import { DetailsSheet } from './details-sheet';
import { DocumentCard } from './document-card';
import { RowActions } from './row-actions';
import { reportAttachmentFailures, useAttachmentDraft } from './use-attachment-draft';
import { useInvalidateDocuments } from './use-invalidate-documents';

const CUSTOMS_STATUSES = Object.keys(CUSTOMS_STATUS) as CustomsStatus[];
const CUSTOMS_CIRCUITS = Object.keys(CUSTOMS_CIRCUIT) as CustomsCircuit[];
/** Valeur du sélecteur pour « pas encore attribué » (un Select Radix n'accepte pas de valeur vide). */
const NO_CIRCUIT = 'NONE';
const text = (max: number) => z.string().trim().max(max, `${max} caractères maximum.`);

const declarationSchema = z.object({
  declarationNumber: z
    .string()
    .trim()
    .min(1, 'Saisissez le numéro de déclaration.')
    .max(50, '50 caractères maximum.'),
  declarationDate: z
    .string()
    .refine((value) => value === '' || value <= businessToday(), 'La date ne peut pas être dans le futur.'),
  customsOffice: z
    .string()
    .trim()
    .min(1, 'Saisissez le bureau de douane.')
    .max(100, '100 caractères maximum.'),
  customsRegime: text(50),
  customsStatus: z.enum(CUSTOMS_STATUSES as [CustomsStatus, ...CustomsStatus[]]),
  customsCircuit: z.enum([NO_CIRCUIT, ...CUSTOMS_CIRCUITS] as [string, ...string[]]),
  customsReference: text(100),
  notes: text(2000),
});
type DeclarationValues = z.infer<typeof declarationSchema>;
const FIELDS = [
  'declarationNumber',
  'declarationDate',
  'customsOffice',
  'customsRegime',
  'customsStatus',
  'customsCircuit',
  'customsReference',
  'notes',
] as const;

const orNull = (value: string) => (value === '' ? null : value);

function DeclarationForm({
  dossierId,
  declaration,
  onDone,
}: {
  dossierId: string;
  declaration: CustomsDeclaration | null;
  onDone: () => void;
}) {
  const invalidate = useInvalidateDocuments(dossierId);
  const [formError, setFormError] = React.useState<ApiError | null>(null);
  const attachments = useAttachmentDraft('DECLARATION', declaration?.id ?? null);
  const mutation = useMutation({
    mutationFn: (request: DeclarationRequest) =>
      declaration
        ? documentApi.updateDeclaration(declaration.id, { ...request, version: declaration.version })
        : documentApi.addDeclaration(dossierId, request),
    meta: {
      silentError: true,
      successMessage: declaration ? 'Déclaration enregistrée.' : 'Déclaration ajoutée.',
    },
    onSuccess: () => invalidate(documentKeys.declarations(dossierId)),
  });

  const {
    register,
    control,
    handleSubmit,
    setError,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<DeclarationValues>({
    resolver: zodResolver(declarationSchema),
    defaultValues: {
      declarationNumber: declaration?.declarationNumber ?? '',
      declarationDate: declaration?.declarationDate ?? '',
      customsOffice: declaration?.customsOffice ?? '',
      customsRegime: declaration?.customsRegime ?? '',
      customsStatus: declaration?.customsStatus ?? 'DRAFT',
      customsCircuit: declaration?.customsCircuit ?? NO_CIRCUIT,
      customsReference: declaration?.customsReference ?? '',
      notes: declaration?.notes ?? '',
    },
  });

  // Le circuit est attribué par la douane après le dépôt : jamais sur un brouillon.
  const status = useWatch({ control, name: 'customsStatus' });
  const circuit = useWatch({ control, name: 'customsCircuit' });
  const isDraft = status === 'DRAFT';

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const saved = await mutation.mutateAsync({
        ...values,
        customsCircuit:
          values.customsStatus === 'DRAFT' || values.customsCircuit === NO_CIRCUIT
            ? null
            : (values.customsCircuit as CustomsCircuit),
        declarationDate: orNull(values.declarationDate),
        customsRegime: orNull(values.customsRegime),
        customsReference: orNull(values.customsReference),
        notes: orNull(values.notes),
      });
      reportAttachmentFailures(await attachments.commit(saved.id));
      onDone();
    } catch (error) {
      const apiError = toApiError(error);
      if (apiError.code === ErrorCodes.DUPLICATE_RESOURCE) {
        setError('declarationNumber', { message: apiError.message }, { shouldFocus: true });
      } else if (!applyFieldErrors(apiError, setError, FIELDS)) {
        setFormError(apiError);
        if (apiError.code === ErrorCodes.CONCURRENT_MODIFICATION)
          invalidate(documentKeys.declarations(dossierId));
      }
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex min-h-0 flex-col">
      <DialogHeader>
        <DialogTitle>{declaration ? 'Modifier la déclaration' : 'Nouvelle déclaration'}</DialogTitle>
        <DialogDescription>Le numéro est unique par bureau de douane.</DialogDescription>
      </DialogHeader>
      <DialogBody className="space-y-5">
        {formError && <InlineAlert tone="danger">{formError.message}</InlineAlert>}
        <div className="grid gap-5 sm:grid-cols-2">
          <FormField label="N° de déclaration" required error={errors.declarationNumber?.message}>
            {(field) => (
              <Input
                {...field}
                {...register('declarationNumber')}
                autoComplete="off"
                className="font-mono uppercase"
              />
            )}
          </FormField>
          <FormField label="Date de déclaration" error={errors.declarationDate?.message}>
            {(field) => (
              <Controller
                control={control}
                name="declarationDate"
                render={({ field: { value, onChange } }) => (
                  <DatePicker {...field} value={value} onChange={onChange} />
                )}
              />
            )}
          </FormField>
          <FormField label="Bureau de douane" required error={errors.customsOffice?.message}>
            {(field) => (
              <Input
                {...field}
                {...register('customsOffice')}
                autoComplete="off"
                placeholder="Ex. Dakar Port"
              />
            )}
          </FormField>
          <FormField label="Régime douanier" error={errors.customsRegime?.message} hint="Code du régime.">
            {(field) => <Input {...field} {...register('customsRegime')} autoComplete="off" />}
          </FormField>
          <FormField label="Statut douanier" required error={errors.customsStatus?.message}>
            {(field) => (
              <Controller
                control={control}
                name="customsStatus"
                render={({ field: { value, onChange } }) => (
                  <Select
                    value={value}
                    onValueChange={(next) => {
                      onChange(next);
                      if (next === 'DRAFT') setValue('customsCircuit', NO_CIRCUIT);
                    }}
                  >
                    <SelectTrigger {...field}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {CUSTOMS_STATUSES.map((status) => (
                        <SelectItem key={status} value={status}>
                          {CUSTOMS_STATUS[status].label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            )}
          </FormField>
          <FormField
            label="Circuit douane"
            error={errors.customsCircuit?.message}
            hint={
              isDraft
                ? 'Attribué par la douane après le dépôt de la déclaration.'
                : circuit !== NO_CIRCUIT
                  ? CUSTOMS_CIRCUIT_HINTS[circuit as CustomsCircuit]
                  : undefined
            }
          >
            {(field) => (
              <Controller
                control={control}
                name="customsCircuit"
                render={({ field: { value, onChange } }) => (
                  <Select value={value} onValueChange={onChange} disabled={isDraft}>
                    <SelectTrigger {...field}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NO_CIRCUIT}>Non attribué</SelectItem>
                      {CUSTOMS_CIRCUITS.map((option) => (
                        <SelectItem key={option} value={option}>
                          {CUSTOMS_CIRCUIT[option].label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            )}
          </FormField>
          <FormField label="Référence douane" error={errors.customsReference?.message}>
            {(field) => <Input {...field} {...register('customsReference')} autoComplete="off" />}
          </FormField>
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
          {declaration ? 'Enregistrer' : 'Ajouter la déclaration'}
        </Button>
      </DialogFooter>
    </form>
  );
}

/** Déclarations en douane du dossier. Une déclaration déposée ne se supprime pas : elle passe en « Annulée ». */
export function DeclarationsTab({ dossierId, canEdit }: { dossierId: string; canEdit: boolean }) {
  const invalidate = useInvalidateDocuments(dossierId);
  const declarations = useQuery({
    queryKey: documentKeys.declarations(dossierId),
    queryFn: () => documentApi.declarations(dossierId),
  });
  const [editing, setEditing] = React.useState<CustomsDeclaration | 'new' | null>(null);
  const [deleting, setDeleting] = React.useState<CustomsDeclaration | null>(null);
  const [viewing, setViewing] = React.useState<CustomsDeclaration | null>(null);
  const remove = useMutation({
    mutationFn: (declaration: CustomsDeclaration) => documentApi.deleteDeclaration(declaration.id),
    meta: { successMessage: 'Déclaration supprimée.' },
    onSuccess: () => invalidate(documentKeys.declarations(dossierId)),
    onSettled: () => setDeleting(null),
  });

  return (
    <>
      <DocumentCard
        title="Déclarations en douane"
        description="Numéro, bureau, régime et statut douanier de chaque déclaration."
        addLabel="Ajouter"
        onAdd={canEdit ? () => setEditing('new') : undefined}
        query={declarations}
        emptyIcon={<FileText />}
        emptyTitle="Aucune déclaration"
        emptyDescription="Ajoutez les déclarations déposées en douane pour ce dossier."
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>N° de déclaration</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Bureau</TableHead>
                <TableHead>Régime</TableHead>
                <TableHead>Statut</TableHead>
                <TableHead>Circuit</TableHead>
                <TableHead>Référence</TableHead>
                {canEdit && <TableHead className="w-20 text-right">Actions</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {declarations.data?.map((declaration) => (
                <TableRow
                  key={declaration.id}
                  className="cursor-pointer"
                  onClick={() => setViewing(declaration)}
                >
                  <TableCell>
                    <button
                      type="button"
                      className="tabular font-mono font-medium text-brand-800 hover:underline"
                      onClick={(event) => {
                        event.stopPropagation();
                        setViewing(declaration);
                      }}
                    >
                      {declaration.declarationNumber}
                    </button>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {formatDate(declaration.declarationDate)}
                  </TableCell>
                  <TableCell>{declaration.customsOffice}</TableCell>
                  <TableCell>{declaration.customsRegime ?? '—'}</TableCell>
                  <TableCell>
                    <StatusBadge status={declaration.customsStatus} presentation={CUSTOMS_STATUS} />
                  </TableCell>
                  <TableCell>
                    {declaration.customsCircuit ? (
                      <StatusBadge status={declaration.customsCircuit} presentation={CUSTOMS_CIRCUIT} />
                    ) : (
                      '—'
                    )}
                  </TableCell>
                  <TableCell>{declaration.customsReference ?? '—'}</TableCell>
                  {canEdit && (
                    <TableCell className="text-right">
                      <RowActions
                        label={declaration.declarationNumber}
                        actions={[
                          { label: 'Modifier', icon: <Pencil />, onSelect: () => setEditing(declaration) },
                          ...(declaration.deletable
                            ? [
                                {
                                  label: 'Supprimer le brouillon',
                                  icon: <Trash2 />,
                                  onSelect: () => setDeleting(declaration),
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
        title={<span className="font-mono">{viewing?.declarationNumber}</span>}
        description="Déclaration en douane"
        rows={
          viewing
            ? [
                {
                  label: 'Statut douanier',
                  value: <StatusBadge status={viewing.customsStatus} presentation={CUSTOMS_STATUS} />,
                },
                {
                  label: 'Circuit douane',
                  value: viewing.customsCircuit && (
                    <span className="flex flex-col items-start gap-1">
                      <StatusBadge status={viewing.customsCircuit} presentation={CUSTOMS_CIRCUIT} />
                      <span className="text-xs text-muted-foreground">
                        {CUSTOMS_CIRCUIT_HINTS[viewing.customsCircuit]}
                      </span>
                    </span>
                  ),
                },
                { label: 'Date de déclaration', value: formatDate(viewing.declarationDate) },
                { label: 'Bureau de douane', value: viewing.customsOffice },
                { label: 'Régime douanier', value: viewing.customsRegime },
                { label: 'Référence douane', value: viewing.customsReference },
                { label: 'Dossier', value: viewing.dossierNumber },
                { label: 'Créée le', value: formatDateTime(viewing.createdAt) },
                { label: 'Modifiée le', value: formatDateTime(viewing.updatedAt) },
                { label: 'Notes', value: viewing.notes, wide: true },
                {
                  label: 'Documents',
                  value: <AttachmentList ownerType="DECLARATION" ownerId={viewing.id} />,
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
        <DialogContent size="lg">
          {editing !== null && (
            <DeclarationForm
              dossierId={dossierId}
              declaration={editing === 'new' ? null : editing}
              onDone={() => setEditing(null)}
            />
          )}
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={`Supprimer la déclaration ${deleting?.declarationNumber ?? ''} ?`}
        description="Seul un brouillon peut être supprimé. Une déclaration déposée se passe au statut « Annulée »."
        confirmLabel="Supprimer"
        destructive
        loading={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting)}
      />
    </>
  );
}
