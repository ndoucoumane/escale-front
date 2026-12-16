import * as React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Check, Lock } from 'lucide-react';
import { InlineAlert } from '@/components/feedback/inline-alert';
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
import { ErrorCodes, toApiError, type ApiError } from '@/lib/api';
import { cn } from '@/lib/utils';
import { dossierApi, dossierKeys } from '../api';
import { DOSSIER_STATUS, DOSSIER_STATUSES, statusChangeRequiresClose } from '../constants';
import type { DossierStatus, TransitDossier } from '../types';

/** Ce que signifie chaque statut, en une ligne sous son libellé. */
const HINTS: Record<DossierStatus, string> = {
  OPEN: 'Dossier créé, traitement pas encore démarré',
  IN_PROGRESS: 'Le dossier est en cours de traitement',
  BLOCKED: 'En attente d’un document, d’un paiement ou d’un tiers',
  COMPLETED: 'Marchandise livrée, dossier prêt à être clôturé',
  CLOSED: 'Dossier terminé et figé, archivable ensuite',
  CANCELLED: 'Dossier abandonné et figé, archivable ensuite',
};

interface StatusChangeDialogProps {
  dossier: TransitDossier;
  open: boolean;
  /** Statut présélectionné à l'ouverture (l'étape suivante du cycle de vie). */
  initialTarget: DossierStatus | null;
  /** Clôture, annulation et réouverture : réservées aux responsables, affichées verrouillées sinon. */
  canClose: boolean;
  onOpenChange: (open: boolean) => void;
}

function StatusOption({
  status,
  hint,
  selected,
  current,
  locked,
  onSelect,
}: {
  status: DossierStatus;
  hint: string;
  selected: boolean;
  current?: boolean;
  locked?: boolean;
  onSelect?: () => void;
}) {
  const { label } = DOSSIER_STATUS[status];
  const disabled = current || locked;
  return (
    <label
      className={cn(
        'flex items-center gap-3.5 rounded-xl border px-4 py-3 transition-colors',
        'has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-offset-1',
        selected
          ? 'border-brand-600 bg-brand-50 ring-1 ring-brand-600'
          : 'border-border bg-surface hover:border-border-strong hover:bg-surface-sunken/60',
        disabled && 'cursor-default hover:border-border hover:bg-surface',
        locked && 'opacity-60',
        !disabled && 'cursor-pointer',
      )}
    >
      <input
        type="radio"
        name="dossier-status"
        value={status}
        checked={selected}
        disabled={disabled}
        onChange={onSelect}
        className="sr-only"
      />
      <span className="min-w-0 flex-1">
        <span className={cn('block text-[15px] leading-5', selected ? 'font-semibold' : 'font-medium')}>
          {label}
        </span>
        <span className="block text-xs text-muted-foreground">{hint}</span>
      </span>
      {current ? (
        <span className="flex items-center gap-1 text-xs font-medium text-brand-700">
          <Check className="size-4" aria-hidden="true" />
          Actuel
        </span>
      ) : locked ? (
        <span className="flex items-center gap-1 text-xs text-muted-foreground">
          <Lock className="size-3.5" aria-hidden="true" />
          Responsable
        </span>
      ) : (
        <span
          aria-hidden="true"
          className={cn(
            'flex size-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors',
            selected ? 'border-brand-700' : 'border-border-strong',
          )}
        >
          {selected && <span className="size-2.5 rounded-full bg-brand-700" />}
        </span>
      )}
    </label>
  );
}

function StatusChangeForm({
  dossier,
  initialTarget,
  canClose,
  onDone,
}: Omit<StatusChangeDialogProps, 'open' | 'onOpenChange'> & { onDone: () => void }) {
  const queryClient = useQueryClient();
  const from = dossier.status;
  // Transitions fournies par le serveur, dans l'ordre du cycle de vie ; jamais recalculées ici.
  const options = DOSSIER_STATUSES.filter((status) => dossier.allowedTransitions.includes(status)).map(
    (status) => ({ status, locked: !canClose && statusChangeRequiresClose(from, status) }),
  );
  const selectable = options.filter((option) => !option.locked).map((option) => option.status);
  const [target, setTarget] = React.useState<DossierStatus | null>(
    initialTarget && selectable.includes(initialTarget) ? initialTarget : (selectable[0] ?? null),
  );
  const [error, setError] = React.useState<ApiError | null>(null);

  const mutation = useMutation({
    mutationFn: (status: DossierStatus) =>
      dossierApi.changeStatus(dossier.id, { status, reason: null, version: dossier.version }),
    meta: { silentError: true },
    onSuccess: (updated) => {
      queryClient.setQueryData(dossierKeys.detail(dossier.id), updated);
      void queryClient.invalidateQueries({ queryKey: dossierKeys.all });
    },
  });

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!target) return;
    setError(null);
    try {
      await mutation.mutateAsync(target);
      onDone();
    } catch (caught) {
      const apiError = toApiError(caught);
      setError(apiError);
      // Dossier modifié entre-temps : on recharge pour proposer les transitions à jour.
      if (
        apiError.code === ErrorCodes.CONCURRENT_MODIFICATION ||
        apiError.code === ErrorCodes.INVALID_STATUS_TRANSITION
      ) {
        void queryClient.invalidateQueries({ queryKey: dossierKeys.detail(dossier.id) });
      }
    }
  };

  const final = target === 'CLOSED' || target === 'CANCELLED';
  const reopening = (status: DossierStatus) => from === 'COMPLETED' && status === 'IN_PROGRESS';

  return (
    <form onSubmit={(event) => void submit(event)} noValidate className="flex min-h-0 flex-col">
      <DialogHeader>
        <DialogTitle>Changer le statut</DialogTitle>
        <DialogDescription>
          <span className="tabular font-medium text-foreground">{dossier.dossierNumber}</span> · seuls les
          statuts possibles depuis « {DOSSIER_STATUS[from].label} » sont proposés.
        </DialogDescription>
      </DialogHeader>
      <DialogBody className="space-y-3">
        {error && (
          <InlineAlert tone="danger">
            {error.message}
            {error.code === ErrorCodes.CONCURRENT_MODIFICATION &&
              ' Le dossier a été rechargé : vérifiez son statut.'}
          </InlineAlert>
        )}
        <div role="radiogroup" aria-label="Nouveau statut" className="space-y-2">
          <StatusOption status={from} hint="Statut actuel du dossier" selected={false} current />
          {options.map(({ status, locked }) => (
            <StatusOption
              key={status}
              status={status}
              hint={
                locked
                  ? 'Réservé aux responsables'
                  : reopening(status)
                    ? 'Rouvrir le dossier pour reprendre le traitement'
                    : HINTS[status]
              }
              selected={target === status}
              locked={locked}
              onSelect={() => setTarget(status)}
            />
          ))}
        </div>
        {final && (
          <InlineAlert tone="warning">
            Action définitive : le dossier ne pourra plus être modifié ni changer de statut.
          </InlineAlert>
        )}
      </DialogBody>
      <DialogFooter>
        <Button
          type="submit"
          size="lg"
          className="w-full"
          variant={target === 'CANCELLED' ? 'danger' : 'primary'}
          disabled={!target}
          loading={mutation.isPending}
        >
          {target ? `Valider : ${DOSSIER_STATUS[target].label}` : 'Aucun statut disponible'}
        </Button>
      </DialogFooter>
    </form>
  );
}

/** Changement de statut : le prochain statut se choisit parmi les transitions autorisées par le serveur. */
export function StatusChangeDialog({ open, onOpenChange, ...props }: StatusChangeDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm">
        {open && <StatusChangeForm {...props} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}
