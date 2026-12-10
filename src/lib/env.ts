/**
 * Configuration publique de l'application, lue à la compilation (variables VITE_*).
 * Aucun secret ne doit transiter par ici : tout ce qui est préfixé VITE_ est livré au navigateur.
 */
export const env = {
  apiBaseUrl: (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/+$/, '') || '/api/v1',
  isDev: import.meta.env.DEV,
} as const;

/** Fuseau métier du backend (BUSINESS_TIME_ZONE) : dates affichées et filtres par jour. */
export const BUSINESS_TIME_ZONE = 'Africa/Dakar';
