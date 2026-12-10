import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { toApiError } from '@/lib/api';
import { documentApi, documentKeys } from '../../documents-api';
import type { AttachmentOwnerType } from '../../types';

const MAX_SIZE_BYTES = 10 * 1024 * 1024;
const ACCEPTED_TYPES = ['application/pdf', 'image/png', 'image/jpeg'];
export const ACCEPT = '.pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg';
/** Le backend en accepte 20 par élément. */
const MAX_PER_OWNER = 20;

/** Contrôle préalable (le backend reste juge : il reconnaît le format au contenu du fichier). */
function rejectionOf(file: File): string | null {
  const byName = /\.(pdf|png|jpe?g)$/i.test(file.name);
  if (!ACCEPTED_TYPES.includes(file.type) && !byName) {
    return `${file.name} : seuls les fichiers PDF, PNG et JPEG sont acceptés.`;
  }
  if (file.size === 0) return `${file.name} : le fichier est vide.`;
  if (file.size > MAX_SIZE_BYTES) return `${file.name} : le fichier dépasse 10 Mo.`;
  return null;
}

/**
 * Brouillon des pièces jointes d'un formulaire : rien n'est envoyé avant l'enregistrement de l'élément.
 * `commit` retire les pièces écartées puis envoie les nouvelles, et renvoie les échecs éventuels.
 */
export function useAttachmentDraft(ownerType: AttachmentOwnerType, ownerId: string | null) {
  const queryClient = useQueryClient();
  const existing = useQuery({
    queryKey: documentKeys.attachments(ownerType, ownerId ?? ''),
    queryFn: () => documentApi.attachments(ownerType, ownerId ?? ''),
    enabled: ownerId !== null,
  });
  const [removed, setRemoved] = React.useState<ReadonlySet<string>>(new Set());
  const [pending, setPending] = React.useState<File[]>([]);
  const [rejections, setRejections] = React.useState<string[]>([]);

  const kept = (existing.data ?? []).filter((attachment) => !removed.has(attachment.id));

  const add = (files: FileList | null) => {
    if (!files) return;
    const accepted: File[] = [];
    const refused: string[] = [];
    for (const file of Array.from(files)) {
      const rejection = rejectionOf(file);
      if (rejection) refused.push(rejection);
      else accepted.push(file);
    }
    const room = MAX_PER_OWNER - kept.length - pending.length;
    if (accepted.length > room) {
      refused.push(`${MAX_PER_OWNER} documents au plus par élément.`);
      accepted.splice(Math.max(room, 0));
    }
    setRejections(refused);
    setPending((current) => [...current, ...accepted]);
  };

  const commit = async (savedOwnerId: string): Promise<string[]> => {
    const failures: string[] = [];
    for (const id of removed) {
      try {
        await documentApi.deleteAttachment(ownerType, savedOwnerId, id);
      } catch (error) {
        failures.push(toApiError(error).message);
      }
    }
    for (const file of pending) {
      try {
        await documentApi.uploadAttachment(ownerType, savedOwnerId, file);
      } catch (error) {
        failures.push(`${file.name} : ${toApiError(error).message}`);
      }
    }
    if (removed.size > 0 || pending.length > 0) {
      void queryClient.invalidateQueries({ queryKey: documentKeys.attachments(ownerType, savedOwnerId) });
    }
    return failures;
  };

  return {
    loading: ownerId !== null && existing.isPending,
    kept,
    pending,
    rejections,
    add,
    remove: (id: string) => setRemoved((current) => new Set(current).add(id)),
    unpend: (index: number) => setPending((current) => current.filter((_, i) => i !== index)),
    commit,
  };
}

export type AttachmentDraft = ReturnType<typeof useAttachmentDraft>;

/** Après l'enregistrement : signale les fichiers qui n'ont pas pu être envoyés ou retirés. */
export function reportAttachmentFailures(failures: string[]) {
  if (failures.length === 0) return;
  toast.warning("Enregistrement effectué, mais certains documents n'ont pas pu être traités.", {
    description: failures.join('\n'),
  });
}
