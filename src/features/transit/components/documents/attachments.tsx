import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, FileText, Image, Paperclip, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { toApiError } from '@/lib/api';
import { formatFileSize } from '@/lib/format';
import { documentApi, documentKeys } from '../../documents-api';
import type { Attachment, AttachmentOwnerType } from '../../types';
import { ACCEPT, type AttachmentDraft } from './use-attachment-draft';

function FileIcon({ contentType }: { contentType: string }) {
  return contentType === 'application/pdf' ? <FileText aria-hidden="true" /> : <Image aria-hidden="true" />;
}

async function saveAs(attachment: Attachment) {
  try {
    const blob = await documentApi.downloadAttachment(attachment.id);
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = attachment.fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  } catch (error) {
    toast.error(toApiError(error).message);
  }
}

function FileRow({
  name,
  contentType,
  sizeBytes,
  action,
}: {
  name: string;
  contentType: string;
  sizeBytes: number;
  action: React.ReactNode;
}) {
  return (
    <li className="flex items-center gap-3 rounded-lg border border-border bg-surface px-3 py-2">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-brand-50 text-brand-700 [&_svg]:size-4">
        <FileIcon contentType={contentType} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{name}</span>
        <span className="tabular block text-xs text-muted-foreground">{formatFileSize(sizeBytes)}</span>
      </span>
      {action}
    </li>
  );
}

/** Section « Documents » des formulaires (déclaration, BL, frais). */
export function AttachmentsField({ draft }: { draft: AttachmentDraft }) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const inputId = React.useId();
  const empty = draft.kept.length === 0 && draft.pending.length === 0;

  return (
    <fieldset className="space-y-2 sm:col-span-2">
      <legend className="text-sm font-medium">Documents</legend>
      <p className="text-xs text-muted-foreground">
        Facultatif. PDF, PNG ou JPEG, 10 Mo au plus par fichier. Les fichiers sont envoyés à l'enregistrement.
      </p>
      {draft.loading ? (
        <Skeleton className="h-12 w-full rounded-lg" />
      ) : (
        !empty && (
          <ul className="space-y-2">
            {draft.kept.map((attachment) => (
              <FileRow
                key={attachment.id}
                name={attachment.fileName}
                contentType={attachment.contentType}
                sizeBytes={attachment.sizeBytes}
                action={
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Retirer ${attachment.fileName}`}
                    onClick={() => draft.remove(attachment.id)}
                  >
                    <X />
                  </Button>
                }
              />
            ))}
            {draft.pending.map((file, index) => (
              <FileRow
                key={`${file.name}-${index}`}
                name={file.name}
                contentType={file.type}
                sizeBytes={file.size}
                action={
                  <span className="flex items-center gap-1">
                    <span className="text-xs text-muted-foreground">À envoyer</span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Retirer ${file.name}`}
                      onClick={() => draft.unpend(index)}
                    >
                      <X />
                    </Button>
                  </span>
                }
              />
            ))}
          </ul>
        )
      )}
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept={ACCEPT}
        multiple
        className="sr-only"
        tabIndex={-1}
        aria-label="Choisir des documents"
        onChange={(event) => {
          draft.add(event.target.files);
          event.target.value = '';
        }}
      />
      <Button type="button" variant="outline" size="sm" onClick={() => inputRef.current?.click()}>
        <Paperclip />
        Joindre un document
      </Button>
      {draft.rejections.length > 0 && (
        <ul role="alert" className="space-y-0.5 text-xs text-danger">
          {draft.rejections.map((rejection) => (
            <li key={rejection}>{rejection}</li>
          ))}
        </ul>
      )}
    </fieldset>
  );
}

/** Documents d'un élément, en consultation (panneau de détails), avec téléchargement. */
export function AttachmentList({ ownerType, ownerId }: { ownerType: AttachmentOwnerType; ownerId: string }) {
  const attachments = useQuery({
    queryKey: documentKeys.attachments(ownerType, ownerId),
    queryFn: () => documentApi.attachments(ownerType, ownerId),
  });

  if (attachments.isPending) return <Skeleton className="h-12 w-full rounded-lg" />;
  if (attachments.error) return <span className="text-danger">Documents indisponibles.</span>;
  if (attachments.data.length === 0) return <span className="text-muted-foreground">Aucun document</span>;
  return (
    <ul className="space-y-2">
      {attachments.data.map((attachment) => (
        <FileRow
          key={attachment.id}
          name={attachment.fileName}
          contentType={attachment.contentType}
          sizeBytes={attachment.sizeBytes}
          action={
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={`Télécharger ${attachment.fileName}`}
              onClick={() => void saveAs(attachment)}
            >
              <Download />
            </Button>
          }
        />
      ))}
    </ul>
  );
}
