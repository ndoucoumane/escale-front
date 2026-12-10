import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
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
import { ErrorCodes, toApiError, type ApiError } from '@/lib/api';
import { applyFieldErrors } from '@/lib/forms';
import { userApi, userKeys } from '../api';
import type { User } from '../types';
import { emptyToNull, USER_PROFILE_FIELDS, userProfileSchema, type UserProfileValues } from '../user-schema';
import { UserProfileFields } from './user-profile-fields';

interface EditUserDialogProps {
  user: User;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function EditUserForm({ user, onDone }: { user: User; onDone: () => void }) {
  const queryClient = useQueryClient();
  const [formError, setFormError] = React.useState<ApiError | null>(null);
  const mutation = useMutation({
    mutationFn: (values: UserProfileValues) =>
      userApi.update(user.id, { ...values, phone: emptyToNull(values.phone) }),
    meta: { silentError: true, successMessage: 'Informations enregistrées.' },
    onSuccess: (updated) => {
      queryClient.setQueryData(userKeys.detail(user.id), updated);
      void queryClient.invalidateQueries({ queryKey: userKeys.all });
    },
  });

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<UserProfileValues>({
    resolver: zodResolver(userProfileSchema),
    defaultValues: {
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      phone: user.phone ?? '',
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await mutation.mutateAsync(values);
      onDone();
    } catch (error) {
      const apiError = toApiError(error);
      if (apiError.code === ErrorCodes.DUPLICATE_RESOURCE) {
        setError('email', { message: apiError.message }, { shouldFocus: true });
      } else if (!applyFieldErrors(apiError, setError, USER_PROFILE_FIELDS)) {
        setFormError(apiError);
      }
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex min-h-0 flex-col">
      <DialogHeader>
        <DialogTitle>Modifier les informations</DialogTitle>
        <DialogDescription>
          Un changement d'adresse e-mail modifie l'identifiant de connexion de l'utilisateur.
        </DialogDescription>
      </DialogHeader>
      <DialogBody className="space-y-5">
        {formError && <InlineAlert tone="danger">{formError.message}</InlineAlert>}
        <UserProfileFields register={(name) => register(name)} errors={errors} />
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={onDone} disabled={isSubmitting}>
          Annuler
        </Button>
        <Button type="submit" loading={isSubmitting}>
          Enregistrer
        </Button>
      </DialogFooter>
    </form>
  );
}

export function EditUserDialog({ user, open, onOpenChange }: EditUserDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="lg">
        <EditUserForm user={user} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}
