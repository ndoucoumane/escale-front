/**
 * Politique de mot de passe du backend (`PasswordPolicy`, NIST SP 800-63B), vérifiée côté client
 * pour un retour immédiat. Le serveur reste seul juge et renvoie ses propres erreurs de champ.
 */
export const PASSWORD_MIN_LENGTH = 12;
const BCRYPT_MAX_BYTES = 72;
const MIN_DISTINCT_CHARS = 4;
const MIN_IDENTIFIER_LENGTH_CHECKED = 4;

/** Premier manquement à la politique, ou `null` si le mot de passe est acceptable. */
export function passwordPolicyError(password: string, email?: string): string | null {
  if (!password.trim()) return 'Le mot de passe est obligatoire.';
  if ([...password].length < PASSWORD_MIN_LENGTH) {
    return `Le mot de passe doit contenir au moins ${PASSWORD_MIN_LENGTH} caractères.`;
  }
  if (new TextEncoder().encode(password).length > BCRYPT_MAX_BYTES) {
    return 'Le mot de passe est trop long (72 octets maximum).';
  }
  if (new Set(password).size < MIN_DISTINCT_CHARS) return 'Le mot de passe est trop répétitif.';
  const identifier = (email?.split('@')[0] ?? '').toLowerCase();
  if (identifier.length >= MIN_IDENTIFIER_LENGTH_CHECKED && password.toLowerCase().includes(identifier)) {
    return 'Le mot de passe ne doit pas contenir votre identifiant.';
  }
  return null;
}
