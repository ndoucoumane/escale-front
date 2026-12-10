import { Link } from 'react-router';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { FolderKanban, Plus } from 'lucide-react';
import { PageHeader } from '@/components/common/page-header';
import { SearchInput } from '@/components/common/search-input';
import { Pagination } from '@/components/data-table/pagination';
import { EmptyState } from '@/components/feedback/empty-state';
import { ErrorState } from '@/components/feedback/error-state';
import { TableSkeleton } from '@/components/feedback/loading-state';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth, useCurrentUser } from '@/features/auth/auth-context';
import { Permissions } from '@/features/auth/permissions';
import { paths } from '@/app/router/paths';
import { ALL, useUrlFilters } from '@/hooks/use-url-filters';
import type { PageRequest } from '@/lib/api';
import { dossierApi, dossierKeys, type DossierSearchParams } from '../api';
import { DossierTable } from '../components/dossier-table';
import {
  DOSSIER_PRIORITIES,
  DOSSIER_PRIORITY,
  DOSSIER_STATUS,
  DOSSIER_STATUSES,
  DOSSIER_TYPE_LABELS,
  DOSSIER_TYPES,
} from '../constants';
import type { DossierPriority, DossierSortField, DossierStatus, DossierType } from '../types';

/** Champ interrogé par la recherche : numéro de dossier, de déclaration, de BL ou de conteneur. */
const SEARCH_FIELDS = {
  numero: { label: 'N° de dossier', param: 'dossierNumber', placeholder: 'Ex. ESC-2026-00042' },
  declaration: {
    label: 'N° de déclaration',
    param: 'declarationNumber',
    placeholder: 'Numéro de déclaration…',
  },
  bl: { label: 'N° de BL', param: 'blNumber', placeholder: 'Numéro de connaissement…' },
  conteneur: { label: 'N° de conteneur', param: 'containerNumber', placeholder: 'Ex. CSQU3054383' },
} as const;
type SearchField = keyof typeof SEARCH_FIELDS;

const SORTS = {
  recents: { label: 'Plus récents', sort: { field: 'createdAt', direction: 'desc' } },
  maj: { label: 'Modifiés récemment', sort: { field: 'updatedAt', direction: 'desc' } },
  priorite: { label: 'Priorité', sort: { field: 'priorityRank', direction: 'desc' } },
  livraison: { label: 'Livraison prévue', sort: { field: 'estimatedDeliveryDate', direction: 'asc' } },
} as const satisfies Record<string, { label: string; sort: PageRequest<DossierSortField>['sort'] }>;
type SortKey = keyof typeof SORTS;

const FILTER_KEYS = ['q', 'champ', 'statut', 'type', 'priorite', 'mes', 'vue', 'tri'] as const;

