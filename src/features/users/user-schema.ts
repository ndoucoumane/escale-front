import { z } from 'zod';
import { PHONE_PATTERN } from './constants';

/** Champs d'identité communs à la création et à la modification (`CreateUserRequest` / `UpdateUserRequest`). */
export const userProfileSchema = z.object({
  firstName: z.string().trim().min(1, 'Saisissez le prénom.').max(100, '100 caractères maximum.'),
  lastName: z.string().trim().min(1, 'Saisissez le nom.').max(100, '100 caractères maximum.'),
  email: z
    .string()
    .trim()
    .min(1, "Saisissez l'adresse e-mail.")
    .max(254, 'Adresse e-mail trop longue.')
    .pipe(z.email('Adresse e-mail invalide.')),
  phone: z
    .string()
    .trim()
    .refine((value) => value === '' || PHONE_PATTERN.test(value), 'Numéro de téléphone invalide.'),
});

export type UserProfileValues = z.infer<typeof userProfileSchema>;

export const USER_PROFILE_FIELDS = ['firstName', 'lastName', 'email', 'phone'] as const;

/** Champ facultatif : chaîne vide → `null`, comme l'attend l'API. */
export const emptyToNull = (value: string) => (value === '' ? null : value);
