import * as React from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { FolderKanban } from 'lucide-react';
import { Pagination } from '@/components/data-table/pagination';
import { EmptyState } from '@/components/feedback/empty-state';
import { ErrorState } from '@/components/feedback/error-state';
import { TableSkeleton } from '@/components/feedback/loading-state';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DossierTable } from '@/features/transit/components/dossier-table';
import { clientApi, clientKeys } from '../api';

/** Historique des dossiers du client, archivés compris (plus récents d'abord). */
export function ClientDossiers({ clientId }: { clientId: string }) {
  const [page, setPage] = React.useState(0);
  const [size, setSize] = React.useState(10);
  const pageRequest = { page, size, sort: { field: 'createdAt', direction: 'desc' } } as const;
  const dossiers = useQuery({
    queryKey: clientKeys.dossiers(clientId, pageRequest),
    queryFn: () => clientApi.dossiers(clientId, pageRequest),
    placeholderData: keepPreviousData,
  });

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Dossiers</CardTitle>
          <CardDescription>Historique complet, dossiers archivés compris.</CardDescription>
        </div>
      </CardHeader>
      {dossiers.error ? (
        <ErrorState error={dossiers.error} onRetry={() => void dossiers.refetch()} />
      ) : !dossiers.data ? (
        <TableSkeleton rows={3} columns={5} />
      ) : dossiers.data.content.length === 0 ? (
        <EmptyState
          className="py-10"
          icon={<FolderKanban />}
          title="Aucun dossier pour ce client"
          description="Les dossiers de transit du client apparaîtront ici."
        />
      ) : (
        <>
          <DossierTable dossiers={dossiers.data.content} showClient={false} />
          <Pagination
            className="border-t border-border"
            page={dossiers.data.page}
            size={dossiers.data.size}
            totalElements={dossiers.data.totalElements}
            totalPages={dossiers.data.totalPages}
            onPageChange={setPage}
            onSizeChange={(next) => {
              setSize(next);
              setPage(0);
            }}
          />
        </>
      )}
    </Card>
  );
}