export default function DossiersListPage() {
  const { can } = useAuth();
  const me = useCurrentUser();
  const { values, page, size, update, reset } = useUrlFilters(FILTER_KEYS);

  const field: SearchField = values.champ in SEARCH_FIELDS ? (values.champ as SearchField) : 'numero';
  const sortKey: SortKey = values.tri in SORTS ? (values.tri as SortKey) : 'recents';
  const archived = values.vue === 'archives';
  const search: DossierSearchParams = {
    [SEARCH_FIELDS[field].param]: values.q || undefined,
    status: values.statut ? [values.statut as DossierStatus] : undefined,
    dossierType: (values.type || undefined) as DossierType | undefined,
    priority: (values.priorite || undefined) as DossierPriority | undefined,
    assignedUserId: values.mes ? me.id : undefined,
    archived,
  };
  const pageRequest: PageRequest<DossierSortField> = { page, size, sort: SORTS[sortKey].sort };
  const filtered = Boolean(values.q || values.statut || values.type || values.priorite || values.mes);

  const dossiers = useQuery({
    queryKey: dossierKeys.list(search, pageRequest),
    queryFn: () => dossierApi.search(search, pageRequest),
    placeholderData: keepPreviousData,
  });
  const canCreate = can({ allOf: [Permissions.TRANSIT_DOSSIER_CREATE] });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dossiers de transit"
        description="Recherche par numéro de dossier, de déclaration, de BL ou de conteneur."
        actions={
          canCreate && (
            <Button asChild>
              <Link to={paths.dossierCreate}>
                <Plus />
                Nouveau dossier
              </Link>
            </Button>
          )
        }
      />

      <Tabs
        value={archived ? 'archives' : 'courants'}
        onValueChange={(vue) => update({ vue: vue === 'archives' ? vue : null })}
      >
        <TabsList>
          <TabsTrigger value="courants">En cours</TabsTrigger>
          <TabsTrigger value="archives">Archivés</TabsTrigger>
        </TabsList>
      </Tabs>

      <Card>
        <div className="space-y-3 border-b border-border p-4">
          <div className="flex flex-col gap-3 md:flex-row">
            <Select
              value={field}
              onValueChange={(champ) => update({ champ: champ === 'numero' ? null : champ })}
            >
              <SelectTrigger className="md:w-48" aria-label="Rechercher dans">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(SEARCH_FIELDS).map(([key, option]) => (
                  <SelectItem key={key} value={key}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <SearchInput
              value={values.q}
              onSearch={(q) => update({ q })}
              placeholder={SEARCH_FIELDS[field].placeholder}
              aria-label={`Rechercher par ${SEARCH_FIELDS[field].label}`}
              className="md:max-w-md"
            />
            <Select value={sortKey} onValueChange={(tri) => update({ tri: tri === 'recents' ? null : tri })}>
              <SelectTrigger className="md:ml-auto md:w-52" aria-label="Trier par">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(SORTS).map(([key, option]) => (
                  <SelectItem key={key} value={key}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-3 md:flex-row md:items-center">
            <Select value={values.statut || ALL} onValueChange={(statut) => update({ statut })}>
              <SelectTrigger className="md:w-44" aria-label="Statut">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Tous les statuts</SelectItem>
                {DOSSIER_STATUSES.map((status) => (
                  <SelectItem key={status} value={status}>
                    {DOSSIER_STATUS[status].label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={values.type || ALL} onValueChange={(type) => update({ type })}>
              <SelectTrigger className="md:w-40" aria-label="Type">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Tous les types</SelectItem>
                {DOSSIER_TYPES.map((type) => (
                  <SelectItem key={type} value={type}>
                    {DOSSIER_TYPE_LABELS[type]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={values.priorite || ALL} onValueChange={(priorite) => update({ priorite })}>
              <SelectTrigger className="md:w-44" aria-label="Priorité">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Toutes priorités</SelectItem>
                {DOSSIER_PRIORITIES.map((priority) => (
                  <SelectItem key={priority} value={priority}>
                    {DOSSIER_PRIORITY[priority].label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <Checkbox
                checked={Boolean(values.mes)}
                onCheckedChange={(checked) => update({ mes: checked === true ? '1' : null })}
              />
              Mes dossiers
            </label>
            {filtered && (
              <Button
                variant="ghost"
                onClick={() => update({ q: null, statut: null, type: null, priorite: null, mes: null })}
                className="md:ml-auto"
              >
                Réinitialiser
              </Button>
            )}
          </div>
        </div>

        {dossiers.error ? (
          <ErrorState error={dossiers.error} onRetry={() => void dossiers.refetch()} />
        ) : !dossiers.data ? (
          <TableSkeleton rows={6} columns={6} />
        ) : dossiers.data.content.length === 0 ? (
          <EmptyState
            icon={<FolderKanban />}
            title={
              filtered
                ? 'Aucun dossier ne correspond'
                : archived
                  ? 'Aucun dossier archivé'
                  : 'Aucun dossier en cours'
            }
            description={filtered ? 'Modifiez ou réinitialisez les filtres.' : undefined}
            action={
              filtered ? (
                <Button variant="outline" onClick={reset}>
                  Réinitialiser les filtres
                </Button>
              ) : (
                !archived &&
                canCreate && (
                  <Button asChild>
                    <Link to={paths.dossierCreate}>
                      <Plus />
                      Nouveau dossier
                    </Link>
                  </Button>
                )
              )
            }
          />
        ) : (
          <>
            <div aria-busy={dossiers.isFetching}>
              <DossierTable dossiers={dossiers.data.content} />
            </div>
            <Pagination
              className="border-t border-border"
              page={dossiers.data.page}
              size={dossiers.data.size}
              totalElements={dossiers.data.totalElements}
              totalPages={dossiers.data.totalPages}
              onPageChange={(next) => update({ page: next + 1 }, false)}
              onSizeChange={(taille) => update({ taille })}
            />
          </>
        )}
      </Card>
    </div>
  );
}
