import { Link, useParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { PageHeader } from '@/components/common/page-header';
import { StatusBadge } from '@/components/common/status-badge';
import { EmptyState } from '@/components/feedback/empty-state';
import { ErrorState } from '@/components/feedback/error-state';
import { LoadingState } from '@/components/feedback/loading-state';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { dossierPath } from '@/app/router/paths';
import { formatDateTime, formatWeightKg } from '@/lib/format';
import { CONTAINER_TYPE_LABELS, DOSSIER_STATUS } from '../constants';
import { documentApi, documentKeys } from '../documents-api';

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-sm font-medium">{children}</dd>
    </div>
  );
}

/** Fiche conteneur : caractéristiques et dossiers dans lesquels il a été utilisé (50 plus récents). */
export default function ContainerDetailPage() {
  const { containerId = '' } = useParams();
  const detail = useQuery({
    queryKey: documentKeys.container(containerId),
    queryFn: () => documentApi.container(containerId),
  });

  if (detail.error) return <ErrorState error={detail.error} onRetry={() => void detail.refetch()} />;
  if (!detail.data) return <LoadingState />;
  const { container, usages } = detail.data;

  return (
    <div className="space-y-6">
      <PageHeader
        title={<span className="tabular font-mono">{container.containerNumber}</span>}
        description={`${CONTAINER_TYPE_LABELS[container.containerType]} · ${container.sizeFeet} pieds`}
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <Card className="self-start">
          <CardHeader>
            <CardTitle>Caractéristiques</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-2 gap-x-8 gap-y-4">
              <Detail label="Type">{CONTAINER_TYPE_LABELS[container.containerType]}</Detail>
              <Detail label="Taille">{container.sizeFeet} pieds</Detail>
              <Detail label="Tare">{formatWeightKg(container.tareWeightKg)}</Detail>
              <Detail label="Masse maximale">{formatWeightKg(container.maxWeightKg)}</Detail>
              <Detail label="Enregistré le">{formatDateTime(container.createdAt)}</Detail>
            </dl>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Utilisations</CardTitle>
              <CardDescription>
                Dossiers auxquels le conteneur a été rattaché, du plus récent au plus ancien.
              </CardDescription>
            </div>
          </CardHeader>
          {usages.length === 0 ? (
            <EmptyState className="py-10" title="Aucun rattachement" />
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Dossier</TableHead>
                    <TableHead>Statut du dossier</TableHead>
                    <TableHead>Scellé</TableHead>
                    <TableHead>Rattaché le</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {usages.map((usage) => (
                    <TableRow key={usage.associationId}>
                      <TableCell>
                        <Link
                          to={dossierPath(usage.dossierId)}
                          className="tabular font-medium text-brand-800 hover:underline"
                        >
                          {usage.dossierNumber}
                        </Link>
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={usage.dossierStatus} presentation={DOSSIER_STATUS} />
                      </TableCell>
                      <TableCell className="font-mono">{usage.sealNumber ?? '—'}</TableCell>
                      <TableCell className="whitespace-nowrap text-muted-foreground">
                        {formatDateTime(usage.attachedAt)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
