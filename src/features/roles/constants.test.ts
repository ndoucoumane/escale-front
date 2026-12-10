import { describe, expect, it } from 'vitest';
import { canGrantAll, ROLE_CODE_PATTERN, toRoleCode } from './constants';

describe('toRoleCode', () => {
  it('dérive un code conforme du libellé', () => {
    expect(toRoleCode('Agent de quai')).toBe('AGENT_DE_QUAI');
    expect(toRoleCode('  Résponsable « Export » 2 ')).toBe('RESPONSABLE_EXPORT_2');
    expect(toRoleCode('3 agents')).toBe('AGENTS');
    expect(ROLE_CODE_PATTERN.test(toRoleCode('Chef d’équipe'))).toBe(true);
  });
});

describe('canGrantAll', () => {
  it("exige que l'acteur détienne chaque permission", () => {
    const granted = new Set(['USER_READ', 'CLIENT_READ']);
    expect(canGrantAll(granted, ['USER_READ'])).toBe(true);
    expect(canGrantAll(granted, ['USER_READ', 'ROLE_MANAGE'])).toBe(false);
    expect(canGrantAll(granted, [])).toBe(true);
  });
});
