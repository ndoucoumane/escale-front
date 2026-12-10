import { useSearchParams } from 'react-router';

/** Valeur « tous » des listes de filtres ; absente de l'URL. */
export const ALL = 'all';

/**
 * Filtres et pagination d'une liste conservés dans l'URL (retour arrière, lien partageable).
 * La page est 1 dans l'URL et 0 pour l'API.
 */
export function useUrlFilters<K extends string>(keys: readonly K[], defaultSize = 20) {
  const [params, setParams] = useSearchParams();
  const values = Object.fromEntries(keys.map((key) => [key, params.get(key) ?? ''])) as Record<K, string>;
  const page = Math.max(Number(params.get('page') ?? '1') - 1, 0);
  const size = Number(params.get('taille') ?? defaultSize);

  const update = (
    changes: Partial<Record<K | 'page' | 'taille', string | number | null>>,
    resetPage = true,
  ) => {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        for (const [key, value] of Object.entries(changes)) {
          if (value === null || value === undefined || value === '' || value === ALL) next.delete(key);
          else next.set(key, String(value));
        }
        if (resetPage && !('page' in changes)) next.delete('page');
        return next;
      },
      { replace: true },
    );
  };

  return { values, page, size, update, reset: () => setParams({}, { replace: true }) };
}
