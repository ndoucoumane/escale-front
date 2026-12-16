/**
 * Catalogue des permissions vérifiées par le backend (`com.escale.permission.Permissions`).
 * L'interface s'en sert pour masquer ce qui n'est pas autorisé ; l'API reste seule juge.
 */
export const Permissions = {
  USER_READ: 'USER_READ',
  USER_CREATE: 'USER_CREATE',
  USER_UPDATE: 'USER_UPDATE',
  USER_ACTIVATION: 'USER_ACTIVATION',
  USER_RESET_PASSWORD: 'USER_RESET_PASSWORD',
  USER_ASSIGN_ROLES: 'USER_ASSIGN_ROLES',
  ROLE_READ: 'ROLE_READ',
  ROLE_MANAGE: 'ROLE_MANAGE',
  CLIENT_READ: 'CLIENT_READ',
  CLIENT_CREATE: 'CLIENT_CREATE',
  CLIENT_UPDATE: 'CLIENT_UPDATE',
  CLIENT_ACTIVATION: 'CLIENT_ACTIVATION',
  TRANSIT_DOSSIER_READ: 'TRANSIT_DOSSIER_READ',
  TRANSIT_DOSSIER_CREATE: 'TRANSIT_DOSSIER_CREATE',
  TRANSIT_DOSSIER_UPDATE: 'TRANSIT_DOSSIER_UPDATE',
  TRANSIT_DOSSIER_CLOSE: 'TRANSIT_DOSSIER_CLOSE',
  TRANSIT_DOSSIER_ARCHIVE: 'TRANSIT_DOSSIER_ARCHIVE',
  TRANSIT_DOSSIER_ASSIGN: 'TRANSIT_DOSSIER_ASSIGN',
  TRANSIT_FEE_MANAGE: 'TRANSIT_FEE_MANAGE',
  TRANSIT_FREE_TIME_MANAGE: 'TRANSIT_FREE_TIME_MANAGE',
} as const;

export type Permission = (typeof Permissions)[keyof typeof Permissions];

/** Exigence d'accès : toutes les permissions de `allOf` et au moins une de `anyOf`. */
export interface AccessRequirement {
  allOf?: readonly Permission[];
  anyOf?: readonly Permission[];
}

export function satisfies(granted: ReadonlySet<string>, requirement: AccessRequirement | undefined): boolean {
  if (!requirement) return true;
  const { allOf = [], anyOf = [] } = requirement;
  return allOf.every((p) => granted.has(p)) && (anyOf.length === 0 || anyOf.some((p) => granted.has(p)));
}
