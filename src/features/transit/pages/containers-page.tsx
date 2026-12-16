import { Link, useNavigate, useSearchParams } from 'react-router';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ChevronRight, Container as ContainerIcon, Database, Search, Ship, Timer } from 'lucide-react';
import { PageHeader } from '@/components/common/page-header';
import { SearchInput } from '@/components/common/search-input';
import { Pagination } from '@/components/data-table/pagination';
import { EmptyState } from '@/components/feedback/empty-state';
import { ErrorState } from '@/components/feedback/error-state';
import { TableSkeleton } from '@/components/feedback/loading-state';
import { Card } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { containerPath } from '@/app/router/paths';
import { useUrlFilters } from '@/hooks/use-url-filters';
import { formatDateTime, formatWeightKg } from '@/lib/format';
import { cn } from '@/lib/utils';
import { FreeTimeBoard } from '../components/free-time-board';
import { FreeTimeGrid } from '../components/free-time-grid';
import { CONTAINER_TYPE_LABELS } from '../constants';
import { documentApi, documentKeys } from '../documents-api';
import { urgencyOf } from '../free-time';

type View = 'franchises' | 'grille' | 'referentiel';

/**
 * Conteneurs : suivi des franchises (vue par défaut) et référentiel. Une recherche dans l'URL ouvre
 * directement le référentiel, pour que les liens existants restent valables.
 */
export default function ContainersPage() {
  const [params, setParams] = useSearchParams();
  const requested = params.get('vue');
  const view: View =
    requested === 'referentiel' || requested === 'grille'
      ? requested
      : requested === null && params.has('q')
        ? 'referentiel'
        : 'franchises';
  const alerts = useQuery({ queryKey: documentKeys.freeTimeAlerts, queryFn: documentApi.freeTimeAlerts });
  const critical = alerts.data?.some((alert) => urgencyOf(alert) === 'critical') ?? false;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Conteneurs"
        description="Franchises à surveiller et référentiel des conteneurs (ISO 6346) rattachés aux dossiers."
      />
      <Tabs value={view} onValueChange={(next) => setParams({ vue: next }, { replace: true })}>
        <TabsList>
          <TabsTrigger value="franchises">
            <Timer />
            Suivi des franchises
            {alerts.data && alerts.data.length > 0 && (
              <span
                className={cn(
                  'tabular rounded-full px-1.5 text-[11px] leading-[18px] font-semibold',
                  critical ? 'bg-danger-soft text-danger' : 'bg-warning-soft text-warning',
                )}
              >
                <span className="sr-only">, </span>
                {alerts.data.length}
                <span className="sr-only"> en alerte</span>
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="grille">
            <Ship />
            Grille des armateurs
          </TabsTrigger>
          <TabsTrigger value="referentiel">
            <Database />
            Référentiel
          </TabsTrigger>
        </TabsList>
        <TabsContent value="franchises">
          <FreeTimeBoard />
        </TabsContent>
        <TabsContent value="grille">
          <FreeTimeGrid />
        </TabsContent>
        <TabsContent value="referentiel">
          <ContainerRegistry />
        </TabsContent>
      </Tabs>
    </div>
  );
}

/** Référentiel des conteneurs : recherche par fragment de numéro (obligatoire côté API). */
function ContainerRegistry() {
  const navigate = useNavigate();
  const { values, page, update } = useUrlFilters(['q'] as const);
  const query = values.q.trim();
  const results = useQuery({
    queryKey: documentKeys.containerSearch(query, page),
    queryFn: () => documentApi.searchContainers(query, page),
    enabled: query.length > 0,
    placeholderData: keepPreviousData,
  });

  return (
    <Card>
      <div className="border-b border-border p-4">
        <SearchInput
          value={values.q}
          onSearch={(q) => update({ q })}
          placeholder="Numéro ou fragment, ex. CSQU305"
          aria-label="Rechercher un conteneur"
          className="md:max-w-md"
          autoFocus
        />
      </div>
      {!query ? (
        <EmptyState
          icon={<Search />}
          title="Recherchez un conteneur"
          description="Saisissez tout ou partie de son numéro : espaces et tirets sont ignorés."
        />
      ) : results.error ? (
        <ErrorState error={results.error} onRetry={() => void results.refetch()} />
      ) : !results.data ? (
        <TableSkeleton rows={4} columns={4} />
      ) : results.data.content.length === 0 ? (
        <EmptyState
          icon={<ContainerIcon />}
          title="Aucun conteneur ne correspond"
          description="Un conteneur entre au référentiel lors de son premier rattachement à un dossier."
        />
      ) : (
        <>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>N° de conteneur</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead className="text-right">Tare</TableHead>
                  <TableHead className="text-right">Masse maximale</TableHead>
                  <TableHead>Enregistré le</TableHead>
                  <TableHead className="w-10">
                    <span className="sr-only">Ouvrir</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {results.data.content.map((container) => (
                  <TableRow
                    key={container.id}
                    className="cursor-pointer"
                    onClick={() => navigate(containerPath(container.id))}
                  >
                    <TableCell>
                      <Link
                        to={containerPath(container.id)}
                        className="tabular font-mono font-medium text-brand-800 hover:underline"
                        onClick={(event) => event.stopPropagation()}
                      >
                        {container.containerNumber}
                      </Link>
                    </TableCell>
                    <TableCell>
                      {CONTAINER_TYPE_LABELS[container.containerType]} · {container.sizeFeet} pieds
                    </TableCell>
                    <TableCell className="tabular text-right">
                      {formatWeightKg(container.tareWeightKg)}
                    </TableCell>
                    <TableCell className="tabular text-right">
                      {formatWeightKg(container.maxWeightKg)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">
                      {formatDateTime(container.createdAt)}
                    </TableCell>
                    <TableCell>
                      <ChevronRight className="size-4 text-subtle-foreground" aria-hidden="true" />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <Pagination
            className="border-t border-border"
            page={results.data.page}
            size={results.data.size}
            totalElements={results.data.totalElements}
            totalPages={results.data.totalPages}
            onPageChange={(next) => update({ page: next + 1 }, false)}
          />
        </>
      )}
    </Card>
  );
}
