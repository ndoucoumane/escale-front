import * as React from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { DatePicker } from './date-picker';

function Harness({ initial = '' }: { initial?: string }) {
  const [value, setValue] = React.useState(initial);
  return (
    <>
      <DatePicker aria-describedby={undefined} id="date" value={value} onChange={setValue} />
      <output data-testid="value">{value}</output>
    </>
  );
}

describe('DatePicker', () => {
  it('affiche le mois en français, semaine commençant le lundi', async () => {
    render(<Harness initial="2026-12-10" />);
    expect(screen.getByRole('button', { name: /10\/12\/2026/ })).toBeInTheDocument();

    await userEvent.setup().click(screen.getByRole('button', { name: /10\/12\/2026/ }));
    const grid = await screen.findByRole('grid', { name: 'décembre 2026' });
    const headers = within(grid)
      .getAllByRole('columnheader')
      .map((h) => h.textContent);
    expect(headers).toEqual(['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim']);
    // Le 1er décembre 2026 est un mardi : la grille commence le lundi 30 novembre.
    expect(within(grid).getAllByRole('gridcell')[0]).toHaveTextContent('30');
    expect(within(grid).getByRole('button', { name: 'jeudi 10 décembre 2026' })).toHaveFocus();
  });

  it('se navigue au clavier, y compris entre les mois', async () => {
    render(<Harness initial="2026-12-31" />);
    const ue = userEvent.setup();
    await ue.click(screen.getByRole('button', { name: /31\/12\/2026/ }));
    await ue.keyboard('{ArrowRight}');
    expect(await screen.findByRole('grid', { name: 'janvier 2027' })).toBeInTheDocument();
    await ue.keyboard('{ArrowDown}{Enter}');
    expect(screen.getByTestId('value')).toHaveTextContent('2027-01-08');
  });

  it('choisit un jour à la souris et peut être effacé', async () => {
    render(<Harness initial="2026-12-10" />);
    const ue = userEvent.setup();
    await ue.click(screen.getByRole('button', { name: /10\/12\/2026/ }));
    await ue.click(screen.getByRole('button', { name: 'Mois précédent' }));
    await ue.click(screen.getByRole('button', { name: 'lundi 2 novembre 2026' }));
    expect(screen.getByTestId('value')).toHaveTextContent('2026-11-02');

    await ue.click(screen.getByRole('button', { name: 'Effacer la date' }));
    expect(screen.getByTestId('value')).toBeEmptyDOMElement();
    expect(screen.getByRole('button', { name: 'jj/mm/aaaa' })).toBeInTheDocument();
  });
});
