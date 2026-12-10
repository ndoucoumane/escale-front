import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Mail } from 'lucide-react';
import loginBackgroundUrl from '@/assets/images/login-background.webp';
import { Logo } from '@/components/common/logo';
import { InlineAlert } from '@/components/feedback/inline-alert';
import { FormField } from '@/components/forms/form-field';
import { PasswordInput } from '@/components/forms/password-input';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ErrorCodes, toApiError, type ApiError } from '@/lib/api';
import { useAuth } from '../auth-context';

const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Saisissez votre adresse e-mail.')
    .max(254, 'Adresse e-mail trop longue.')
    .pipe(z.email('Adresse e-mail invalide.')),
  password: z.string().min(1, 'Saisissez votre mot de passe.').max(128, 'Mot de passe trop long.'),
});

type LoginValues = z.infer<typeof loginSchema>;

const LOGIN_FIELDS: ReadonlySet<string> = new Set<keyof LoginValues>(['email', 'password']);

/**
 * Panneau de marque (grands écrans) : visuel ESCALE (transport maritime, aérien, routier, portuaire)
 * prolongé par son fond gris, puis l'accroche sur un bandeau vert profond.
 */
function BrandPanel() {
  return (
    <aside className="hidden flex-col bg-photo-backdrop lg:flex">
      <div
        aria-hidden="true"
        className="m-8 flex-1 bg-contain bg-center bg-no-repeat"
        style={{ backgroundImage: `url(${loginBackgroundUrl})` }}
      />

      <div className="space-y-4 bg-sidebar px-12 py-10 text-sidebar-foreground xl:px-16">
        <span className="brand-rule" aria-hidden="true" />
        <h2 className="text-[28px] leading-[1.15] font-semibold text-white">
          Votre logistique, notre engagement.
        </h2>
        <p className="max-w-md text-[15px] leading-relaxed">
          Suivez vos dossiers de transit, vos déclarations en douane et vos conteneurs depuis un espace
          unique.
        </p>
        <p className="pt-4 text-xs text-sidebar-muted">
          © {new Date().getFullYear()} ESCALE · Entreprise Sénégalaise de Conseil et Action Logistique
        </p>
      </div>
    </aside>
  );
}

export default function LoginPage() {
  const { login, sessionEndedReason } = useAuth();
  const [formError, setFormError] = React.useState<ApiError | null>(null);
  const [showResetHelp, setShowResetHelp] = React.useState(false);

  const {
    register,
    handleSubmit,
    setError,
    setValue,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      // En cas de succès, <GuestOnly> redirige vers la page demandée.
      await login(values);
    } catch (error) {
      const apiError = toApiError(error);
      const fieldErrors = Object.entries(apiError.fieldErrorMap).filter(([field]) => LOGIN_FIELDS.has(field));
      if (apiError.code === ErrorCodes.VALIDATION_FAILED && fieldErrors.length > 0) {
        for (const [field, message] of fieldErrors) setError(field as keyof LoginValues, { message });
        return;
      }
      setFormError(apiError);
      if (apiError.code === ErrorCodes.INVALID_CREDENTIALS) {
        setValue('password', '');
        setFocus('password');
      }
    }
  });

  return (
    <div className="grid min-h-dvh bg-surface lg:grid-cols-2">
      <main className="flex flex-col px-4 py-10 sm:px-8">
        <div className="mx-auto flex w-full max-w-[380px] flex-1 flex-col justify-center">
          <Logo className="mb-10 h-12 self-start" />

          <h1 className="text-2xl font-semibold">Connexion</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">Accédez à votre espace de travail ESCALE.</p>

          <div className="mt-6 space-y-3 empty:hidden">
            {formError ? (
              <InlineAlert tone="danger">
                {formError.message}
                {formError.code === ErrorCodes.ACCOUNT_LOCKED &&
                  ' Si le problème persiste, contactez votre administrateur.'}
              </InlineAlert>
            ) : (
              sessionEndedReason && <InlineAlert tone="info">{sessionEndedReason.message}</InlineAlert>
            )}
          </div>

          <form onSubmit={onSubmit} noValidate className="mt-6 space-y-5">
            <FormField label="Adresse e-mail" error={errors.email?.message}>
              {(control) => (
                <Input
                  {...control}
                  {...register('email')}
                  type="email"
                  inputMode="email"
                  autoComplete="username"
                  autoFocus
                  placeholder="prenom.nom@escale.sn"
                  leadingIcon={<Mail />}
                />
              )}
            </FormField>

            <FormField
              label="Mot de passe"
              error={errors.password?.message}
              labelAction={
                <Button
                  variant="link"
                  className="text-[13px]"
                  aria-expanded={showResetHelp}
                  onClick={() => setShowResetHelp((v) => !v)}
                >
                  Mot de passe oublié ?
                </Button>
              }
            >
              {(control) => (
                <PasswordInput {...control} {...register('password')} autoComplete="current-password" />
              )}
            </FormField>

            {showResetHelp && (
              <InlineAlert tone="info">
                La réinitialisation du mot de passe se fait auprès de votre administrateur ESCALE : il vous
                communiquera un mot de passe temporaire.
              </InlineAlert>
            )}

            <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
              {isSubmitting ? 'Connexion…' : 'Se connecter'}
            </Button>
          </form>
        </div>

        <p className="mx-auto mt-10 max-w-[380px] text-center text-xs text-subtle-foreground lg:hidden">
          © {new Date().getFullYear()} ESCALE · Entreprise Sénégalaise de Conseil et Action Logistique
        </p>
      </main>

      <BrandPanel />
    </div>
  );
}
