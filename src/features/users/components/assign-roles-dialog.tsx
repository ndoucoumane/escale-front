import * as React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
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
import { toApiError, type ApiError } from '@/lib/api';
import { userApi, userKeys } from '../api';
import type { Role, User } from '../types';
import { RoleChecklist } from './role-checklist';

interface AssignRolesDialogProps {
  user: User;
  roles: Role[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function AssignRolesForm({ user, roles, onDone }: { user: User; roles: Role[]; onDone: () => void }) {
  const queryClient = useQueryClient();
  const [roleCodes, setRoleCodes] = React.useState(() => user.roles.map((r) => r.code));
  const [formError, setFormError] = React.useState<ApiError | null>(null);
  const mutation = useMutation({
    mutationFn: () => userApi.assignRoles(user.id, roleCodes),
    meta: { silentError: true, successMessage: 'Rôles mis à jour.' },
    onSuccess: (updated) => {
      queryClient.setQueryData(userKeys.detail(user.id), updated);
      void queryClient.invalidateQueries({ queryKey: userKeys.all });
    },
  });

  const submit = async () => {
    setFormError(null);
    try {
      await mutation.mutateAsync();
      onDone();
    } catch (error) {
      setFormError(toApiError(error));
    }
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>
          Rôles de {user.firstName} {user.lastName}
        </DialogTitle>
        <DialogDescription>
          Les permissions de l'utilisateur sont celles de l'ensemble de ses rôles. Elles s'appliquent à sa
          prochaine requête.
        </DialogDescription>
      </DialogHeader>
      <DialogBody className="space-y-4">
        {formError && <InlineAlert tone="danger">{formError.message}</InlineAlert>}
        <RoleChecklist
          roles={roles}
          value={roleCodes}
          onChange={setRoleCodes}
          disabled={mutation.isPending}
        />
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={onDone} disabled={mutation.isPending}>
          Annuler
        </Button>
        <Button onClick={() => void submit()} loading={mutation.isPending}>
          Enregistrer
        </Button>
      </DialogFooter>
    </>
  );
}

export function AssignRolesDialog({ user, roles, open, onOpenChange }: AssignRolesDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="lg">
        <AssignRolesForm user={user} roles={roles} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}
