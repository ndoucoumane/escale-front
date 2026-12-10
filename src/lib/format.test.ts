import { describe, expect, it } from 'vitest';
import { formatDate, formatDateTime, formatNumber, formatRelative, formatWeightKg } from './format';

const normalizeSpaces = (value: string) => value.replace(/[\s\u202f\u00a0]/g, ' ');

describe('format', () => {
  it('affiche une date locale sans décalage de jour', () => {
    expect(formatDate('2026-12-09')).toBe('09/12/2026');
    expect(formatDate('2026-01-01')).toBe('01/01/2026');
  });

  it('affiche un instant dans le fuseau métier (Africa/Dakar)', () => {
    expect(formatDateTime('2026-12-09T14:05:00Z')).toBe('09/12/2026 14:05');
  });

  it('remplace les valeurs absentes ou invalides par un tiret', () => {
    expect(formatDate(null)).toBe('—');
    expect(formatDate('pas-une-date')).toBe('—');
    expect(formatNumber(undefined)).toBe('—');
    expect(formatWeightKg(null)).toBe('—');
  });

  it('formate nombres et poids à la française', () => {
    expect(normalizeSpaces(formatNumber(12480.5))).toBe('12 480,5');
    expect(normalizeSpaces(formatWeightKg('2500.75'))).toBe('2 500,75 kg');
  });

  it('exprime une durée relative', () => {
    const now = new Date('2026-12-09T12:00:00Z');
    expect(formatRelative('2026-12-09T11:55:00Z', now)).toBe('il y a 5 minutes');
    expect(formatRelative('2026-12-09T11:59:50Z', now)).toBe("à l'instant");
  });
});
