import { describe, expect, it } from 'vitest';
import { isContainerNumberFormat, normalizeContainerNumber, parseDecimal } from './container-number';

describe('numéros de conteneur', () => {
  it('normalise et vérifie le format ISO 6346', () => {
    expect(normalizeContainerNumber(' csqu 305438-3 ')).toBe('CSQU3054383');
    expect(isContainerNumberFormat('CSQU3054383')).toBe(true);
    expect(isContainerNumberFormat('CSQA3054383')).toBe(false);
    expect(isContainerNumberFormat('CSQU305438')).toBe(false);
  });

  it('lit les décimaux saisis à la française', () => {
    expect(parseDecimal('12 480,5')).toBe(12480.5);
    expect(parseDecimal('')).toBeNull();
    expect(parseDecimal('12,5 kg')).toBeNaN();
  });
});
