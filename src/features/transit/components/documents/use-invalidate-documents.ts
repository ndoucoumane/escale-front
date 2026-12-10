import { useQueryClient } from '@tanstack/react-query';
import { documentKeys } from '../../documents-api';

/** Rafraîchit une liste de documents et la synthèse du dossier après une modification. */
export function useInvalidateDocuments(dossierId: string) {
  const queryClient = useQueryClient();
  return (key: readonly unknown[]) => {
    void queryClient.invalidateQueries({ queryKey: key });
    void queryClient.invalidateQueries({ queryKey: documentKeys.summary(dossierId) });
  };
}
