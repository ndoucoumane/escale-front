import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Pagination } from './pagination';
import { pageWindow } from './pagination-utils';

describe('pageWindow', () => {
  it('liste toutes les pages quand elles sont peu nombreuses', () => {
    expect(pageWindow(0, 5)).toEqual([0, 1, 2, 3, 4]);
  });

  it('insère des ellipses autour de la page courante', () => {
    expect(pageWindow(10, 21)).toEqual([0, 'ellipsis', 9, 10, 11, 'ellipsis', 20]);
    expect(pageWindow(0, 21)).toEqual([0, 1, 'ellipsis', 20]);
  });
});

describe('Pagination', () => {
  it('affiche la plage courante et navigue vers la page suivante', async () => {
    const onPageChange = vi.fn();
    render(<Pagination page={0} size={20} totalElements={45} totalPages={3} onPageChange={onPageChange} />);

    expect(screen.getByRole('navigation', { name: 'Pagination' })).toHaveTextContent('1–20 sur 45');
    expect(screen.getByRole('button', { name: 'Page précédente' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Page 1' })).toHaveAttribute('aria-current', 'page');

    await userEvent.click(screen.getByRole('button', { name: 'Page suivante' }));
    expect(onPageChange).toHaveBeenCalledWith(1);
  });

  it('désactive « suivant » sur la dernière page', () => {
    render(<Pagination page={2} size={20} totalElements={45} totalPages={3} onPageChange={() => {}} />);
    expect(screen.getByRole('navigation')).toHaveTextContent('41–45 sur 45');
    expect(screen.getByRole('button', { name: 'Page suivante' })).toBeDisabled();
  });
});
