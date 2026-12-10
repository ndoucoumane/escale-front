import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { toApiError, type ApiError } from '@/lib/api';

declare module '@tanstack/react-query' {
  interface Register {
    defaultError: ApiError;
    mutationMeta: {
      /** Message de succès affiché en toast. */
      successMessage?: string;
      /** Le composant gère lui-même l'erreur (ex. erreurs de champs dans un formulaire). */
      silentError?: boolean;
    };
  }
}

const MAX_RETRIES = 2;

/** On ne réessaie que les pannes transitoires : jamais une erreur 4xx, qui se reproduirait à l'identique. */
function shouldRetry(failureCount: number, error: unknown): boolean {
  const apiError = toApiError(error);
  return failureCount < MAX_RETRIES && (apiError.isNetworkError || apiError.isServerError);
}

export function createQueryClient(): QueryClient {
  return new QueryClient({
    queryCache: new QueryCache({
      onError: (error, query) => {
        // Erreur d'un rafraîchissement en arrière-plan : les données en cache restent affichées.
        if (query.state.data !== undefined) toast.error(toApiError(error).message);
      },
    }),
    mutationCache: new MutationCache({
      onSuccess: (_data, _variables, _context, mutation) => {
        const message = mutation.meta?.successMessage;
        if (message) toast.success(message);
      },
      onError: (error, _variables, _context, mutation) => {
        const apiError = toApiError(error);
        // 401 : la couche session redirige déjà vers la connexion.
        if (mutation.meta?.silentError || apiError.isUnauthorized) return;
        toast.error(apiError.message);
      },
    }),
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        gcTime: 5 * 60_000,
        retry: shouldRetry,
        refetchOnWindowFocus: true,
      },
      mutations: {
        retry: false,
      },
    },
  });
}
