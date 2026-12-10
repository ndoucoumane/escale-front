import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { UserMinus, UserPlus, Users } from 'lucide-react';
import { ConfirmDialog } from '@/components/feedback/confirm-dialog';
import { EmptyState } from '@/components/feedback/empty-state';
import { ErrorState } from '@/components/feedback/error-state';
import { InlineAlert } from '@/components/feedback/inline-alert';
import { TableSkeleton } from '@/components/feedback/loading-state';
import { FormField } from '@/components/forms/form-field';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tooltip } from '@/components/ui/tooltip';
import { useAuth } from '@/features/auth/auth-context';
import { Permissions } from '@/features/auth/permissions';
import { userApi, userKeys } from '@/features/users/api';
import { toApiError, type ApiError } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';
import { dossierKeys } from '../../api';
import { documentApi, documentKeys } from '../../documents-api';
import type { AssignmentRole, DossierAssignment } from '../../types';

const ROLE_LABELS: Record<AssignmentRole, string> = { LEAD: 'Responsable principal', SUPPORT: 'En appui' };

function AssignForm({ dossierId, onDone }: { dossierId: string; onDone: () => void }) {
  const queryClient = useQueryClient();
  const [userId, setUserId] = React.useState('');
  const [role, setRole] = React.useState<AssignmentRole>('SUPPORT');
  const [error, setError] = React.useState<ApiError | null>(null);
  const params = { enabled: true };
  const page = { size: 100, sort: { field: 'lastName', direction: 'asc' } } as const;
  const users = useQuery({
    queryKey: userKeys.list(params, page),
    queryFn: () => userApi.search(params, page),
  });

  const mutation = useMutation({
    mutationFn: () => documentApi.assign(dossierId, userId, role),
    meta: { silentError: true, successMessage: 'Agent affecté.' },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['dossiers', 'assignments', dossierId] });
      void queryClient.invalidateQueries({ queryKey: documentKeys.summary(dossierId) });
      // Un nouveau responsable principal modifie la fiche du dossier.
      void queryClient.invalidateQueries({ queryKey: dossierKeys.detail(dossierId) });
    },
  });

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    try {
      await mutation.mutateAsync();
      onDone();
    } catch (caught) {
      setError(toApiError(caught));
    }
  };

  return (
    <form onSubmit={(event) => void submit(event)} noValidate className="flex min-h-0 flex-col">
      <DialogHeader>
        <DialogTitle>Affecter un agent</DialogTitle>
        <DialogDescription>
          L'agent doit être actif et habilité à traiter des dossiers. Un nouveau responsable principal
          remplace l'actuel.
        </DialogDescription>
      </DialogHeader>
      <DialogBody className="space-y-5">
        {error && <InlineAlert tone="danger">{error.message}</InlineAlert>}
        <FormField label="Agent" required>
          {(field) => (
            <Select value={userId} onValueChange={setUserId} disabled={!users.data}>
              <SelectTrigger {...field}>
                <SelectValue placeholder={users.data ? 'Choisir un agent…' : 'Chargement…'} />
              </SelectTrigger>
              <SelectContent className="max-h-72">
                {users.data?.content.map((user) => (
                  <SelectItem key={user.id} value={user.id}>
                    {user.firstName} {user.lastName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </FormField>
        <FormField label="Rôle dans le dossier" required>
          {(field) => (
            <Select value={role} onValueChange={(value) => setRole(value as AssignmentRole)}>
              <SelectTrigger {...field}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="SUPPORT">{ROLE_LABELS.SUPPORT}</SelectItem>
                <SelectItem value="LEAD">{ROLE_LABELS.LEAD}</SelectItem>
              </SelectContent>
            </Select>
          )}
        </FormField>
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={onDone} disabled={mutation.isPending}>
          Annuler
        </Button>
        <Button type="submit" loading={mutation.isPending} disabled={!userId}>
          Affecter
        </Button>
      </DialogFooter>
    </form>
  );
}

/** Agents affectés au dossier : responsable principal et agents en appui, avec l'historique. */
export function TeamTab({ dossierId, editable }: { dossierId: string; editable: boolean }) {
  const { can } = useAuth();
  const queryClient = useQueryClient();
  const [includeHistory, setIncludeHistory] = React.useState(false);
  const [assigning, setAssigning] = React.useState(false);
  const [removing, setRemoving] = React.useState<DossierAssignment | null>(null);
  const assignments = useQuery({
    queryKey: documentKeys.assignments(dossierId, includeHistory),
    queryFn: () => documentApi.assignments(dossierId, includeHistory),
  });
  // Lister les agents exige USER_READ en plus de la permission d'affectation.
  const canAssign = editable && can({ allOf: [Permissions.TRANSIT_DOSSIER_ASSIGN] });
  const canPick = canAssign && can({ allOf: [Permissions.USER_READ] });

  const remove = useMutation({
    mutationFn: (assignment: DossierAssignment) => documentApi.unassign(dossierId, assignment.id),
    meta: { successMessage: 'Affectation retirée.' },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['dossiers', 'assignments', dossierId] });
      void queryClient.invalidateQueries({ queryKey: documentKeys.summary(dossierId) });
      void queryClient.invalidateQueries({ queryKey: dossierKeys.detail(dossierId) });
    },
    onSettled: () => setRemoving(null),
  });

  const sorted = [...(assignments.data ?? [])].sort(
    (a, b) => Number(b.active) - Number(a.active) || (a.roleInDossier === 'LEAD' ? -1 : 1),
  );

  return (
    <>
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Équipe du dossier</CardTitle>
            <CardDescription>Une affectation retirée reste visible dans l'historique.</CardDescription>
          </div>
          <div className="flex items-center gap-4">
            <label className="flex cursor-pointer items-center gap-2 text-[13px]">
              <Checkbox
                checked={includeHistory}
                onCheckedChange={(checked) => setIncludeHistory(checked === true)}
              />
              Historique
            </label>
            {canPick && (
              <Button variant="outline" size="sm" onClick={() => setAssigning(true)}>
                <UserPlus />
                Affecter
              </Button>
            )}
          </div>
        </CardHeader>
        {assignments.error ? (
          <ErrorState error={assignments.error} onRetry={() => void assignments.refetch()} />
        ) : !assignments.data ? (
          <TableSkeleton rows={2} columns={3} />
        ) : sorted.length === 0 ? (
          <EmptyState
            className="py-10"
            icon={<Users />}
            title="Aucun agent affecté"
            description="Désignez un responsable principal et, si besoin, des agents en appui."
          />
        ) : (
          <ul className="divide-y divide-border border-t border-border">
            {sorted.map((assignment) => (
              <li
                key={assignment.id}
                className={cn(
                  'flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center',
                  !assignment.active && 'opacity-70',
                )}
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <Avatar name={assignment.user.fullName} />
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 font-medium">
                      {assignment.user.fullName}
                      <Badge tone={assignment.roleInDossier === 'LEAD' ? 'brand' : 'neutral'}>
                        {ROLE_LABELS[assignment.roleInDossier]}
                      </Badge>
                      {!assignment.active && <Badge tone="muted">Retirée</Badge>}
                    </p>
                    <p className="truncate text-[13px] text-muted-foreground">{assignment.user.email}</p>
                  </div>
                </div>
                <div className="text-[13px] text-muted-foreground sm:w-80">
                  <p>
                    Depuis le {formatDateTime(assignment.assignedAt)}
                    {assignment.assignedBy && <> · par {assignment.assignedBy.fullName}</>}
                  </p>
                  {assignment.unassignedAt && (
                    <p>
                      Retirée le {formatDateTime(assignment.unassignedAt)}
                      {assignment.unassignedBy && <> · par {assignment.unassignedBy.fullName}</>}
                    </p>
                  )}
                </div>
                {canAssign && assignment.active && (
                  <Tooltip content="Retirer l'affectation">
                    <Button
                      variant="danger-ghost"
                      size="icon-sm"
                      aria-label={`Retirer ${assignment.user.fullName}`}
                      onClick={() => setRemoving(assignment)}
                    >
                      <UserMinus />
                    </Button>
                  </Tooltip>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Dialog open={assigning} onOpenChange={setAssigning}>
        <DialogContent>
          {assigning && <AssignForm dossierId={dossierId} onDone={() => setAssigning(false)} />}
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(open) => !open && setRemoving(null)}
        title={`Retirer ${removing?.user.fullName ?? ''} du dossier ?`}
        description="L'affectation est clôturée et reste dans l'historique du dossier."
        confirmLabel="Retirer"
        destructive
        loading={remove.isPending}
        onConfirm={() => removing && remove.mutate(removing)}
      />
    </>
  );
}
