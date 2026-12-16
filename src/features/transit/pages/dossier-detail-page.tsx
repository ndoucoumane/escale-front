import * as React from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Archive, ArrowRightLeft, Pencil } from 'lucide-react';
import { PageHeader } from '@/components/common/page-header';
import { StatusBadge } from '@/components/common/status-badge';
import { ConfirmDialog } from '@/components/feedback/confirm-dialog';
import { ErrorState } from '@/components/feedback/error-state';
import { InlineAlert } from '@/components/feedback/inline-alert';
import { LoadingState } from '@/components/feedback/loading-state';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/features/auth/auth-context';
import { Permissions } from '@/features/auth/permissions';
import { clientPath, dossierEditPath } from '@/app/router/paths';
import { countryName } from '@/lib/countries';
import { cn } from '@/lib/utils';
import { formatDate, formatDateTime } from '@/lib/format';
import { dossierApi, dossierKeys } from '../api';
import { documentApi, documentKeys } from '../documents-api';
import { AirWaybillsTab } from '../components/documents/air-waybills-tab';
import { BillsOfLadingTab } from '../components/documents/bills-of-lading-tab';
import { ContainersTab } from '../components/documents/containers-tab';
import { DeclarationsTab } from '../components/documents/declarations-tab';
import { FeesTab } from '../components/documents/fees-tab';
import { DossierFigures } from '../components/documents/dossier-figures';
import { TeamTab } from '../components/documents/team-tab';
import { StatusChangeDialog } from '../components/status-change-dialog';
import { StatusHistory } from '../components/status-history';
import { StatusTrack } from '../components/status-track';
import {
  DOSSIER_STATUS,
  DOSSIER_TYPE_LABELS,
  statusActionLabel,
  statusChangeRequiresClose,
  TRANSPORT_MODE_LABELS,
  transportDocuments,
} from '../constants';
import type { DossierStatus, TransitDossier } from '../types';

/** Transitions « vers l'avant », proposées en bouton principal ; les autres vont dans le menu. */
const FORWARD: readonly DossierStatus[] = ['IN_PROGRESS', 'COMPLETED', 'CLOSED'];
const TABS = [
  'synthese',
  'declarations',
  'bl',
  'lta',
  'conteneurs',
  'frais',
  'equipe',
  'historique',
] as const;
type Tab = (typeof TABS)[number];

function Detail({ label, children, wide }: { label: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className={wide ? 'sm:col-span-2' : undefined}>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-sm font-medium break-words">{children || '—'}</dd>
    </div>
  );
}

function DetailCard({
  title,
  children,
  className,
}: {
  title: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Card className={cn('overflow-hidden', className)}>
      {/* En-tête en bande vert menthe sur toute la largeur, séparée du contenu par un filet. */}
      <CardHeader className="items-center border-b border-border bg-brand-50 py-3.5">
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="pt-5">
        <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">{children}</dl>
      </CardContent>
    </Card>
  );
}

