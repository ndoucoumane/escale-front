import * as React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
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
import { Textarea } from '@/components/ui/textarea';
import { ErrorCodes, toApiError, type ApiError } from '@/lib/api';
import { dossierApi, dossierKeys } from '../api';
import { DOSSIER_STATUS, statusActionLabel, statusChangeRequiresReason } from '../constants';
import type { DossierStatus, TransitDossier } from '../types';

const REASON_MAX = 500;

const DESCRIPTIONS: Partial<Record<DossierStatus, string>> = {
  CLOSED:
    'Un dossier clôturé ne peut plus être modifié ni changer de statut. Il pourra ensuite être archivé.',
  CANCELLED:
    'Un dossier annulé ne peut plus être modifié ni changer de statut. Il pourra ensuite être archivé.',
  BLOCKED: 'Indiquez ce qui bloque le dossier : le motif est conservé dans son historique.',
};

interface StatusChangeDialogProps {
  dossier: TransitDossier;
  target: DossierStatus | null;
  onOpenChange: (open: boolean) => void;
}

function StatusChangeForm({
  dossier,
  target,
  onDone,
}: {
  dossier: TransitDossier;
  target: DossierStatus;
  onDone: () => void;
}) {
  const queryClient = useQueryClient();
  const [reason, setReason] = React.useState('');
  const [error, setError] = React.useState<ApiError | null>(null);
  const [reasonError, setReasonError] = React.useState<string | null>(null);
  const reasonRequired = statusChangeRequiresReason(dossier.status, target);
  const destructive = target === 'CANCELLED' || target === 'BLOCKED';

  const mutation = useMutation({
    mutationFn: () =>
      dossierApi.changeStatus(dossier.id, {
        status: target,
        reason: reason.trim() || null,
        version: dossier.version,
      }),
    meta: { silentError: true, successMessage: `Dossier ${DOSSIER_STATUS[target].label.toLowerCase()}.` },
    onSuccess: (updated) => {
      queryClient.setQueryData(dossierKeys.detail(dossier.id), updated);
      void queryClient.invalidateQueries({ queryKey: dossierKeys.all });
    },
  });

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    if (reasonRequired && !reason.trim()) {
      setReasonError('Le motif est obligatoire pour cette action.');
      return;
    }
    try {
      await mutation.mutateAsync();
      onDone();
    } catch (caught) {
      const apiError = toApiError(caught);
      const fieldMessage = apiError.fieldErrorMap.reason;
      if (fieldMessage) setReasonError(fieldMessage);
      else setError(apiError);
      // Dossier modifié entre-temps : on recharge pour proposer les transitions à jour.
      if (
        apiError.code === ErrorCodes.CONCURRENT_MODIFICATION ||
        apiError.code === ErrorCodes.INVALID_STATUS_TRANSITION
      ) {
        void queryClient.invalidateQueries({ queryKey: dossierKeys.detail(dossier.id) });
      }
    }
  };

  return (
    <form onSubmit={(event) => void submit(event)} noValidate className="flex min-h-0 flex-col">
      <DialogHeader>
        <DialogTitle>{statusActionLabel(dossier.status, target)}</DialogTitle>
        <DialogDescription>
          {dossier.dossierNumber} : {DOSSIER_STATUS[dossier.status].label} → {DOSSIER_STATUS[target].label}.{' '}
          {DESCRIPTIONS[target]}
        </DialogDescription>
      </DialogHeader>
      <DialogBody className="space-y-4">
        {error && (
          <InlineAlert tone="danger">
            {error.message}
            {error.code === ErrorCodes.CONCURRENT_MODIFICATION &&
              ' Le dossier a été rechargé : vérifiez son statut.'}
          </InlineAlert>
        )}
        <FormField
          label="Motif"
          required={reasonRequired}
          error={reasonError ?? undefined}
          hint={`${reasonRequired ? 'Obligatoire' : 'Facultatif'} · ${REASON_MAX} caractères maximum. Visible dans l'historique.`}
        >
          {(field) => (
            <Textarea
              {...field}
              rows={3}
              maxLength={REASON_MAX}
              value={reason}
              onChange={(event) => {
                setReason(event.target.value);
                setReasonError(null);
              }}
              autoFocus
            />
          )}
        </FormField>
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={onDone} disabled={mutation.isPending}>
          Annuler
        </Button>
        <Button type="submit" variant={destructive ? 'danger' : 'primary'} loading={mutation.isPending}>
          Confirmer
        </Button>
      </DialogFooter>
    </form>
  );
}

/** Changement de statut avec motif (obligatoire pour bloquer, annuler ou rouvrir). */
export function StatusChangeDialog({ dossier, target, onOpenChange }: StatusChangeDialogProps) {
  return (
    <Dialog open={target !== null} onOpenChange={onOpenChange}>
      <DialogContent>
        {target && <StatusChangeForm dossier={dossier} target={target} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}
