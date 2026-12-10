import * as React from 'react';
import { Link } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { z } from 'zod';
import { PageHeader } from '@/components/common/page-header';
import { InlineAlert } from '@/components/feedback/inline-alert';
import { FormField } from '@/components/forms/form-field';
import { PasswordInput } from '@/components/forms/password-input';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ErrorCodes, toApiError, type ApiError } from '@/lib/api';
import { paths } from '@/app/router/paths';
import { authApi } from '../api';
import { useCurrentUser } from '../auth-context';
import { PASSWORD_MIN_LENGTH, passwordPolicyError } from '../password-policy';

function changePasswordSchema(email: string) {
  return z
    .object({
      currentPassword: z.string().min(1, 'Saisissez votre mot de passe actuel.').max(128),
      newPassword: z.string().superRefine((value, ctx) => {
        const error = passwordPolicyError(value, email);
        if (error) ctx.addIssue({ code: 'custom', message: error });
      }),
      confirmPassword: z.string().min(1, 'Confirmez le nouveau mot de passe.'),
    })
    .superRefine((values, ctx) => {
      if (values.newPassword === values.currentPassword) {
        ctx.addIssue({
          code: 'custom',
          path: ['newPassword'],
          message: "Le nouveau mot de passe doit être différent de l'actuel.",
        });
      }
      if (values.confirmPassword !== values.newPassword) {
        ctx.addIssue({
          code: 'custom',
          path: ['confirmPassword'],
          message: 'Les deux mots de passe ne correspondent pas.',
        });
      }
    });
}

type ChangePasswordValues = z.infer<ReturnType<typeof changePasswordSchema>>;

const SERVER_FIELDS: ReadonlySet<string> = new Set(['currentPassword', 'newPassword']);

export default function ChangePasswordPage() {
  const user = useCurrentUser();
  const schema = React.useMemo(() => changePasswordSchema(user.email), [user.email]);
  const [formError, setFormError] = React.useState<ApiError | null>(null);

  const mutation = useMutation({
    mutationFn: authApi.changePassword,
    meta: {
      silentError: true,
      successMessage: 'Mot de passe modifié. Vos autres sessions ont été fermées.',
    },
  });

  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordValues>({
    resolver: zodResolver(schema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  });

  const onSubmit = handleSubmit(async ({ currentPassword, newPassword }) => {
    setFormError(null);
    try {
      await mutation.mutateAsync({ currentPassword, newPassword });
      reset();
    } catch (error) {
      const apiError = toApiError(error);
      if (apiError.code === ErrorCodes.INVALID_CURRENT_PASSWORD) {
        setError('currentPassword', { message: apiError.message }, { shouldFocus: true });
        return;
      }
      const fieldErrors = Object.entries(apiError.fieldErrorMap).filter(([field]) =>
        SERVER_FIELDS.has(field),
      );
      if (fieldErrors.length > 0) {
        for (const [field, message] of fieldErrors) {
          setError(field as keyof ChangePasswordValues, { message });
        }
        return;
      }
      setFormError(apiError);
    }
  });

  return (
    <div className="space-y-8">
      <PageHeader
        title="Changer le mot de passe"
        description="Après la modification, vos autres sessions ouvertes sont fermées. Cette session reste active."
      />

      <Card className="max-w-lg p-6">
        <form onSubmit={onSubmit} noValidate className="space-y-5">
          {formError && <InlineAlert tone="danger">{formError.message}</InlineAlert>}

          <FormField label="Mot de passe actuel" required error={errors.currentPassword?.message}>
            {(control) => (
              <PasswordInput {...control} {...register('currentPassword')} autoComplete="current-password" />
            )}
          </FormField>

          <FormField
            label="Nouveau mot de passe"
            required
            error={errors.newPassword?.message}
            hint={`${PASSWORD_MIN_LENGTH} caractères minimum. Une phrase facile à retenir est plus sûre qu'un mot compliqué.`}
          >
            {(control) => (
              <PasswordInput {...control} {...register('newPassword')} autoComplete="new-password" />
            )}
          </FormField>

          <FormField
            label="Confirmation du nouveau mot de passe"
            required
            error={errors.confirmPassword?.message}
          >
            {(control) => (
              <PasswordInput {...control} {...register('confirmPassword')} autoComplete="new-password" />
            )}
          </FormField>

          <div className="flex flex-wrap items-center gap-2 border-t border-border pt-5">
            <Button type="submit" loading={isSubmitting}>
              Enregistrer
            </Button>
            <Button asChild variant="ghost">
              <Link to={paths.profile}>Annuler</Link>
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
