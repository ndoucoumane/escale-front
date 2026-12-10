import * as React from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react';
import { z } from 'zod';
import { PageHeader } from '@/components/common/page-header';
import { ConfirmDialog } from '@/components/feedback/confirm-dialog';
import { ErrorState } from '@/components/feedback/error-state';
import { InlineAlert } from '@/components/feedback/inline-alert';
import { LoadingState } from '@/components/feedback/loading-state';
import { FormField } from '@/components/forms/form-field';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/features/auth/auth-context';
import { Permissions } from '@/features/auth/permissions';
import type { PermissionInfo, Role } from '@/features/users/types';
import { userKeys } from '@/features/users/api';
import { paths, rolePath } from '@/app/router/paths';
import { ErrorCodes, toApiError, type ApiError } from '@/lib/api';
import { applyFieldErrors } from '@/lib/forms';
import { roleApi, roleKeys } from '../api';
import { PermissionPicker } from '../components/permission-picker';
import { ADMIN_ROLE_CODE, ROLE_CODE_PATTERN, toRoleCode } from '../constants';

const roleSchema = z.object({
  code: z
    .string()
    .trim()
    .transform((value) => value.toUpperCase())
    .pipe(
      z
        .string()
        .min(1, 'Saisissez le code du rôle.')
        .regex(
          ROLE_CODE_PATTERN,
          'Majuscules, chiffres et « _ » uniquement, 2 à 50 caractères, commençant par une lettre.',
        ),
    ),
  name: z.string().trim().min(1, 'Saisissez le libellé du rôle.').max(100, '100 caractères maximum.'),
  description: z.string().trim().max(255, '255 caractères maximum.'),
  permissionCodes: z.array(z.string()),
});

type RoleValues = z.input<typeof roleSchema>;
type RoleOutput = z.output<typeof roleSchema>;

const ROLE_FIELDS = ['code', 'name', 'description', 'permissionCodes'] as const;

const sameSet = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((code) => b.includes(code));

interface RoleFormProps {
  role: Role | null;
  catalog: PermissionInfo[];
}

