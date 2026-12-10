import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Mail, Pencil, Phone, Plus, Trash2, UserRound } from 'lucide-react';
import { ConfirmDialog } from '@/components/feedback/confirm-dialog';
import { EmptyState } from '@/components/feedback/empty-state';
import { ErrorState } from '@/components/feedback/error-state';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Tooltip } from '@/components/ui/tooltip';
import { clientApi, clientKeys } from '../api';
import type { ClientContact } from '../types';
import { ContactDialog } from './contact-dialog';

interface ClientContactsProps {
  clientId: string;
  canEdit: boolean;
}

/** Contacts du client, contact principal en premier (ordre fourni par l'API). */
export function ClientContacts({ clientId, canEdit }: ClientContactsProps) {
  const queryClient = useQueryClient();
  const contacts = useQuery({
    queryKey: clientKeys.contacts(clientId),
    queryFn: () => clientApi.contacts(clientId),
  });
  const [editing, setEditing] = React.useState<ClientContact | 'new' | null>(null);
  const [deleting, setDeleting] = React.useState<ClientContact | null>(null);

  const remove = useMutation({
    mutationFn: (contact: ClientContact) => clientApi.deleteContact(clientId, contact.id),
    meta: { successMessage: 'Contact supprimé.' },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: clientKeys.contacts(clientId) }),
    onSettled: () => setDeleting(null),
  });

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Contacts</CardTitle>
          <CardDescription>Interlocuteurs du client pour le suivi des dossiers.</CardDescription>
        </div>
        {canEdit && (
          <Button variant="outline" size="sm" onClick={() => setEditing('new')}>
            <Plus />
            Ajouter
          </Button>
        )}
      </CardHeader>

      {contacts.error ? (
        <ErrorState error={contacts.error} onRetry={() => void contacts.refetch()} />
      ) : !contacts.data ? (
        <CardContent className="space-y-3">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </CardContent>
      ) : contacts.data.length === 0 ? (
        <EmptyState
          className="py-10"
          icon={<UserRound />}
          title="Aucun contact"
          description="Ajoutez les interlocuteurs du client : ils seront joignables depuis cette fiche."
        />
      ) : (
        <ul className="divide-y divide-border border-t border-border">
          {contacts.data.map((contact) => {
            const fullName = `${contact.firstName} ${contact.lastName}`;
            return (
              <li key={contact.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <Avatar name={fullName} />
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 font-medium">
                      {fullName}
                      {contact.primary && <Badge tone="brand">Principal</Badge>}
                    </p>
                    {contact.jobTitle && (
                      <p className="text-[13px] text-muted-foreground">{contact.jobTitle}</p>
                    )}
                  </div>
                </div>
                <div className="flex flex-col gap-1 text-[13px] sm:w-72">
                  {contact.email && (
                    <a
                      href={`mailto:${contact.email}`}
                      className="inline-flex items-center gap-2 truncate hover:text-primary"
                    >
                      <Mail className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                      {contact.email}
                    </a>
                  )}
                  {contact.phone && (
                    <a
                      href={`tel:${contact.phone.replace(/\s/g, '')}`}
                      className="inline-flex items-center gap-2 hover:text-primary"
                    >
                      <Phone className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                      {contact.phone}
                    </a>
                  )}
                </div>
                {canEdit && (
                  <div className="flex gap-1 sm:justify-end">
                    <Tooltip content="Modifier">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Modifier ${fullName}`}
                        onClick={() => setEditing(contact)}
                      >
                        <Pencil />
                      </Button>
                    </Tooltip>
                    <Tooltip content="Supprimer">
                      <Button
                        variant="danger-ghost"
                        size="icon-sm"
                        aria-label={`Supprimer ${fullName}`}
                        onClick={() => setDeleting(contact)}
                      >
                        <Trash2 />
                      </Button>
                    </Tooltip>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <ContactDialog
        clientId={clientId}
        contact={editing === 'new' ? null : editing}
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
      />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={`Supprimer ${deleting?.firstName ?? ''} ${deleting?.lastName ?? ''} ?`}
        description="Le contact est définitivement retiré de la fiche du client."
        confirmLabel="Supprimer"
        destructive
        loading={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting)}
      />
    </Card>
  );
}
