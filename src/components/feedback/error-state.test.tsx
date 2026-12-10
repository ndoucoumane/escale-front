import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api';
import { ErrorState } from './error-state';

describe('ErrorState', () => {
  it('explique un refus de droits sans proposer de réessayer', () => {
    render(<ErrorState error={new ApiError(403, 'FORBIDDEN', 'Accès refusé')} onRetry={() => {}} />);
    expect(screen.getByText('Accès non autorisé')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Réessayer/ })).not.toBeInTheDocument();
  });

  it('affiche la référence de corrélation et permet de réessayer', async () => {
    const onRetry = vi.fn();
    render(
      <ErrorState
        error={new ApiError(500, 'INTERNAL_ERROR', 'Erreur serveur', [], 'req-7')}
        onRetry={onRetry}
      />,
    );
    expect(screen.getByText('Référence : req-7')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Réessayer/ }));
    expect(onRetry).toHaveBeenCalledOnce();
  });
});
