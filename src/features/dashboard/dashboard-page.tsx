import * as React from 'react';
import { AlertOctagon, Building2, FolderKanban, LayoutDashboard, SearchX, Timer } from 'lucide-react';
import { PageHeader } from '@/components/common/page-header';
import { SearchInput } from '@/components/common/search-input';
import { StatCard } from '@/components/common/stat-card';
import { EmptyState } from '@/components/feedback/empty-state';
import { ErrorState } from '@/components/feedback/error-state';
import { TableSkeleton } from '@/components/feedback/loading-state';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth, useCurrentUser } from '@/features/auth/auth-context';
import { Permissions } from '@/features/auth/permissions';
import { DossierTable } from '@/features/transit/components/dossier-table';
import { formatNumber } from '@/lib/format';
import { MonthlyCreationsChart } from './components/monthly-creations-chart';
import { StatusBreakdown } from './components/status-breakdown';
import {
  MONTHS_SHOWN,
  useActiveClientCount,
  useMonthlyCreations,
  useRecentDossiers,
  useStatusCounts,
} from './use-dashboard-data';

export default function DashboardPage() {
  const user = useCurrentUser();
  const { can } = useAuth();
  const canReadDossiers = can({ allOf: [Permissions.TRANSIT_DOSSIER_READ] });
  const canReadClients = can({ allOf: [Permissions.CLIENT_READ] });

  const statusCounts = useStatusCounts(canReadDossiers);
  const monthly = useMonthlyCreations(canReadDossiers);
  const [dossierNumber, setDossierNumber] = React.useState('');
  const recent = useRecentDossiers(canReadDossiers, dossierNumber);
  const activeClients = useActiveClientCount(canReadClients);

  const counts = statusCounts.data;
  const active = counts && counts.OPEN + counts.IN_PROGRESS + counts.BLOCKED;
  const total = counts && Object.values(counts).reduce((sum, value) => sum + value, 0);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Tableau de bord"
        description={`Bonjour ${user.firstName}, voici l'activité des dossiers de transit.`}
      />

      {!canReadDossiers ? (
        <Card>
          <EmptyState
            className="py-16"
            icon={<LayoutDashboard />}
            title="Aucun indicateur disponible"
            description="Votre profil ne donne pas accès aux dossiers de transit. Contactez votre administrateur si besoin."
          />
        </Card>
      ) : (
        <>
          <section aria-label="Indicateurs clés" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Dossiers actifs"
              value={active}
              loading={statusCounts.isPending}
              icon={<FolderKanban />}
              hint={
                total !== undefined
                  ? `Ouverts, en cours ou bloqués · ${formatNumber(total)} au total`
                  : undefined
              }
            />
            <StatCard
              label="En cours"
              value={counts?.IN_PROGRESS}
              loading={statusCounts.isPending}
              icon={<Timer />}
              hint="Dossiers en traitement"
            />
            <StatCard
              label="Bloqués"
              value={counts?.BLOCKED}
              loading={statusCounts.isPending}
              icon={<AlertOctagon />}
              emphasis={counts?.BLOCKED ? 'attention' : 'default'}
              hint="En attente d'une action"
            />
            {canReadClients ? (
              <StatCard
                label="Clients actifs"
                value={activeClients.data}
                loading={activeClients.isPending}
                icon={<Building2 />}
                hint="Comptes clients ouverts"
              />
            ) : (
              <StatCard
                label="Terminés"
                value={counts?.COMPLETED}
                loading={statusCounts.isPending}
                icon={<FolderKanban />}
                hint="En attente de clôture"
              />
            )}
          </section>

          <div className="grid gap-4 lg:grid-cols-5">
            <Card className="lg:col-span-3">
              <CardHeader>
                <div>
                  <CardTitle>Dossiers créés par mois</CardTitle>
                  <CardDescription>{MONTHS_SHOWN} derniers mois, mois en cours inclus.</CardDescription>
                </div>
              </CardHeader>
              <CardContent>
                {monthly.error ? (
                  <ErrorState error={monthly.error} onRetry={monthly.refetch} />
                ) : monthly.data ? (
                  <MonthlyCreationsChart data={monthly.data} />
                ) : (
                  <Skeleton className="h-64 w-full" />
                )}
              </CardContent>
            </Card>

            <Card className="lg:col-span-2">
              <CardHeader>
                <div>
                  <CardTitle>Répartition par statut</CardTitle>
                  <CardDescription>Dossiers non archivés.</CardDescription>
                </div>
              </CardHeader>
              <CardContent>
                {statusCounts.error ? (
                  <ErrorState error={statusCounts.error} onRetry={statusCounts.refetch} />
                ) : counts ? (
                  <StatusBreakdown counts={counts} />
                ) : (
                  <div className="flex flex-col items-center gap-6 sm:flex-row lg:flex-col xl:flex-row">
                    <Skeleton className="size-44 shrink-0 rounded-full" />
                    <div className="w-full flex-1 space-y-2">
                      {Array.from({ length: 7 }, (_, i) => (
                        <Skeleton key={i} className="h-4 w-full" />
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="flex-col sm:flex-row sm:items-center">
              <div>
                <CardTitle>Derniers dossiers modifiés</CardTitle>
                <CardDescription>
                  {dossierNumber
                    ? `Dossiers dont le numéro contient « ${dossierNumber} », du plus récent au plus ancien.`
                    : 'Les dossiers mis à jour le plus récemment.'}
                </CardDescription>
              </div>
              <div className="w-full sm:w-72">
                <SearchInput
                  value={dossierNumber}
                  onSearch={setDossierNumber}
                  placeholder="N° de dossier, ex. 2026-00012"
                  aria-label="Rechercher un dossier par numéro"
                />
              </div>
            </CardHeader>
            {recent.error ? (
              <ErrorState error={recent.error} onRetry={() => void recent.refetch()} />
            ) : recent.data ? (
              recent.data.content.length > 0 ? (
                <DossierTable dossiers={recent.data.content} />
              ) : dossierNumber ? (
                <EmptyState
                  className="py-12"
                  icon={<SearchX />}
                  title="Aucun dossier ne correspond"
                  description="Vérifiez le numéro saisi : un fragment suffit, ex. 00012."
                />
              ) : (
                <EmptyState
                  className="py-12"
                  icon={<FolderKanban />}
                  title="Aucun dossier pour le moment"
                  description="Les dossiers de transit apparaîtront ici dès leur création."
                />
              )
            ) : (
              <TableSkeleton rows={4} columns={6} />
            )}
          </Card>
        </>
      )}
    </div>
  );
}
