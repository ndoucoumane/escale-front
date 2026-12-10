import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Input } from '@/components/ui/input';
import { FormField } from './form-field';

describe('FormField', () => {
  it("relie le libellé et l'aide au champ", () => {
    render(
      <FormField label="Objet" hint="200 caractères maximum." required>
        {(control) => <Input {...control} />}
      </FormField>,
    );
    const input = screen.getByLabelText(/Objet/);
    expect(input).toHaveAccessibleDescription('200 caractères maximum.');
    expect(input).not.toHaveAttribute('aria-invalid');
  });

  it("signale l'erreur au lecteur d'écran à la place de l'aide", () => {
    render(
      <FormField label="Adresse e-mail" hint="Aide" error="Adresse e-mail invalide.">
        {(control) => <Input {...control} />}
      </FormField>,
    );
    const input = screen.getByLabelText('Adresse e-mail');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('Adresse e-mail invalide.');
    expect(screen.getByRole('alert')).toHaveTextContent('Adresse e-mail invalide.');
    expect(screen.queryByText('Aide')).not.toBeInTheDocument();
  });
});
