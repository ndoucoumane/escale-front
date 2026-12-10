import { DOSSIER_STATUS, DOSSIER_STATUSES } from '@/features/transit/constants';
import type { DossierStatus } from '@/features/transit/types';
import { formatNumber } from '@/lib/format';

/**
 * Répartition des dossiers par statut : barres horizontales d'une seule teinte, une ligne par statut
 * dans l'ordre du cycle de vie. Libellé et valeur sont écrits : la couleur ne porte aucune information.
 */
export function StatusBreakdown({ counts }: { counts: Record<DossierStatus, number> }) {
  const max = Math.max(...DOSSIER_STATUSES.map((s) => counts[s]), 1);
  const total = DOSSIER_STATUSES.reduce((sum, s) => sum + counts[s], 0);

  return (
    <dl className="space-y-3" aria-label={`Répartition de ${formatNumber(total)} dossiers par statut`}>
      {DOSSIER_STATUSES.map((status) => {
        const value = counts[status];
        return (
          <div key={status} className="grid grid-cols-[7rem_minmax(0,1fr)_3rem] items-center gap-3">
            <dt className="truncate text-[13px] text-muted-foreground">{DOSSIER_STATUS[status].label}</dt>
            <dd className="h-2.5 rounded-full bg-muted" aria-hidden="true">
              {value > 0 && (
                <div
                  className="h-full min-w-1 rounded-full bg-primary"
                  style={{ width: `${(value / max) * 100}%` }}
                />
              )}
            </dd>
            <dd className="tabular text-right text-[13px] font-medium">{formatNumber(value)}</dd>
          </div>
        );
      })}
    </dl>
  );
}
