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

/** Caractères des mots de passe générés : sans 0/O, 1/l/I, pour une dictée sans ambiguïté. */
const GENERATED_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
const GENERATED_GROUPS = 4;
const GENERATED_GROUP_LENGTH = 4;

/**
 * Mot de passe aléatoire conforme à la politique (19 caractères, ex. « h7Kq-Wm3p-Zt9x-Ra4e »),
 * à transmettre à l'utilisateur qui le changera depuis son profil.
 */
export function generatePassword(): string {
  const values = crypto.getRandomValues(new Uint32Array(GENERATED_GROUPS * GENERATED_GROUP_LENGTH));
  const chars = Array.from(values, (v) => GENERATED_ALPHABET[v % GENERATED_ALPHABET.length]);
  return Array.from({ length: GENERATED_GROUPS }, (_, i) =>
    chars.slice(i * GENERATED_GROUP_LENGTH, (i + 1) * GENERATED_GROUP_LENGTH).join(''),
  ).join('-');
}
