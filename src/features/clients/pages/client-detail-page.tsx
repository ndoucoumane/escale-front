import * as React from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Power, PowerOff } from 'lucide-react';
import { PageHeader } from '@/components/common/page-header';
import { StatusBadge } from '@/components/common/status-badge';
import { ConfirmDialog } from '@/components/feedback/confirm-dialog';
import { ErrorState } from '@/components/feedback/error-state';
import { InlineAlert } from '@/components/feedback/inline-alert';
import { LoadingState } from '@/components/feedback/loading-state';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/features/auth/auth-context';
import { Permissions } from '@/features/auth/permissions';
import { clientEditPath } from '@/app/router/paths';
import { countryName } from '@/lib/countries';
import { formatDateTime } from '@/lib/format';
import { clientApi, clientKeys } from '../api';
import { ClientContacts } from '../components/client-contacts';
import { ClientDossiers } from '../components/client-dossiers';
import { CLIENT_STATUS, CLIENT_TYPE_LABELS } from '../constants';
import type { Client } from '../types';

const TABS = ['informations', 'contacts', 'dossiers'] as const;
type Tab = (typeof TABS)[number];

function Detail({ label, children, wide }: { label: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className={wide ? 'sm:col-span-2' : undefined}>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-sm font-medium break-words">{children || '—'}</dd>
    </div>
  );
}

function ClientInformation({ client }: { client: Client }) {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Identité</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
            <Detail label="Raison sociale" wide>
              {client.companyName}
            </Detail>
            <Detail label="Type">{CLIENT_TYPE_LABELS[client.clientType]}</Detail>
            <Detail label="Code client">
              <span className="font-mono">{client.code}</span>
            </Detail>
            <Detail label="NINEA">{client.ninea && <span className="font-mono">{client.ninea}</span>}</Detail>
            <Detail label="NIF">{client.nif && <span className="font-mono">{client.nif}</span>}</Detail>
          </dl>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Coordonnées</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
            <Detail label="Adresse e-mail">
              {client.email && (
                <a href={`mailto:${client.email}`} className="hover:text-primary hover:underline">
                  {client.email}
                </a>
              )}
            </Detail>
            <Detail label="Téléphone">{client.phone}</Detail>
            <Detail label="Adresse" wide>
              {client.address}
            </Detail>
            <Detail label="Ville">{client.city}</Detail>
            <Detail label="Pays">{countryName(client.countryCode)}</Detail>
          </dl>
        </CardContent>
      </Card>
      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle>Notes</CardTitle>
        </CardHeader>
        <CardContent>
          {client.notes ? (
            <p className="text-sm whitespace-pre-line">{client.notes}</p>
          ) : (
            <p className="text-sm text-muted-foreground">Aucune note.</p>
          )}
          <p className="mt-4 border-t border-border pt-3 text-xs text-muted-foreground">
            Créé le {formatDateTime(client.createdAt)} · Modifié le {formatDateTime(client.updatedAt)}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

function ActivationDialog({
  client,
  open,
  onOpenChange,
}: {
  client: Client;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const deactivating = client.status === 'ACTIVE';
  const mutation = useMutation({
    mutationFn: () => (deactivating ? clientApi.deactivate(client.id) : clientApi.activate(client.id)),
    meta: { successMessage: deactivating ? 'Client désactivé.' : 'Client activé.' },
    onSuccess: (updated) => {
      queryClient.setQueryData(clientKeys.detail(client.id), updated);
      void queryClient.invalidateQueries({ queryKey: clientKeys.all });
      onOpenChange(false);
    },
  });

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={deactivating ? `Désactiver ${client.companyName} ?` : `Réactiver ${client.companyName} ?`}
      description={
        deactivating
          ? 'Le client reste consultable avec son historique, mais ne pourra plus recevoir de nouveaux dossiers. Vous pourrez le réactiver.'
          : 'Le client pourra de nouveau recevoir des dossiers.'
      }
      confirmLabel={deactivating ? 'Désactiver' : 'Réactiver'}
      destructive={deactivating}
      loading={mutation.isPending}
      onConfirm={() => mutation.mutate()}
    />
  );
}

export default function ClientDetailPage() {
  const { clientId = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const { can } = useAuth();
  const [confirmActivation, setConfirmActivation] = React.useState(false);
  const client = useQuery({ queryKey: clientKeys.detail(clientId), queryFn: () => clientApi.get(clientId) });

  const canSeeDossiers = can({ allOf: [Permissions.TRANSIT_DOSSIER_READ] });
  const requested = params.get('onglet') as Tab | null;
  const tab: Tab =
    requested && TABS.includes(requested) && (requested !== 'dossiers' || canSeeDossiers)
      ? requested
      : 'informations';

  if (client.error) return <ErrorState error={client.error} onRetry={() => void client.refetch()} />;
  if (!client.data) return <LoadingState />;
  const current = client.data;

  return (
    <div className="space-y-6">
      <PageHeader
        title={current.companyName}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-mono">{current.code}</span>
            <span aria-hidden="true">·</span>
            {CLIENT_TYPE_LABELS[current.clientType]}
            <StatusBadge status={current.status} presentation={CLIENT_STATUS} />
          </span>
        }
        actions={
          <>
            {can({ allOf: [Permissions.CLIENT_ACTIVATION] }) && (
              <Button variant="outline" onClick={() => setConfirmActivation(true)}>
                {current.status === 'ACTIVE' ? <PowerOff /> : <Power />}
                {current.status === 'ACTIVE' ? 'Désactiver' : 'Réactiver'}
              </Button>
            )}
            {can({ allOf: [Permissions.CLIENT_UPDATE] }) && (
              <Button asChild>
                <Link to={clientEditPath(current.id)}>
                  <Pencil />
                  Modifier
                </Link>
              </Button>
            )}
          </>
        }
      />

      {current.status === 'INACTIVE' && (
        <InlineAlert tone="warning">
          Client inactif : il reste consultable avec son historique, mais ne peut plus recevoir de nouveaux
          dossiers.
        </InlineAlert>
      )}

      <Tabs
        value={tab}
        onValueChange={(next) =>
          setParams(next === 'informations' ? {} : { onglet: next }, { replace: true })
        }
      >
        <TabsList>
          <TabsTrigger value="informations">Informations</TabsTrigger>
          <TabsTrigger value="contacts">Contacts</TabsTrigger>
          {canSeeDossiers && <TabsTrigger value="dossiers">Dossiers</TabsTrigger>}
        </TabsList>
        <TabsContent value="informations" className="pt-6">
          <ClientInformation client={current} />
        </TabsContent>
        <TabsContent value="contacts" className="pt-6">
          <ClientContacts clientId={current.id} canEdit={can({ allOf: [Permissions.CLIENT_UPDATE] })} />
        </TabsContent>
        {canSeeDossiers && (
          <TabsContent value="dossiers" className="pt-6">
            <ClientDossiers
              clientId={current.id}
              canCreate={current.status === 'ACTIVE' && can({ allOf: [Permissions.TRANSIT_DOSSIER_CREATE] })}
            />
          </TabsContent>
        )}
      </Tabs>

      <ActivationDialog client={current} open={confirmActivation} onOpenChange={setConfirmActivation} />
    </div>
  );
}
