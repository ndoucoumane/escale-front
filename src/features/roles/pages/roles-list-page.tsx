import { Link, useNavigate } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { ChevronRight, Plus, ShieldCheck } from 'lucide-react';
import { PageHeader } from '@/components/common/page-header';
import { EmptyState } from '@/components/feedback/empty-state';
import { ErrorState } from '@/components/feedback/error-state';
import { TableSkeleton } from '@/components/feedback/loading-state';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useAuth } from '@/features/auth/auth-context';
import { Permissions } from '@/features/auth/permissions';
import { paths, rolePath } from '@/app/router/paths';
import { roleApi, roleKeys } from '../api';

export default function RolesListPage() {
  const { can } = useAuth();
  const navigate = useNavigate();
  const roles = useQuery({ queryKey: roleKeys.list(), queryFn: roleApi.list });
  const catalog = useQuery({ queryKey: roleKeys.permissions(), queryFn: roleApi.permissions });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Rôles et permissions"
        description="Un rôle regroupe des permissions ; un utilisateur cumule les permissions de ses rôles."
        actions={
          can({ allOf: [Permissions.ROLE_MANAGE] }) && (
            <Button asChild>
              <Link to={paths.roleCreate}>
                <Plus />
                Nouveau rôle
              </Link>
            </Button>
          )
        }
      />

      <Card>
        {roles.error ? (
          <ErrorState error={roles.error} onRetry={() => void roles.refetch()} />
        ) : !roles.data ? (
          <TableSkeleton rows={5} columns={4} />
        ) : roles.data.length === 0 ? (
          <EmptyState icon={<ShieldCheck />} title="Aucun rôle" />
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Rôle</TableHead>
                  <TableHead>Code</TableHead>
                  <TableHead>Permissions</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead className="w-10">
                    <span className="sr-only">Ouvrir</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {roles.data.map((role) => (
                  <TableRow
                    key={role.id}
                    className="cursor-pointer"
                    onClick={() => navigate(rolePath(role.id))}
                  >
                    <TableCell>
                      <Link
                        to={rolePath(role.id)}
                        className="font-medium hover:text-primary hover:underline"
                        onClick={(event) => event.stopPropagation()}
                      >
                        {role.name}
                      </Link>
                      {role.description && (
                        <p className="max-w-md truncate text-[13px] text-muted-foreground">
                          {role.description}
                        </p>
                      )}
                    </TableCell>
                    <TableCell className="font-mono text-[13px]">{role.code}</TableCell>
                    <TableCell className="tabular whitespace-nowrap">
                      {role.permissions.length}
                      {catalog.data && (
                        <span className="text-muted-foreground"> / {catalog.data.length}</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge tone={role.systemRole ? 'neutral' : 'brand'}>
                        {role.systemRole ? 'Système' : 'Personnalisé'}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <ChevronRight className="size-4 text-subtle-foreground" aria-hidden="true" />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </Card>
    </div>
  );
}
