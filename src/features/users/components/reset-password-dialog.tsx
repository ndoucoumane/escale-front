import * as React from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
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
import { generatePassword, passwordPolicyError } from '@/features/auth/password-policy';
import { toApiError, type ApiError } from '@/lib/api';
import { applyFieldErrors } from '@/lib/forms';
import { userApi, userKeys } from '../api';
import type { User } from '../types';
import { InitialPasswordField } from './initial-password-field';

interface ResetPasswordDialogProps {
  user: User;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function ResetPasswordForm({ user, onDone }: { user: User; onDone: () => void }) {
  const queryClient = useQueryClient();
  const [formError, setFormError] = React.useState<ApiError | null>(null);
  const schema = React.useMemo(
    () =>
      z.object({
        newPassword: z.string().superRefine((value, ctx) => {
          const error = passwordPolicyError(value, user.email);
          if (error) ctx.addIssue({ code: 'custom', message: error });
        }),
      }),
    [user.email],
  );
  const mutation = useMutation({
    mutationFn: (newPassword: string) => userApi.resetPassword(user.id, newPassword),
    meta: {
      silentError: true,
      successMessage: `Mot de passe réinitialisé. Les sessions de ${user.firstName} ont été fermées.`,
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: userKeys.all }),
  });

  const {
    register,
    handleSubmit,
    setError,
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm<{ newPassword: string }>({
    resolver: zodResolver(schema),
    defaultValues: { newPassword: generatePassword() },
  });

  const newPassword = useWatch({ control, name: 'newPassword' });

  const onSubmit = handleSubmit(async ({ newPassword }) => {
    setFormError(null);
    try {
      await mutation.mutateAsync(newPassword);
      onDone();
    } catch (error) {
      const apiError = toApiError(error);
      if (!applyFieldErrors(apiError, setError, ['newPassword'])) setFormError(apiError);
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex min-h-0 flex-col">
      <DialogHeader>
        <DialogTitle>Réinitialiser le mot de passe</DialogTitle>
        <DialogDescription>
          Toutes les sessions de {user.firstName} {user.lastName} seront fermées et un éventuel verrouillage
          levé.
        </DialogDescription>
      </DialogHeader>
      <DialogBody className="space-y-4">
        {formError && <InlineAlert tone="danger">{formError.message}</InlineAlert>}
        <InitialPasswordField
          label="Nouveau mot de passe"
          registration={register('newPassword')}
          value={newPassword}
          onGenerate={(password) => setValue('newPassword', password, { shouldValidate: true })}
          error={errors.newPassword?.message}
        />
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={onDone} disabled={isSubmitting}>
          Annuler
        </Button>
        <Button type="submit" loading={isSubmitting}>
          Réinitialiser
        </Button>
      </DialogFooter>
    </form>
  );
}

export function ResetPasswordDialog({ user, open, onOpenChange }: ResetPasswordDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <ResetPasswordForm user={user} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}
