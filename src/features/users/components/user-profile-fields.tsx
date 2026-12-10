import type { FieldErrors, UseFormRegisterReturn } from 'react-hook-form';
import { FormField } from '@/components/forms/form-field';
import { Input } from '@/components/ui/input';
import type { UserProfileValues } from '../user-schema';

interface UserProfileFieldsProps {
  register: (name: keyof UserProfileValues) => UseFormRegisterReturn;
  errors: FieldErrors<UserProfileValues>;
}

/** Prénom, nom, e-mail et téléphone : partagés par la création et la modification. */
export function UserProfileFields({ register, errors }: UserProfileFieldsProps) {
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <FormField label="Prénom" required error={errors.firstName?.message}>
        {(control) => <Input {...control} {...register('firstName')} autoComplete="off" />}
      </FormField>
      <FormField label="Nom" required error={errors.lastName?.message}>
        {(control) => <Input {...control} {...register('lastName')} autoComplete="off" />}
      </FormField>
      <FormField
        label="Adresse e-mail"
        required
        error={errors.email?.message}
        hint="Identifiant de connexion."
      >
        {(control) => (
          <Input {...control} {...register('email')} type="email" inputMode="email" autoComplete="off" />
        )}
      </FormField>
      <FormField label="Téléphone" error={errors.phone?.message}>
        {(control) => (
          <Input
            {...control}
            {...register('phone')}
            type="tel"
            inputMode="tel"
            autoComplete="off"
            placeholder="+221 77 000 00 00"
          />
        )}
      </FormField>
    </div>
  );
}
