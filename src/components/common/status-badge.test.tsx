import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DOSSIER_STATUS } from '@/features/transit/constants';
import { StatusBadge } from './status-badge';

describe('StatusBadge', () => {
  it('affiche le libellé français du statut', () => {
    render(<StatusBadge status="IN_PROGRESS" presentation={DOSSIER_STATUS} />);
    expect(screen.getByText('En cours')).toBeInTheDocument();
  });

  it('se replie sur le code brut pour un statut inconnu du frontend', () => {
    const presentation = DOSSIER_STATUS as Record<string, (typeof DOSSIER_STATUS)['OPEN']>;
    render(<StatusBadge status="NEW_BACKEND_STATUS" presentation={presentation} />);
    expect(screen.getByText('NEW_BACKEND_STATUS')).toBeInTheDocument();
  });
});
