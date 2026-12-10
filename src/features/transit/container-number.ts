/** Format ISO 6346 : 3 lettres (propriétaire), U/J/Z (catégorie), 7 chiffres (série + contrôle). */
const FORMAT = /^[A-Z]{3}[UJZ][0-9]{7}$/;

/** Majuscules, sans espace ni séparateur (« csqu 305438-3 » → « CSQU3054383 »), comme le backend. */
export function normalizeContainerNumber(value: string): string {
  return value
    .trim()
    .replace(/[\s\-./]/g, '')
    .toUpperCase();
}

/** Format seulement : le chiffre de contrôle est vérifié par le backend (contrôle désactivable). */
export function isContainerNumberFormat(value: string): boolean {
  return FORMAT.test(normalizeContainerNumber(value));
}

/** Nombre décimal saisi à la française (« 12 480,5 ») ; `null` si vide, `NaN` si invalide. */
export function parseDecimal(value: string): number | null {
  const cleaned = value.trim().replace(/\s/g, '').replace(',', '.');
  if (cleaned === '') return null;
  return /^\d+(\.\d+)?$/.test(cleaned) ? Number(cleaned) : Number.NaN;
}
