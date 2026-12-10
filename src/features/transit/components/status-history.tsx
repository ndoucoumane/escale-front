import { useQuery } from '@tanstack/react-query';
import { ErrorState } from '@/components/feedback/error-state';
import { StatusBadge } from '@/components/common/status-badge';
import { Skeleton } from '@/components/ui/skeleton';
import { formatDateTime } from '@/lib/format';
import { dossierApi, dossierKeys } from '../api';
import { DOSSIER_STATUS } from '../constants';

/** Historique des statuts, du plus récent au plus ancien (création comprise). */
export function StatusHistory({ dossierId }: { dossierId: string }) {
  const history = useQuery({
    queryKey: dossierKeys.history(dossierId),
    queryFn: () => dossierApi.history(dossierId),
  });

  if (history.error) return <ErrorState error={history.error} onRetry={() => void history.refetch()} />;
  if (!history.data) {
    return (
      <div className="space-y-4">
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className="h-14 w-full" />
        ))}
      </div>
    );
  }

  const entries = [...history.data].reverse();
  return (
    <ol className="relative space-y-6 border-l border-border pl-6">
      {entries.map((entry) => (
        <li key={entry.id} className="relative">
          <span
            aria-hidden="true"
            className="absolute top-1.5 -left-[29px] size-2.5 rounded-full border-2 border-surface bg-primary ring-1 ring-brand-200"
          />
          <div className="flex flex-wrap items-center gap-2 text-sm">
            {entry.oldStatus ? (
              <>
                <StatusBadge status={entry.oldStatus} presentation={DOSSIER_STATUS} withDot={false} />
                <span aria-label="vers" className="text-muted-foreground">
                  →
                </span>
                <StatusBadge status={entry.newStatus} presentation={DOSSIER_STATUS} />
              </>
            ) : (
              <>
                <span className="font-medium">Création du dossier</span>
                <StatusBadge status={entry.newStatus} presentation={DOSSIER_STATUS} />
              </>
            )}
          </div>
          <p className="mt-1 text-[13px] text-muted-foreground">
            <time dateTime={entry.changedAt}>{formatDateTime(entry.changedAt)}</time>
            {entry.changedBy && <> · {entry.changedBy.fullName}</>}
          </p>
          {entry.reason && (
            <p className="mt-2 rounded-md border border-border bg-muted/60 px-3 py-2 text-[13px] whitespace-pre-line">
              {entry.reason}
            </p>
          )}
        </li>
      ))}
    </ol>
  );
}
