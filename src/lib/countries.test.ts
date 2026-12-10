import { describe, expect, it } from 'vitest';
import { COUNTRIES, countryName } from './countries';

describe('countries', () => {
  it('nomme les pays en français et place le Sénégal en tête', () => {
    expect(countryName('sn')).toBe('Sénégal');
    expect(countryName(null)).toBe('—');
    expect(COUNTRIES[0]).toEqual({ code: 'SN', name: 'Sénégal' });
    expect(COUNTRIES).toHaveLength(249);
  });
});
