import * as React from 'react';
import { Link, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, KeyRound, MoreHorizontal, Pencil, Power, PowerOff, ShieldCheck } from 'lucide-react';
import { PageHeader } from '@/components/common/page-header';
import { StatusBadge } from '@/components/common/status-badge';
import { ConfirmDialog } from '@/components/feedback/confirm-dialog';
import { ErrorState } from '@/components/feedback/error-state';
import { InlineAlert } from '@/components/feedback/inline-alert';
import { LoadingState } from '@/components/feedback/loading-state';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useAuth, useCurrentUser } from '@/features/auth/auth-context';
import { Permissions } from '@/features/auth/permissions';
import { roleApi, roleKeys } from '@/features/roles/api';
import { canGrantAll } from '@/features/roles/constants';
import { paths } from '@/app/router/paths';
import { formatDateTime } from '@/lib/format';
import { userApi, userKeys } from '../api';
import { AssignRolesDialog } from '../components/assign-roles-dialog';
import { EditUserDialog } from '../components/edit-user-dialog';
import { ResetPasswordDialog } from '../components/reset-password-dialog';
import { accountState, USER_ACCOUNT_STATE } from '../constants';
import type { User } from '../types';

type OpenDialog = 'edit' | 'roles' | 'password' | 'activation' | null;

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-sm font-medium break-words">{children}</dd>
    </div>
  );
}

function ActivationDialog({
  user,
  open,
  onOpenChange,
}: {
  user: User;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const disabling = user.enabled;
  const mutation = useMutation({
    mutationFn: () => (disabling ? userApi.disable(user.id) : userApi.enable(user.id)),
    meta: { successMessage: disabling ? 'Utilisateur désactivé.' : 'Utilisateur activé.' },
    onSuccess: (updated) => {
      queryClient.setQueryData(userKeys.detail(user.id), updated);
      void queryClient.invalidateQueries({ queryKey: userKeys.all });
      onOpenChange(false);
    },
  });
  const name = `${user.firstName} ${user.lastName}`;

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={disabling ? `Désactiver ${name} ?` : `Activer ${name} ?`}
      description={
        disabling
          ? "L'utilisateur ne pourra plus se connecter et ses sessions ouvertes sont fermées immédiatement. Vous pourrez le réactiver."
          : "L'utilisateur pourra de nouveau se connecter. Un éventuel verrouillage dû aux échecs de connexion est levé."
      }
      confirmLabel={disabling ? 'Désactiver' : 'Activer'}
      destructive={disabling}
      loading={mutation.isPending}
      onConfirm={() => mutation.mutate()}
    />
  );
}