function DossierSummary({ dossier }: { dossier: TransitDossier }) {
  const { can } = useAuth();
  const optionalDate = (value: string | null) => (value ? formatDate(value) : null);

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <DetailCard title="Client et nature">
        <Detail label="Client" wide>
          {can({ allOf: [Permissions.CLIENT_READ] }) ? (
            <Link to={clientPath(dossier.client.id)} className="text-primary hover:underline">
              {dossier.client.companyName}
            </Link>
          ) : (
            dossier.client.companyName
          )}{' '}
          <span className="font-mono text-xs text-muted-foreground">{dossier.client.code}</span>
        </Detail>
        <Detail label="Type">{DOSSIER_TYPE_LABELS[dossier.dossierType]}</Detail>
        <Detail label="Mode de transport">{TRANSPORT_MODE_LABELS[dossier.transportMode]}</Detail>
        <Detail label="Nature de l'opération">{dossier.operationType}</Detail>
        <Detail label="Marchandises" wide>
          {dossier.goodsDescription && (
            <span className="whitespace-pre-line">{dossier.goodsDescription}</span>
          )}
        </Detail>
      </DetailCard>

      <DetailCard title="Acheminement">
        <Detail label="Pays d'origine">{dossier.originCountry && countryName(dossier.originCountry)}</Detail>
        <Detail label="Pays de destination">
          {dossier.destinationCountry && countryName(dossier.destinationCountry)}
        </Detail>
        <Detail label="Lieu de chargement">{dossier.portOfLoading}</Detail>
        <Detail label="Lieu de déchargement">{dossier.portOfDischarge}</Detail>
        <Detail label="Compagnie maritime">{dossier.shippingLine}</Detail>
        <Detail label="Navire ou vol">{dossier.vesselName}</Detail>
      </DetailCard>

      <DetailCard title="Dates">
        <Detail label="Départ">{optionalDate(dossier.departureDate)}</Detail>
        <Detail label="Arrivée">{optionalDate(dossier.arrivalDate)}</Detail>
        <Detail label="Livraison prévue">{optionalDate(dossier.estimatedDeliveryDate)}</Detail>
        <Detail label="Livraison effective">{optionalDate(dossier.actualDeliveryDate)}</Detail>
      </DetailCard>

      <DetailCard title="Suivi">
        <Detail label="Responsable principal">{dossier.assignedUser?.fullName ?? 'Non désigné'}</Detail>
        <Detail label="Créé le">{formatDateTime(dossier.createdAt)}</Detail>
        <Detail label="Dernière modification">{formatDateTime(dossier.updatedAt)}</Detail>
        {dossier.closedAt && <Detail label="Terminé le">{formatDateTime(dossier.closedAt)}</Detail>}
        {dossier.archivedAt && <Detail label="Archivé le">{formatDateTime(dossier.archivedAt)}</Detail>}
      </DetailCard>

      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle>Notes</CardTitle>
        </CardHeader>
        <CardContent>
          {dossier.notes ? (
            <p className="text-sm whitespace-pre-line">{dossier.notes}</p>
          ) : (
            <p className="text-sm text-muted-foreground">Aucune note.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function DossierDetailPage() {
  const { dossierId = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const { can } = useAuth();
  const queryClient = useQueryClient();
  const [changingStatus, setChangingStatus] = React.useState(false);
  const [confirmArchive, setConfirmArchive] = React.useState(false);
  const dossier = useQuery({
    queryKey: dossierKeys.detail(dossierId),
    queryFn: () => dossierApi.get(dossierId),
  });
  // Nombre de BL et de LTA : un onglet reste visible tant qu'il contient des documents.
  const summary = useQuery({
    queryKey: documentKeys.summary(dossierId),
    queryFn: () => documentApi.summary(dossierId),
  });

  const archive = useMutation({
    mutationFn: () => dossierApi.archive(dossierId),
    meta: { successMessage: 'Dossier archivé.' },
    onSuccess: (updated) => {
      queryClient.setQueryData(dossierKeys.detail(dossierId), updated);
      void queryClient.invalidateQueries({ queryKey: dossierKeys.all });
    },
    onSettled: () => setConfirmArchive(false),
  });

  if (dossier.error) return <ErrorState error={dossier.error} onRetry={() => void dossier.refetch()} />;
  if (!dossier.data) return <LoadingState />;
  const current = dossier.data;

  // LTA en aérien, BL en maritime, les deux en multimodal.
  const documents = transportDocuments(current.transportMode, summary.data);
  const hidden: readonly Tab[] = [
    ...(documents.billsOfLading ? [] : (['bl'] as const)),
    ...(documents.airWaybills ? [] : (['lta'] as const)),
  ];
  const requested = params.get('onglet') as Tab | null;
  const tab: Tab =
    requested && TABS.includes(requested) && !hidden.includes(requested) ? requested : 'synthese';

  const canUpdate = can({ allOf: [Permissions.TRANSIT_DOSSIER_UPDATE] });
  const canClose = can({ allOf: [Permissions.TRANSIT_DOSSIER_CLOSE] });
  // Transitions fournies par l'API, filtrées selon les droits de l'utilisateur.
  const transitions = canUpdate
    ? current.allowedTransitions.filter((to) => !statusChangeRequiresClose(current.status, to) || canClose)
    : [];
  const forward = FORWARD.find(
    (to) => transitions.includes(to) && !(current.status === 'COMPLETED' && to === 'IN_PROGRESS'),
  );
  // Déclarations, BL, LTA et conteneurs : dossier modifiable (ni clôturé, ni annulé, ni archivé).
  const canEditDocuments = current.editable && canUpdate;
  // Frais : permission dédiée (le comptable les gère sans pouvoir modifier le reste du dossier).
  const canEditFees = current.editable && can({ allOf: [Permissions.TRANSIT_FEE_MANAGE] });
  const openTab = (next: string) => setParams(next === 'synthese' ? {} : { onglet: next }, { replace: true });
  const canArchive =
    can({ allOf: [Permissions.TRANSIT_DOSSIER_ARCHIVE] }) &&
    !current.archived &&
    (current.status === 'CLOSED' || current.status === 'CANCELLED');

  return (
    <div className="space-y-6">
      <PageHeader
        title={<span className="tabular">{current.dossierNumber}</span>}
        description={
          <span className="flex flex-wrap items-center gap-2">
            {current.subject}
            <StatusBadge status={current.status} presentation={DOSSIER_STATUS} />
            {current.archived && <Badge tone="muted">Archivé</Badge>}
          </span>
        }
        actions={
          <>
            {current.editable && canUpdate && (
              <Button asChild variant="outline">
                <Link to={dossierEditPath(current.id)}>
                  <Pencil />
                  Modifier
                </Link>
              </Button>
            )}
            {canArchive && (
              <Button variant="outline" onClick={() => setConfirmArchive(true)}>
                <Archive />
                Archiver
              </Button>
            )}
            {transitions.length > 0 && (
              <Button onClick={() => setChangingStatus(true)}>
                <ArrowRightLeft />
                {forward ? statusActionLabel(current.status, forward) : 'Changer le statut'}
              </Button>
            )}
          </>
        }
      />

      <Card className="px-5 py-4">
        <StatusTrack status={current.status} />
      </Card>

      {current.status === 'BLOCKED' && (
        <InlineAlert tone="warning">
          Dossier bloqué : reprenez le traitement une fois le blocage levé. Les changements de statut figurent
          dans l'onglet Historique.
        </InlineAlert>
      )}
      {current.archived && (
        <InlineAlert tone="info">
          Dossier archivé : il reste consultable mais n'est plus modifiable.
        </InlineAlert>
      )}
      {canUpdate &&
        !canClose &&
        current.allowedTransitions.some((to) => statusChangeRequiresClose(current.status, to)) && (
          <p className="text-[13px] text-muted-foreground">
            La clôture, l'annulation et la réouverture sont réservées aux responsables.
          </p>
        )}

      <Tabs value={tab} onValueChange={openTab}>
        <div className="scrollbar-thin overflow-x-auto">
          <TabsList>
            <TabsTrigger value="synthese">Synthèse</TabsTrigger>
            <TabsTrigger value="declarations">Déclarations</TabsTrigger>
            {documents.billsOfLading && <TabsTrigger value="bl">Connaissements (BL)</TabsTrigger>}
            {documents.airWaybills && <TabsTrigger value="lta">LTA</TabsTrigger>}
            <TabsTrigger value="conteneurs">Conteneurs</TabsTrigger>
            <TabsTrigger value="frais">Frais</TabsTrigger>
            <TabsTrigger value="equipe">Équipe</TabsTrigger>
            <TabsTrigger value="historique">Historique</TabsTrigger>
          </TabsList>
        </div>
        <TabsContent value="synthese" className="space-y-6 pt-6">
          <DossierFigures dossierId={current.id} transportMode={current.transportMode} onOpenTab={openTab} />
          <DossierSummary dossier={current} />
        </TabsContent>
        <TabsContent value="declarations" className="pt-6">
          <DeclarationsTab dossierId={current.id} canEdit={canEditDocuments} />
        </TabsContent>
        {documents.billsOfLading && (
          <TabsContent value="bl" className="pt-6">
            <BillsOfLadingTab dossierId={current.id} canEdit={canEditDocuments} />
          </TabsContent>
        )}
        {documents.airWaybills && (
          <TabsContent value="lta" className="pt-6">
            <AirWaybillsTab dossierId={current.id} canEdit={canEditDocuments} />
          </TabsContent>
        )}
        <TabsContent value="conteneurs" className="pt-6">
          <ContainersTab dossierId={current.id} canEdit={canEditDocuments} />
        </TabsContent>
        <TabsContent value="frais" className="pt-6">
          <FeesTab dossierId={current.id} dossierType={current.dossierType} canEdit={canEditFees} />
        </TabsContent>
        <TabsContent value="equipe" className="pt-6">
          <TeamTab dossierId={current.id} editable={current.editable} />
        </TabsContent>
        <TabsContent value="historique" className="pt-6">
          <Card className="p-6">
            <StatusHistory dossierId={current.id} />
          </Card>
        </TabsContent>
      </Tabs>

      <StatusChangeDialog
        dossier={current}
        open={changingStatus}
        initialTarget={forward ?? null}
        canClose={canClose}
        onOpenChange={setChangingStatus}
      />
      <ConfirmDialog
        open={confirmArchive}
        onOpenChange={setConfirmArchive}
        title={`Archiver ${current.dossierNumber} ?`}
        description="Le dossier sort des listes courantes et n'est plus modifiable. Il reste consultable parmi les dossiers archivés."
        confirmLabel="Archiver"
        loading={archive.isPending}
        onConfirm={() => archive.mutate()}
      />
    </div>
  );
}
