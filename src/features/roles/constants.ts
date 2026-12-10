/** Rôle système qui détient toutes les permissions (non modifiables). */
export const ADMIN_ROLE_CODE = 'ADMIN';

/** Libellés des modules du catalogue de permissions (`permission.module`). */
export const PERMISSION_MODULE_LABELS: Record<string, string> = {
  IDENTITY: 'Utilisateurs et accès',
  CLIENT: 'Clients',
  TRANSIT: 'Dossiers de transit',
};

/** Ordre d'affichage des modules ; un module inconnu est placé à la fin. */
export const PERMISSION_MODULE_ORDER = ['IDENTITY', 'CLIENT', 'TRANSIT'];

/** Le rôle ne peut être attribué que si l'acteur détient toutes ses permissions (anti-élévation). */
export function canGrantAll(granted: ReadonlySet<string>, permissionCodes: readonly string[]): boolean {
  return permissionCodes.every((code) => granted.has(code));
}

/** Format du code de rôle exigé par le backend. */
export const ROLE_CODE_PATTERN = /^[A-Z][A-Z0-9_]{1,49}$/;

/** Code proposé à partir du libellé : « Agent de quai » → « AGENT_DE_QUAI ». */
export function toRoleCode(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^[^A-Z]+|_+$/g, '')
    .slice(0, 50);
}
