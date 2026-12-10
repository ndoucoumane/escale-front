import * as React from 'react';
import { Plus } from 'lucide-react';
import { EmptyState } from '@/components/feedback/empty-state';
import { ErrorState } from '@/components/feedback/error-state';
import { TableSkeleton } from '@/components/feedback/loading-state';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

interface DocumentCardProps {
  title: string;
  description: string;
  addLabel: string;
  /** Absent : l'utilisateur ne peut pas ajouter (droits ou dossier non modifiable). */
  onAdd?: () => void;
  query: { data?: readonly unknown[]; error: unknown; refetch: () => unknown };
  emptyIcon: React.ReactNode;
  emptyTitle: string;
  emptyDescription: string;
  children: React.ReactNode;
}

/** Cadre commun des onglets du dossier (déclarations, BL, conteneurs) : en-tête, états, contenu. */
export function DocumentCard({
  title,
  description,
  addLabel,
  onAdd,
  query,
  emptyIcon,
  emptyTitle,
  emptyDescription,
  children,
}: DocumentCardProps) {
  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </div>
        {onAdd && (
          <Button variant="outline" size="sm" onClick={onAdd}>
            <Plus />
            {addLabel}
          </Button>
        )}
      </CardHeader>
      {query.error ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : !query.data ? (
        <TableSkeleton rows={3} columns={5} />
      ) : query.data.length === 0 ? (
        <EmptyState className="py-10" icon={emptyIcon} title={emptyTitle} description={emptyDescription} />
      ) : (
        children
      )}
    </Card>
  );
}
