import { describe, expect, it } from 'vitest';
import { recentMonths } from './business-calendar';

describe('recentMonths', () => {
  it('renvoie les derniers mois du plus ancien au mois en cours, bornes incluses', () => {
    const months = recentMonths(3, new Date('2026-12-10T08:00:00Z'));
    expect(months.map((m) => [m.key, m.from, m.to])).toEqual([
      ['2026-10', '2026-10-01', '2026-10-31'],
      ['2026-11', '2026-11-01', '2026-11-30'],
      ['2026-12', '2026-12-01', '2026-12-31'],
    ]);
    expect(months[2]?.shortLabel).toBe('déc.');
  });

  it("franchit le changement d'année et gère février", () => {
    const months = recentMonths(3, new Date('2028-02-15T12:00:00Z'));
    expect(months.map((m) => m.key)).toEqual(['2027-12', '2028-01', '2028-02']);
    expect(months[2]?.to).toBe('2028-02-29');
  });
});
