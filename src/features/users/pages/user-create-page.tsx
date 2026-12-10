import * as React from 'react';
import { Link, useNavigate } from 'react-router';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { PageHeader } from '@/components/common/page-header';
import { InlineAlert } from '@/components/feedback/inline-alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/features/auth/auth-context';
import { Permissions } from '@/features/auth/permissions';
import { generatePassword, passwordPolicyError } from '@/features/auth/password-policy';
import { roleApi, roleKeys } from '@/features/roles/api';
import { paths, userPath } from '@/app/router/paths';
import { ErrorCodes, toApiError, type ApiError } from '@/lib/api';
import { applyFieldErrors } from '@/lib/forms';
import { userApi, userKeys } from '../api';
import { InitialPasswordField } from '../components/initial-password-field';
import { RoleChecklist } from '../components/role-checklist';
import { UserProfileFields } from '../components/user-profile-fields';
import { emptyToNull, USER_PROFILE_FIELDS, userProfileSchema } from '../user-schema';

const createUserSchema = userProfileSchema
  .extend({ password: z.string(), roleCodes: z.array(z.string()) })
  .superRefine((values, ctx) => {
    const error = passwordPolicyError(values.password, values.email);
    if (error) ctx.addIssue({ code: 'custom', path: ['password'], message: error });
  });

type CreateUserValues = z.infer<typeof createUserSchema>;

export default function UserCreatePage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { can } = useAuth();
  // Attribuer des rôles à la création exige en plus USER_ASSIGN_ROLES (et ROLE_READ pour les lister).
  const canAssignRoles = can({ allOf: [Permissions.USER_ASSIGN_ROLES, Permissions.ROLE_READ] });
  const roles = useQuery({ queryKey: roleKeys.list(), queryFn: roleApi.list, enabled: canAssignRoles });
  const [formError, setFormError] = React.useState<ApiError | null>(null);

  const mutation = useMutation({
    mutationFn: (values: CreateUserValues) =>
      userApi.create({
        ...values,
        phone: emptyToNull(values.phone),
        roleCodes: canAssignRoles ? values.roleCodes : [],
      }),
    meta: { silentError: true, successMessage: 'Utilisateur créé.' },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: userKeys.all }),
  });

  const {
    register,
    control,
    handleSubmit,
    setError,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<CreateUserValues>({
    resolver: zodResolver(createUserSchema),
    defaultValues: {
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
      password: generatePassword(),
      roleCodes: [],
    },
  });

  const password = useWatch({ control, name: 'password' });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const user = await mutation.mutateAsync(values);
      navigate(userPath(user.id), { replace: true });
    } catch (error) {
      const apiError = toApiError(error);
      if (apiError.code === ErrorCodes.DUPLICATE_RESOURCE) {
        setError('email', { message: apiError.message }, { shouldFocus: true });
      } else if (!applyFieldErrors(apiError, setError, [...USER_PROFILE_FIELDS, 'password', 'roleCodes'])) {
        setFormError(apiError);
      }
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-6">
      <PageHeader title="Nouvel utilisateur" description="Le compte est actif dès sa création." />

      {formError && <InlineAlert tone="danger">{formError.message}</InlineAlert>}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Identité</CardTitle>
                <CardDescription>L'adresse e-mail sert d'identifiant de connexion.</CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              <UserProfileFields register={(name) => register(name)} errors={errors} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div>
                <CardTitle>Mot de passe initial</CardTitle>
                <CardDescription>
                  Un mot de passe conforme est proposé ; vous pouvez le remplacer.
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              <InitialPasswordField
                label="Mot de passe"
                registration={register('password')}
                value={password}
                onGenerate={(password) => setValue('password', password, { shouldValidate: true })}
                error={errors.password?.message}
              />
            </CardContent>
          </Card>
        </div>

        <Card className="self-start">
          <CardHeader>
            <div>
              <CardTitle>Rôles</CardTitle>
              <CardDescription>Les rôles déterminent les permissions de l'utilisateur.</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            {!canAssignRoles ? (
              <InlineAlert tone="info">
                Vous n'avez pas le droit d'attribuer des rôles : l'utilisateur sera créé sans rôle.
              </InlineAlert>
            ) : roles.data ? (
              <Controller
                control={control}
                name="roleCodes"
                render={({ field }) => (
                  <RoleChecklist roles={roles.data} value={field.value} onChange={field.onChange} />
                )}
              />
            ) : (
              <div className="space-y-2">
                {Array.from({ length: 4 }, (_, i) => (
                  <Skeleton key={i} className="h-14 w-full" />
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-border pt-5">
        <Button type="submit" loading={isSubmitting}>
          Créer l'utilisateur
        </Button>
        <Button asChild variant="ghost">
          <Link to={paths.users}>Annuler</Link>
        </Button>
      </div>
    </form>
  );
}
