import { Link, useNavigate, useSearchParams } from 'react-router';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ChevronRight, Plus, PowerOff, Users } from 'lucide-react';
import { PageHeader } from '@/components/common/page-header';
import { SearchInput } from '@/components/common/search-input';
import { StatusBadge } from '@/components/common/status-badge';
import { Pagination } from '@/components/data-table/pagination';
import { EmptyState } from '@/components/feedback/empty-state';
import { ErrorState } from '@/components/feedback/error-state';
import { TableSkeleton } from '@/components/feedback/loading-state';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useAuth } from '@/features/auth/auth-context';
import { Permissions } from '@/features/auth/permissions';
import { roleApi, roleKeys } from '@/features/roles/api';
import { paths, userPath } from '@/app/router/paths';
import { formatDateTime, formatRelative } from '@/lib/format';
import { userApi, userKeys, type UserSearchParams } from '../api';
import { accountState, USER_ACCOUNT_STATE } from '../constants';

const ALL = 'all';
const DEFAULT_SIZE = 20;
const ROLES_SHOWN = 2;

/** Filtres conservés dans l'URL : la liste se retrouve à l'identique au retour d'une fiche. */
function useUserFilters() {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const status = params.get('statut') ?? ALL;
  const role = params.get('role') ?? ALL;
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

  const search: UserSearchParams = {
    q: q || undefined,
    enabled: status === 'actifs' ? true : status === 'desactives' ? false : undefined,
    roleCode: role === ALL ? undefined : role,
  };
  const filtered = Boolean(q) || status !== ALL || role !== ALL;
  return {
    q,
    status,
    role,
    page,
    size,
    search,
    filtered,
    update,
    reset: () => setParams({}, { replace: true }),
  };
}

export default function UsersListPage() {
  const { can } = useAuth();
  const navigate = useNavigate();
  const filters = useUserFilters();
  const pageRequest = {
    page: filters.page,
    size: filters.size,
    sort: { field: 'lastName', direction: 'asc' },
  } as const;

  const users = useQuery({
    queryKey: userKeys.list(filters.search, pageRequest),
    queryFn: () => userApi.search(filters.search, pageRequest),
    placeholderData: keepPreviousData,
  });
  const canReadRoles = can({ allOf: [Permissions.ROLE_READ] });
  const roles = useQuery({ queryKey: roleKeys.list(), queryFn: roleApi.list, enabled: canReadRoles });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Utilisateurs"
        description="Comptes d'accès à la plateforme, rôles et statut de connexion."
        actions={
          can({ allOf: [Permissions.USER_CREATE] }) && (
            <Button asChild>
              <Link to={paths.userCreate}>
                <Plus />
                Nouvel utilisateur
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
            placeholder="Nom, prénom ou e-mail…"
            aria-label="Rechercher un utilisateur"
            className="md:max-w-sm"
          />
          <Select value={filters.status} onValueChange={(statut) => filters.update({ statut })}>
            <SelectTrigger className="md:w-44" aria-label="Statut">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Tous les statuts</SelectItem>
              <SelectItem value="actifs">Actifs</SelectItem>
              <SelectItem value="desactives">Désactivés</SelectItem>
            </SelectContent>
          </Select>
          {canReadRoles && (
            <Select value={filters.role} onValueChange={(role) => filters.update({ role })}>
              <SelectTrigger className="md:w-56" aria-label="Rôle">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Tous les rôles</SelectItem>
                {roles.data?.map((role) => (
                  <SelectItem key={role.code} value={role.code}>
                    {role.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          {filters.filtered && (
            <Button variant="ghost" onClick={filters.reset} className="md:ml-auto">
              Réinitialiser
            </Button>
          )}
        </div>

        {users.error ? (
          <ErrorState error={users.error} onRetry={() => void users.refetch()} />
        ) : !users.data ? (
          <TableSkeleton rows={6} columns={4} />
        ) : users.data.content.length === 0 ? (
          <EmptyState
            icon={<Users />}
            title={filters.filtered ? 'Aucun utilisateur ne correspond' : 'Aucun utilisateur'}
            description={filters.filtered ? 'Modifiez ou réinitialisez les filtres.' : undefined}
            action={
              filters.filtered && (
                <Button variant="outline" onClick={filters.reset}>
                  Réinitialiser les filtres
                </Button>
              )
            }
          />
        ) : (
          <>
            <div className="overflow-x-auto" aria-busy={users.isFetching}>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Utilisateur</TableHead>
                    <TableHead>Rôles</TableHead>
                    <TableHead>Statut</TableHead>
                    <TableHead>Dernière connexion</TableHead>
                    <TableHead className="w-10">
                      <span className="sr-only">Ouvrir</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {users.data.content.map((user) => {
                    const fullName = `${user.firstName} ${user.lastName}`;
                    const extraRoles = user.roles.length - ROLES_SHOWN;
                    return (
                      <TableRow
                        key={user.id}
                        className="cursor-pointer"
                        onClick={() => navigate(userPath(user.id))}
                      >
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <Avatar name={fullName} />
                            <div className="min-w-0">
                              <Link
                                to={userPath(user.id)}
                                className="font-medium hover:text-primary hover:underline"
                                onClick={(event) => event.stopPropagation()}
                              >
                                {fullName}
                              </Link>
                              <p className="truncate text-[13px] text-muted-foreground">{user.email}</p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-1.5">
                            {user.roles.length === 0 && <span className="text-muted-foreground">—</span>}
                            {user.roles.slice(0, ROLES_SHOWN).map((role) => (
                              <Badge key={role.code} tone="brand">
                                {role.name}
                              </Badge>
                            ))}
                            {extraRoles > 0 && (
                              <Badge tone="muted" title={user.roles.map((r) => r.name).join(', ')}>
                                +{extraRoles}
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          {user.enabled ? (
                            <StatusBadge status={accountState(user)} presentation={USER_ACCOUNT_STATE} />
                          ) : (
                            <Badge tone="danger">
                              <PowerOff className="size-3.5" aria-hidden="true" />
                              Compte désactivé
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-muted-foreground">
                          {user.lastLoginAt ? (
                            <time dateTime={user.lastLoginAt} title={formatDateTime(user.lastLoginAt)}>
                              {formatRelative(user.lastLoginAt)}
                            </time>
                          ) : (
                            'Jamais'
                          )}
                        </TableCell>
                        <TableCell>
                          <ChevronRight className="size-4 text-subtle-foreground" aria-hidden="true" />
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
            <Pagination
              className="border-t border-border"
              page={users.data.page}
              size={users.data.size}
              totalElements={users.data.totalElements}
              totalPages={users.data.totalPages}
              onPageChange={(page) => filters.update({ page: page + 1 }, false)}
              onSizeChange={(taille) => filters.update({ taille })}
            />
          </>
        )}
      </Card>
    </div>
  );
}
