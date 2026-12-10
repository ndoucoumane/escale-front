import * as React from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { InlineAlert } from '@/components/feedback/inline-alert';
import { FormField } from '@/components/forms/form-field';
import { Button } from '@/components/ui/button';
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
import { Input } from '@/components/ui/input';
import { PHONE_PATTERN } from '@/features/users/constants';
import { toApiError, type ApiError } from '@/lib/api';
import { applyFieldErrors } from '@/lib/forms';
import { clientApi, clientKeys, type ClientContactRequest } from '../api';
import type { ClientContact } from '../types';

const optionalText = (max: number) => z.string().trim().max(max, `${max} caractères maximum.`);

const contactSchema = z
  .object({
    firstName: z.string().trim().min(1, 'Saisissez le prénom.').max(100, '100 caractères maximum.'),
    lastName: z.string().trim().min(1, 'Saisissez le nom.').max(100, '100 caractères maximum.'),
    jobTitle: optionalText(100),
    email: optionalText(254).refine(
      (v) => v === '' || z.email().safeParse(v).success,
      'Adresse e-mail invalide.',
    ),
    phone: optionalText(30).refine((v) => v === '' || PHONE_PATTERN.test(v), 'Numéro de téléphone invalide.'),
    primary: z.boolean(),
  })
  // Règle du backend : un contact doit pouvoir être joint.
  .refine((v) => v.email !== '' || v.phone !== '', {
    path: ['email'],
    message: 'Renseignez un e-mail ou un téléphone pour joindre le contact.',
  });

type ContactValues = z.infer<typeof contactSchema>;

const CONTACT_FIELDS = ['firstName', 'lastName', 'jobTitle', 'email', 'phone', 'primary'] as const;

interface ContactFormProps {
  clientId: string;
  /** Absent : ajout. */
  contact: ClientContact | null;
  onDone: () => void;
}

function ContactForm({ clientId, contact, onDone }: ContactFormProps) {
  const queryClient = useQueryClient();
  const [formError, setFormError] = React.useState<ApiError | null>(null);
  const mutation = useMutation({
    mutationFn: (request: ClientContactRequest) =>
      contact
        ? clientApi.updateContact(clientId, contact.id, request)
        : clientApi.addContact(clientId, request),
    meta: { silentError: true, successMessage: contact ? 'Contact enregistré.' : 'Contact ajouté.' },
    // Désigner un contact principal retire ce statut au précédent : toute la liste est rechargée.
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: clientKeys.contacts(clientId) }),
  });

  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ContactValues>({
    resolver: zodResolver(contactSchema),
    defaultValues: {
      firstName: contact?.firstName ?? '',
      lastName: contact?.lastName ?? '',
      jobTitle: contact?.jobTitle ?? '',
      email: contact?.email ?? '',
      phone: contact?.phone ?? '',
      primary: contact?.primary ?? false,
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    const orNull = (value: string) => (value === '' ? null : value);
    try {
      await mutation.mutateAsync({
        ...values,
        jobTitle: orNull(values.jobTitle),
        email: orNull(values.email),
        phone: orNull(values.phone),
      });
      onDone();
    } catch (error) {
      const apiError = toApiError(error);
      if (!applyFieldErrors(apiError, setError, CONTACT_FIELDS)) setFormError(apiError);
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex min-h-0 flex-col">
      <DialogHeader>
        <DialogTitle>{contact ? 'Modifier le contact' : 'Nouveau contact'}</DialogTitle>
        <DialogDescription>
          Un e-mail ou un téléphone est obligatoire pour joindre le contact.
        </DialogDescription>
      </DialogHeader>
      <DialogBody className="space-y-5">
        {formError && <InlineAlert tone="danger">{formError.message}</InlineAlert>}
        <div className="grid gap-5 sm:grid-cols-2">
          <FormField label="Prénom" required error={errors.firstName?.message}>
            {(field) => <Input {...field} {...register('firstName')} autoComplete="off" />}
          </FormField>
          <FormField label="Nom" required error={errors.lastName?.message}>
            {(field) => <Input {...field} {...register('lastName')} autoComplete="off" />}
          </FormField>
          <FormField label="Fonction" error={errors.jobTitle?.message} className="sm:col-span-2">
            {(field) => (
              <Input
                {...field}
                {...register('jobTitle')}
                autoComplete="off"
                placeholder="Ex. Responsable logistique"
              />
            )}
          </FormField>
          <FormField label="Adresse e-mail" error={errors.email?.message}>
            {(field) => (
              <Input {...field} {...register('email')} type="email" inputMode="email" autoComplete="off" />
            )}
          </FormField>
          <FormField label="Téléphone" error={errors.phone?.message}>
            {(field) => (
              <Input {...field} {...register('phone')} type="tel" inputMode="tel" autoComplete="off" />
            )}
          </FormField>
        </div>
        <Controller
          control={control}
          name="primary"
          render={({ field }) => (
            <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-border px-4 py-3">
              <Checkbox
                className="mt-0.5"
                checked={field.value}
                onCheckedChange={(checked) => field.onChange(checked === true)}
              />
              <span>
                <span className="block text-sm font-medium">Contact principal</span>
                <span className="block text-[13px] text-muted-foreground">
                  L'actuel contact principal, s'il existe, perdra ce statut.
                </span>
              </span>
            </label>
          )}
        />
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={onDone} disabled={isSubmitting}>
          Annuler
        </Button>
        <Button type="submit" loading={isSubmitting}>
          {contact ? 'Enregistrer' : 'Ajouter le contact'}
        </Button>
      </DialogFooter>
    </form>
  );
}

interface ContactDialogProps {
  clientId: string;
  contact: ClientContact | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ContactDialog({ clientId, contact, open, onOpenChange }: ContactDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="lg">
        <ContactForm clientId={clientId} contact={contact} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}
