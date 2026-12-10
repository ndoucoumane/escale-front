import { describe, expect, it } from 'vitest';
import { passwordPolicyError } from './password-policy';

describe('passwordPolicyError', () => {
  it('accepte un mot de passe long et varié', () => {
    expect(passwordPolicyError('Correct-cheval-pile-2026', 'awa.diop@escale.sn')).toBeNull();
  });

  it('refuse un mot de passe trop court', () => {
    expect(passwordPolicyError('Court-2026')).toMatch(/au moins 12 caractères/);
  });

  it('compte les caractères et non les unités UTF-16', () => {
    expect(passwordPolicyError('🔒🔒🔒🔒🔒abcdef')).toMatch(/au moins 12 caractères/);
  });

  it('refuse au-delà de 72 octets', () => {
    expect(passwordPolicyError('é'.repeat(37) + 'abc')).toMatch(/72 octets/);
  });

  it('refuse un mot de passe répétitif', () => {
    expect(passwordPolicyError('abababababab')).toMatch(/répétitif/);
  });

  it("refuse un mot de passe contenant l'identifiant", () => {
    expect(passwordPolicyError('Moussa-secret-2026', 'moussa@escale.sn')).toMatch(/identifiant/);
  });
});
