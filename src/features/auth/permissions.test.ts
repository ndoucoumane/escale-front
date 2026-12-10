import { describe, expect, it } from 'vitest';
import { Permissions, satisfies } from './permissions';

describe('satisfies', () => {
  const granted = new Set<string>([Permissions.CLIENT_READ, Permissions.TRANSIT_DOSSIER_READ]);

  it('accepte une exigence absente', () => {
    expect(satisfies(granted, undefined)).toBe(true);
  });

  it('exige toutes les permissions de allOf', () => {
    expect(satisfies(granted, { allOf: [Permissions.CLIENT_READ, Permissions.TRANSIT_DOSSIER_READ] })).toBe(
      true,
    );
    expect(satisfies(granted, { allOf: [Permissions.CLIENT_READ, Permissions.USER_READ] })).toBe(false);
  });

  it('exige au moins une permission de anyOf', () => {
    expect(satisfies(granted, { anyOf: [Permissions.USER_READ, Permissions.CLIENT_READ] })).toBe(true);
    expect(satisfies(granted, { anyOf: [Permissions.USER_READ, Permissions.ROLE_READ] })).toBe(false);
  });
});