function RoleForm({ role, catalog }: RoleFormProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { can } = useAuth();
  const canManage = can({ allOf: [Permissions.ROLE_MANAGE] });
  const isAdminRole = role?.code === ADMIN_ROLE_CODE;
  const [formError, setFormError] = React.useState<ApiError | null>(null);
  const [confirmDelete, setConfirmDelete] = React.useState(false);

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: roleKeys.all });
    // Les rôles et permissions affichés sur les fiches utilisateurs en dépendent.
    void queryClient.invalidateQueries({ queryKey: userKeys.all });
  };

  const save = useMutation({
    mutationFn: async (values: RoleOutput) => {
      const description = values.description || null;
      if (!role) {
        return roleApi.create({ ...values, description });
      }
      let saved = role;
      if (values.name !== role.name || description !== role.description) {
        saved = await roleApi.update(role.id, { name: values.name, description });
      }
      const current = role.permissions.map((p) => p.code);
      if (!isAdminRole && !sameSet(current, values.permissionCodes)) {
        saved = await roleApi.replacePermissions(role.id, values.permissionCodes);
      }
      return saved;
    },
    meta: { silentError: true, successMessage: role ? 'Rôle enregistré.' : 'Rôle créé.' },
    onSuccess: invalidate,
  });

  const remove = useMutation({
    mutationFn: () => roleApi.delete(role?.id ?? ''),
    meta: { successMessage: 'Rôle supprimé.' },
    onSuccess: () => {
      invalidate();
      navigate(paths.roles, { replace: true });
    },
    onSettled: () => setConfirmDelete(false),
  });

  const {
    register,
    control,
    handleSubmit,
    setError,
    setValue,
    getFieldState,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<RoleValues, unknown, RoleOutput>({
    resolver: zodResolver(roleSchema),
    defaultValues: {
      code: role?.code ?? '',
      name: role?.name ?? '',
      description: role?.description ?? '',
      permissionCodes: role?.permissions.map((p) => p.code) ?? [],
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const saved = await save.mutateAsync(values);
      if (role) {
        reset({ ...values, description: values.description });
      } else {
        navigate(rolePath(saved.id), { replace: true });
      }
    } catch (error) {
      const apiError = toApiError(error);
      if (apiError.code === ErrorCodes.DUPLICATE_RESOURCE) {
        setError('code', { message: apiError.message }, { shouldFocus: true });
      } else if (!applyFieldErrors(apiError, setError, ROLE_FIELDS)) {
        setFormError(apiError);
      }
    }
  });

  const readOnly = !canManage;

  return (
    <form onSubmit={onSubmit} noValidate className="mx-auto w-full max-w-5xl space-y-6">
      <PageHeader
        title={role ? role.name : 'Nouveau rôle'}
        description={
          role ? (
            <span className="flex flex-wrap items-center gap-2">
              <span className="font-mono">{role.code}</span>
              <Badge tone={role.systemRole ? 'neutral' : 'brand'}>
                {role.systemRole ? 'Système' : 'Personnalisé'}
              </Badge>
            </span>
          ) : (
            'Choisissez un libellé, puis les permissions accordées par ce rôle.'
          )
        }
        actions={
          role &&
          canManage &&
          !role.systemRole && (
            <Button variant="danger-ghost" onClick={() => setConfirmDelete(true)}>
              <Trash2 />
              Supprimer
            </Button>
          )
        }
      />

      {formError && <InlineAlert tone="danger">{formError.message}</InlineAlert>}
      {isAdminRole && (
        <InlineAlert tone="info">
          Le rôle Administrateur détient toutes les permissions : elles ne sont pas modifiables.
        </InlineAlert>
      )}

      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Identification</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <FormField label="Libellé" required error={errors.name?.message}>
              {(field) => (
                <Input
                  {...field}
                  {...register('name', {
                    onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
                      // Code proposé tant que l'utilisateur ne l'a pas saisi lui-même.
                      if (!role && !getFieldState('code').isDirty)
                        setValue('code', toRoleCode(event.target.value));
                    },
                  })}
                  readOnly={readOnly}
                  autoComplete="off"
                />
              )}
            </FormField>
            <FormField
              label="Code"
              required={!role}
              error={errors.code?.message}
              hint={
                role
                  ? 'Le code est immuable.'
                  : 'Majuscules, chiffres et « _ ». Il ne pourra plus être modifié.'
              }
            >
              {(field) => (
                <Input
                  {...field}
                  {...register('code')}
                  readOnly={Boolean(role) || readOnly}
                  autoComplete="off"
                  spellCheck={false}
                  className="font-mono uppercase"
                />
              )}
            </FormField>
            <FormField label="Description" error={errors.description?.message}>
              {(field) => <Textarea {...field} {...register('description')} rows={3} readOnly={readOnly} />}
            </FormField>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Permissions</CardTitle>
              <CardDescription>
                Elles s'appliquent à tous les utilisateurs qui ont ce rôle, dès leur prochaine requête.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            {errors.permissionCodes?.message && (
              <p role="alert" className="mb-3 text-xs font-medium text-danger">
                {errors.permissionCodes.message}
              </p>
            )}
            <Controller
              control={control}
              name="permissionCodes"
              render={({ field }) => (
                <PermissionPicker
                  catalog={catalog}
                  value={field.value}
                  onChange={field.onChange}
                  readOnly={readOnly || isAdminRole}
                />
              )}
            />
          </CardContent>
        </Card>
      </div>

      {canManage && (
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-5">
          <Button asChild variant="ghost">
            <Link to={paths.roles}>{role ? 'Retour' : 'Annuler'}</Link>
          </Button>
          <Button type="submit" loading={isSubmitting} disabled={Boolean(role) && !isDirty}>
            {role ? 'Enregistrer' : 'Créer le rôle'}
          </Button>
        </div>
      )}

      {role && (
        <ConfirmDialog
          open={confirmDelete}
          onOpenChange={setConfirmDelete}
          title={`Supprimer le rôle « ${role.name} » ?`}
          description="Cette action est définitive. Un rôle encore attribué à des utilisateurs ne peut pas être supprimé."
          confirmLabel="Supprimer"
          destructive
          loading={remove.isPending}
          onConfirm={() => remove.mutate()}
        />
      )}
    </form>
  );
}

/** Création (`/roles/nouveau`) ou consultation et modification (`/roles/:roleId`) d'un rôle. */
export default function RoleFormPage() {
  const { roleId } = useParams();
  const role = useQuery({
    queryKey: roleKeys.detail(roleId ?? ''),
    queryFn: () => roleApi.get(roleId ?? ''),
    enabled: Boolean(roleId),
  });
  const catalog = useQuery({ queryKey: roleKeys.permissions(), queryFn: roleApi.permissions });

  const error = role.error ?? catalog.error;
  if (error) {
    return (
      <ErrorState
        error={error}
        onRetry={() => {
          void role.refetch();
          void catalog.refetch();
        }}
      />
    );
  }
  if (!catalog.data || (roleId && !role.data)) return <LoadingState />;
  // La clé remonte le formulaire si l'on passe d'un rôle à l'autre.
  return <RoleForm key={roleId ?? 'new'} role={role.data ?? null} catalog={catalog.data} />;
}