export default function UserDetailPage() {
  const { userId = '' } = useParams();
  const { can, permissions } = useAuth();
  const currentUser = useCurrentUser();
  const [dialog, setDialog] = React.useState<OpenDialog>(null);

  const userQuery = useQuery({ queryKey: userKeys.detail(userId), queryFn: () => userApi.get(userId) });
  const canReadRoles = can({ allOf: [Permissions.ROLE_READ] });
  const roles = useQuery({ queryKey: roleKeys.list(), queryFn: roleApi.list, enabled: canReadRoles });

  if (userQuery.error) return <ErrorState error={userQuery.error} onRetry={() => void userQuery.refetch()} />;
  if (!userQuery.data) return <LoadingState />;

  const user = userQuery.data;
  const fullName = `${user.firstName} ${user.lastName}`;
  const isSelf = user.id === currentUser.id;
  // Anti-élévation : on n'administre que les comptes dont on détient toutes les permissions.
  const targetPermissions = roles.data
    ?.filter((role) => user.roles.some((r) => r.code === role.code))
    .flatMap((role) => role.permissions.map((p) => p.code));
  const canAdminister = isSelf || !targetPermissions || canGrantAll(permissions, targetPermissions);

  const canEdit = can({ allOf: [Permissions.USER_UPDATE] }) && canAdminister;
  const canAssign =
    !isSelf && canAdminister && can({ allOf: [Permissions.USER_ASSIGN_ROLES] }) && Boolean(roles.data);
  const canReset = !isSelf && canAdminister && can({ allOf: [Permissions.USER_RESET_PASSWORD] });
  const canToggle = !isSelf && canAdminister && can({ allOf: [Permissions.USER_ACTIVATION] });
  const close = (open: boolean) => !open && setDialog(null);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={
          <Link
            to={paths.users}
            className="inline-flex items-center gap-1.5 text-[13px] text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" />
            Utilisateurs
          </Link>
        }
        title={fullName}
        description={
          <span className="flex flex-wrap items-center gap-2">
            {user.email}
            <StatusBadge status={accountState(user)} presentation={USER_ACCOUNT_STATE} />
          </span>
        }
        actions={
          <>
            {canEdit && (
              <Button variant="outline" onClick={() => setDialog('edit')}>
                <Pencil />
                Modifier
              </Button>
            )}
            {(canReset || canToggle) && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="icon" aria-label="Autres actions">
                    <MoreHorizontal />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent>
                  {canReset && (
                    <DropdownMenuItem onSelect={() => setDialog('password')}>
                      <KeyRound />
                      Réinitialiser le mot de passe
                    </DropdownMenuItem>
                  )}
                  {canToggle && (
                    <DropdownMenuItem destructive={user.enabled} onSelect={() => setDialog('activation')}>
                      {user.enabled ? <PowerOff /> : <Power />}
                      {user.enabled ? 'Désactiver le compte' : 'Activer le compte'}
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </>
        }
      />

      {isSelf && (
        <InlineAlert tone="info">
          C'est votre compte. Vos rôles, votre statut et votre mot de passe se gèrent depuis votre profil ou
          par un autre administrateur.
        </InlineAlert>
      )}
      {!canAdminister && (
        <InlineAlert tone="info">
          Cet utilisateur détient des permissions que vous n'avez pas : vous pouvez consulter son compte, pas
          l'administrer.
        </InlineAlert>
      )}
      {user.enabled && user.locked && (
        <InlineAlert tone="warning" title="Compte temporairement verrouillé">
          Trop d'échecs de connexion
          {user.lockedUntil && <> — jusqu'au {formatDateTime(user.lockedUntil)}</>}. Réinitialiser le mot de
          passe lève le verrouillage.
        </InlineAlert>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Card>
          <CardHeader>
            <CardTitle>Informations</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
              <Detail label="Prénom">{user.firstName}</Detail>
              <Detail label="Nom">{user.lastName}</Detail>
              <Detail label="Adresse e-mail">{user.email}</Detail>
              <Detail label="Téléphone">{user.phone ?? '—'}</Detail>
              <Detail label="Dernière connexion">
                {user.lastLoginAt ? formatDateTime(user.lastLoginAt) : 'Jamais'}
              </Detail>
              <Detail label="Mot de passe modifié le">
                {user.passwordChangedAt ? formatDateTime(user.passwordChangedAt) : '—'}
              </Detail>
              <Detail label="Compte créé le">{formatDateTime(user.createdAt)}</Detail>
              <Detail label="Dernière modification">{formatDateTime(user.updatedAt)}</Detail>
            </dl>
          </CardContent>
        </Card>

        <Card className="self-start">
          <CardHeader>
            <div>
              <CardTitle>Rôles</CardTitle>
              <CardDescription>Ils déterminent les permissions de l'utilisateur.</CardDescription>
            </div>
            {canAssign && (
              <Button variant="outline" size="sm" onClick={() => setDialog('roles')}>
                <ShieldCheck />
                Modifier
              </Button>
            )}
          </CardHeader>
          <CardContent>
            {user.roles.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Aucun rôle : l'utilisateur n'a accès à aucun module.
              </p>
            ) : (
              <ul className="flex flex-wrap gap-2">
                {user.roles.map((role) => (
                  <li key={role.code}>
                    <Badge tone="brand">{role.name}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <EditUserDialog user={user} open={dialog === 'edit'} onOpenChange={close} />
      {roles.data && (
        <AssignRolesDialog user={user} roles={roles.data} open={dialog === 'roles'} onOpenChange={close} />
      )}
      <ResetPasswordDialog user={user} open={dialog === 'password'} onOpenChange={close} />
      <ActivationDialog user={user} open={dialog === 'activation'} onOpenChange={close} />
    </div>
  );
}
