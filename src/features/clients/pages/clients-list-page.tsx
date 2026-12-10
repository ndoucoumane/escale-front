import { Link, useNavigate, useSearchParams } from 'react-router';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Building2, ChevronRight, Plus } from 'lucide-react';
import { PageHeader } from '@/components/common/page-header';
import { SearchInput } from '@/components/common/search-input';
import { StatusBadge } from '@/components/common/status-badge';
import { Pagination } from '@/components/data-table/pagination';
import { EmptyState } from '@/components/feedback/empty-state';
import { ErrorState } from '@/components/feedback/error-state';
import { TableSkeleton } from '@/components/feedback/loading-state';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useAuth } from '@/features/auth/auth-context';
import { Permissions } from '@/features/auth/permissions';
import { clientPath, paths } from '@/app/router/paths';
import { countryName } from '@/lib/countries';
import { clientApi, clientKeys, type ClientSearchParams } from '../api';
import { CLIENT_STATUS, CLIENT_TYPE_LABELS, CLIENT_TYPES } from '../constants';
import type { ClientStatus, ClientType } from '../types';

const ALL = 'all';
const DEFAULT_SIZE = 20;

/** Filtres conservés dans l'URL : la liste se retrouve à l'identique au retour d'une fiche. */
function useClientFilters() {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const type = params.get('type') ?? ALL;
  const status = params.get('statut') ?? ALL;
  const page = Math.max(Number(params.get('page') ?? '1') - 1, 0);
  const size = Number(params.get('taille') ?? DEFAULT_SIZE);

  const update = (changes: Record<string, string | number | null>, resetPage = true) => {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        for (const [key, value] of Object.entries(changes)) {
          if (value === null || value === '' || value === ALL) next.delete(key);
          else next.set(key, String(value));
        }
        if (resetPage) next.delete('page');
        return next;
      },
      { replace: true },
    );
  };

  const search: ClientSearchParams = {
    q: q || undefined,
    clientType: type === ALL ? undefined : (type as ClientType),
    status: status === ALL ? undefined : (status as ClientStatus),
  };
  const filtered = Boolean(q) || type !== ALL || status !== ALL;
  return {
    q,
    type,
    status,
    page,
    size,
    search,
    filtered,
    update,
    reset: () => setParams({}, { replace: true }),
  };
}

export default function ClientsListPage() {
  const { can } = useAuth();
  const navigate = useNavigate();
  const filters = useClientFilters();
  const pageRequest = {
    page: filters.page,
    size: filters.size,
    sort: { field: 'companyName', direction: 'asc' },
  } as const;

  const clients = useQuery({
    queryKey: clientKeys.list(filters.search, pageRequest),
    queryFn: () => clientApi.search(filters.search, pageRequest),
    placeholderData: keepPreviousData,
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Clients"
        description="Référentiel des clients et de leurs contacts. Un client n'est jamais supprimé : il est désactivé."
        actions={
          can({ allOf: [Permissions.CLIENT_CREATE] }) && (
            <Button asChild>
              <Link to={paths.clientCreate}>
                <Plus />
                Nouveau client
              </Link>
            </Button>
          )
        }
      />

      <Card>
        <div className="flex flex-col gap-3 border-b border-border p-4 md:flex-row md:items-center">
          <SearchInput
            value={filters.q}
            onSearch={(q) => filters.update({ q })}
            placeholder="Code, raison sociale, NINEA, NIF, e-mail…"
            aria-label="Rechercher un client"
            className="md:max-w-md"
          />
          <Select value={filters.type} onValueChange={(type) => filters.update({ type })}>
            <SelectTrigger className="md:w-52" aria-label="Type de client">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Tous les types</SelectItem>
              {CLIENT_TYPES.map((type) => (
                <SelectItem key={type} value={type}>
                  {CLIENT_TYPE_LABELS[type]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={filters.status} onValueChange={(statut) => filters.update({ statut })}>
            <SelectTrigger className="md:w-44" aria-label="Statut">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Tous les statuts</SelectItem>
              <SelectItem value="ACTIVE">Actifs</SelectItem>
              <SelectItem value="INACTIVE">Inactifs</SelectItem>
            </SelectContent>
          </Select>
          {filters.filtered && (
            <Button variant="ghost" onClick={filters.reset} className="md:ml-auto">
              Réinitialiser
            </Button>
          )}
        </div>

        {clients.error ? (
          <ErrorState error={clients.error} onRetry={() => void clients.refetch()} />
        ) : !clients.data ? (
          <TableSkeleton rows={6} columns={5} />
        ) : clients.data.content.length === 0 ? (
          <EmptyState
            icon={<Building2 />}
            title={filters.filtered ? 'Aucun client ne correspond' : 'Aucun client pour le moment'}
            description={
              filters.filtered
                ? 'Modifiez ou réinitialisez les filtres.'
                : 'Les clients créés apparaîtront ici, avec leurs contacts et leurs dossiers.'
            }
            action={
              filters.filtered ? (
                <Button variant="outline" onClick={filters.reset}>
                  Réinitialiser les filtres
                </Button>
              ) : (
                can({ allOf: [Permissions.CLIENT_CREATE] }) && (
                  <Button asChild>
                    <Link to={paths.clientCreate}>
                      <Plus />
                      Nouveau client
                    </Link>
                  </Button>
                )
              )
            }
          />
        ) : (
          <>
            <div className="overflow-x-auto" aria-busy={clients.isFetching}>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Client</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Localisation</TableHead>
                    <TableHead>Coordonnées</TableHead>
                    <TableHead>Statut</TableHead>
                    <TableHead className="w-10">
                      <span className="sr-only">Ouvrir</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {clients.data.content.map((client) => (
                    <TableRow
                      key={client.id}
                      className="cursor-pointer"
                      onClick={() => navigate(clientPath(client.id))}
                    >
                      <TableCell>
                        <Link
                          to={clientPath(client.id)}
                          className="font-medium hover:text-primary hover:underline"
                          onClick={(event) => event.stopPropagation()}
                        >
                          {client.companyName}
                        </Link>
                        <p className="tabular font-mono text-xs text-muted-foreground">{client.code}</p>
                      </TableCell>
                      <TableCell>{CLIENT_TYPE_LABELS[client.clientType]}</TableCell>
                      <TableCell className="whitespace-nowrap">
                        {client.city && <span>{client.city}, </span>}
                        <span className="text-muted-foreground">{countryName(client.countryCode)}</span>
                      </TableCell>
                      <TableCell className="max-w-64">
                        <p className="truncate">{client.email ?? '—'}</p>
                        {client.phone && <p className="text-xs text-muted-foreground">{client.phone}</p>}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={client.status} presentation={CLIENT_STATUS} />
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
              page={clients.data.page}
              size={clients.data.size}
              totalElements={clients.data.totalElements}
              totalPages={clients.data.totalPages}
              onPageChange={(page) => filters.update({ page: page + 1 }, false)}
              onSizeChange={(taille) => filters.update({ taille })}
            />
          </>
        )}
      </Card>
    </div>
  );
}
