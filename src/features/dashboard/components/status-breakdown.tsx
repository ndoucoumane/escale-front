import * as React from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer } from 'recharts';
import { DOSSIER_STATUS, DOSSIER_STATUSES } from '@/features/transit/constants';
import type { DossierStatus } from '@/features/transit/types';
import { formatNumber } from '@/lib/format';

/**
 * Couleur de chaque statut dans le diagramme, alignée sur la tonalité de son badge. Les teintes
 * voisines dans l'ordre du cycle de vie restent distinctes, y compris pour un lecteur daltonien ;
 * Brouillon et Clôturé restent volontairement gris (statuts inactifs). La légende écrit libellé
 * et valeur : la couleur n'est jamais seule à porter l'information.
 */
const STATUS_COLORS: Record<DossierStatus, string> = {
  DRAFT: '#7a8680',
  OPEN: '#2f6fc0',
  IN_PROGRESS: '#3d9a64',
  BLOCKED: '#d4961c',
  COMPLETED: '#165631',
  CLOSED: '#b3bdb8',
  CANCELLED: '#c8382d',
};

interface Slice {
  status: DossierStatus;
  label: string;
  value: number;
  share: number;
}

const formatShare = (share: number) =>
  share.toLocaleString('fr-FR', { style: 'percent', maximumFractionDigits: share < 0.1 ? 1 : 0 });

/**
 * Répartition des dossiers par statut : anneau dans l'ordre du cycle de vie, total au centre,
 * légende avec effectif et part de chaque statut (y compris ceux à zéro). Au survol d'une part,
 * le centre affiche ce statut à la place du total.
 */
export function StatusBreakdown({ counts }: { counts: Record<DossierStatus, number> }) {
  const total = DOSSIER_STATUSES.reduce((sum, s) => sum + counts[s], 0);
  const slices: Slice[] = DOSSIER_STATUSES.map((status) => ({
    status,
    label: DOSSIER_STATUS[status].label,
    value: counts[status],
    share: total > 0 ? counts[status] / total : 0,
  }));
  const visible = slices.filter((s) => s.value > 0);
  const [hovered, setHovered] = React.useState<Slice | null>(null);

  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row lg:flex-col xl:flex-row">
      <div className="relative size-44 shrink-0" aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            {total > 0 ? (
              <Pie
                data={visible}
                dataKey="value"
                nameKey="label"
                innerRadius="62%"
                outerRadius="100%"
                startAngle={90}
                endAngle={-270}
                paddingAngle={0}
                stroke="var(--color-surface)"
                strokeWidth={2}
                isAnimationActive={false}
                onMouseEnter={(_, index) => setHovered(visible[index] ?? null)}
                onMouseLeave={() => setHovered(null)}
              >
                {visible.map((s) => (
                  <Cell key={s.status} fill={STATUS_COLORS[s.status]} />
                ))}
              </Pie>
            ) : (
              <Pie
                data={[{ value: 1 }]}
                dataKey="value"
                innerRadius="62%"
                outerRadius="100%"
                fill="var(--color-muted)"
                stroke="none"
                isAnimationActive={false}
              />
            )}
          </PieChart>
        </ResponsiveContainer>
        {/* Centre opaque : le statut survolé remplace le total, sans jamais se superposer à lui. */}
        <div className="pointer-events-none absolute inset-[19%] flex flex-col items-center justify-center rounded-full bg-surface px-2 text-center">
          {hovered ? (
            <>
              <span className="flex max-w-full items-center gap-1.5 text-[12px] font-medium">
                <span
                  className="size-2 shrink-0 rounded-full"
                  style={{ backgroundColor: STATUS_COLORS[hovered.status] }}
                />
                <span className="truncate">{hovered.label}</span>
              </span>
              <span className="tabular font-display text-2xl font-semibold">
                {formatNumber(hovered.value)}
              </span>
              <span className="tabular text-[12px] text-muted-foreground">{formatShare(hovered.share)}</span>
            </>
          ) : (
            <>
              <span className="tabular font-display text-2xl font-semibold">{formatNumber(total)}</span>
              <span className="text-[12px] text-muted-foreground">dossier{total > 1 ? 's' : ''}</span>
            </>
          )}
        </div>
      </div>

      <dl
        className="w-full min-w-0 flex-1 space-y-2"
        aria-label={`Répartition de ${formatNumber(total)} dossiers par statut`}
      >
        {slices.map((slice) => (
          <div key={slice.status} className="flex items-center gap-2.5 text-[13px]">
            <span
              className="size-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: STATUS_COLORS[slice.status] }}
              aria-hidden="true"
            />
            <dt className="min-w-0 flex-1 truncate text-muted-foreground">{slice.label}</dt>
            <dd className="tabular font-medium">{formatNumber(slice.value)}</dd>
            <dd className="tabular w-11 text-right text-muted-foreground">{formatShare(slice.share)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
