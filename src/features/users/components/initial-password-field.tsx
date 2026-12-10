import type { UseFormRegisterReturn } from 'react-hook-form';
import { Copy, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { FormField } from '@/components/forms/form-field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tooltip } from '@/components/ui/tooltip';
import { generatePassword, PASSWORD_MIN_LENGTH } from '@/features/auth/password-policy';

interface InitialPasswordFieldProps {
  label: string;
  registration: UseFormRegisterReturn;
  value: string;
  onGenerate: (password: string) => void;
  error?: string;
}

/**
 * Mot de passe défini par un administrateur (création, réinitialisation). Affiché en clair :
 * l'administrateur doit le transmettre, l'utilisateur le changera depuis son profil.
 */
export function InitialPasswordField({
  label,
  registration,
  value,
  onGenerate,
  error,
}: InitialPasswordFieldProps) {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success('Mot de passe copié');
    } catch {
      toast.error('Copie impossible : sélectionnez le mot de passe manuellement.');
    }
  };

  return (
    <FormField
      label={label}
      required
      error={error}
      hint={`${PASSWORD_MIN_LENGTH} caractères minimum. Transmettez-le à l'utilisateur : il pourra le changer depuis son profil.`}
    >
      {(control) => (
        <div className="flex gap-2">
          <Input
            {...control}
            {...registration}
            type="text"
            autoComplete="new-password"
            spellCheck={false}
            className="font-mono tracking-wide"
          />
          <Tooltip content="Générer un mot de passe">
            <Button
              variant="outline"
              size="icon"
              className="h-10 w-10"
              aria-label="Générer un mot de passe"
              onClick={() => onGenerate(generatePassword())}
            >
              <RefreshCw />
            </Button>
          </Tooltip>
          <Tooltip content="Copier">
            <Button
              variant="outline"
              size="icon"
              className="h-10 w-10"
              aria-label="Copier le mot de passe"
              disabled={!value}
              onClick={() => void copy()}
            >
              <Copy />
            </Button>
          </Tooltip>
        </div>
      )}
    </FormField>
  );
}
