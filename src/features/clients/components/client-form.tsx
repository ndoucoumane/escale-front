import * as React from 'react';
import { Link } from 'react-router';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { RefreshCw } from 'lucide-react';
import { InlineAlert } from '@/components/feedback/inline-alert';
import { FormField } from '@/components/forms/form-field';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { ErrorCodes, toApiError, type ApiError } from '@/lib/api';
import { COUNTRIES, DEFAULT_COUNTRY_CODE } from '@/lib/countries';
import { applyFieldErrors } from '@/lib/forms';
import { CLIENT_FIELDS, clientSchema, toClientFormValues, type ClientFormValues } from '../client-schema';
import { CLIENT_TYPE_LABELS, CLIENT_TYPES } from '../constants';
import type { Client } from '../types';

interface ClientFormProps {
  /** Absent : création. */
  client?: Client;
  submitLabel: string;
  cancelTo: string;
  onSubmit: (values: ClientFormValues) => Promise<void>;
  /** Conflit de version : recharge le client depuis le serveur (le formulaire est alors remonté). */
  onReload?: () => void;
}

/** Formulaire client (création et modification), en une colonne centrée. */
export function ClientForm({ client, submitLabel, cancelTo, onSubmit, onReload }: ClientFormProps) {
  const [formError, setFormError] = React.useState<ApiError | null>(null);
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ClientFormValues>({
    resolver: zodResolver(clientSchema),
    defaultValues: toClientFormValues(client ?? null, DEFAULT_COUNTRY_CODE),
  });

  const submit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await onSubmit(values);
    } catch (error) {
      const apiError = toApiError(error);
      if (!applyFieldErrors(apiError, setError, CLIENT_FIELDS)) setFormError(apiError);
    }
  });

  const conflict = formError?.code === ErrorCodes.CONCURRENT_MODIFICATION;

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      {formError && (
        <InlineAlert tone={conflict ? 'warning' : 'danger'}>
          {formError.message}
          {conflict && onReload && (
            <Button variant="link" className="ml-2 text-[13px]" onClick={onReload}>
              <RefreshCw />
              Recharger le client
            </Button>
          )}
        </InlineAlert>
      )}

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Identité</CardTitle>
            <CardDescription>Le code client est attribué automatiquement.</CardDescription>
          </div>
        </CardHeader>
        <CardContent className="grid gap-5 sm:grid-cols-2">
          <FormField
            label="Raison sociale"
            required
            error={errors.companyName?.message}
            hint="Nom complet pour un particulier."
            className="sm:col-span-2"
          >
            {(field) => <Input {...field} {...register('companyName')} autoComplete="off" />}
          </FormField>
          <FormField label="Type de client" required error={errors.clientType?.message}>
            {(field) => (
              <Controller
                control={control}
                name="clientType"
                render={({ field: { value, onChange } }) => (
                  <Select value={value} onValueChange={onChange}>
                    <SelectTrigger
                      id={field.id}
                      aria-invalid={field['aria-invalid']}
                      aria-describedby={field['aria-describedby']}
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {CLIENT_TYPES.map((type) => (
                        <SelectItem key={type} value={type}>
                          {CLIENT_TYPE_LABELS[type]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            )}
          </FormField>
          <div className="hidden sm:block" />
          <FormField
            label="NINEA"
            error={errors.ninea?.message}
            hint="Facultatif. Unique s'il est renseigné."
          >
            {(field) => (
              <Input
                {...field}
                {...register('ninea')}
                autoComplete="off"
                spellCheck={false}
                className="font-mono uppercase"
              />
            )}
          </FormField>
          <FormField label="NIF" error={errors.nif?.message} hint="Facultatif. Unique s'il est renseigné.">
            {(field) => (
              <Input
                {...field}
                {...register('nif')}
                autoComplete="off"
                spellCheck={false}
                className="font-mono uppercase"
              />
            )}
          </FormField>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Coordonnées</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-5 sm:grid-cols-2">
          <FormField label="Adresse e-mail" error={errors.email?.message}>
            {(field) => (
              <Input {...field} {...register('email')} type="email" inputMode="email" autoComplete="off" />
            )}
          </FormField>
          <FormField label="Téléphone" error={errors.phone?.message}>
            {(field) => (
              <Input
                {...field}
                {...register('phone')}
                type="tel"
                inputMode="tel"
                autoComplete="off"
                placeholder="+221 33 800 00 00"
              />
            )}
          </FormField>
          <FormField label="Adresse" error={errors.address?.message} className="sm:col-span-2">
            {(field) => <Input {...field} {...register('address')} autoComplete="off" />}
          </FormField>
          <FormField label="Ville" error={errors.city?.message}>
            {(field) => <Input {...field} {...register('city')} autoComplete="off" />}
          </FormField>
          <FormField label="Pays" required error={errors.countryCode?.message}>
            {(field) => (
              <Controller
                control={control}
                name="countryCode"
                render={({ field: { value, onChange } }) => (
                  <Select value={value} onValueChange={onChange}>
                    <SelectTrigger
                      id={field.id}
                      aria-invalid={field['aria-invalid']}
                      aria-describedby={field['aria-describedby']}
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="max-h-72">
                      {COUNTRIES.map((country) => (
                        <SelectItem key={country.code} value={country.code}>
                          {country.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            )}
          </FormField>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Notes</CardTitle>
        </CardHeader>
        <CardContent>
          <FormField label="Notes internes" error={errors.notes?.message} hint="2 000 caractères maximum.">
            {(field) => <Textarea {...field} {...register('notes')} rows={4} />}
          </FormField>
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-5">
        <Button asChild variant="ghost">
          <Link to={cancelTo}>Annuler</Link>
        </Button>
        <Button type="submit" loading={isSubmitting}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
