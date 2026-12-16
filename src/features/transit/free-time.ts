import type { StatusTone } from '@/types/status';
import type { FreeTimeAlert, ShippingLineFreeTime } from './types';

/** Urgence d'une alerte de franchise, du plus au moins pressant. */
export type Urgency = 'critical' | 'urgent' | 'watch';

/** Niveaux d'urgence affichés : la couleur double toujours un libellé. */
export const URGENCY: Record<Urgency, { label: string; tone: StatusTone; hint: string }> = {
  critical: {
    label: 'Critique',
    tone: 'danger',
    hint: 'Franchise dépassée, pénalités en cours',
  },
  urgent: { label: 'Urgent', tone: 'warning', hint: 'Dernier jour gratuit ou veille' },
  watch: {
    label: 'À surveiller',
    tone: 'info',
    hint: '2 à 3 jours de franchise restants',
  },
};

export function urgencyOf(alert: FreeTimeAlert): Urgency {
  if (alert.status === 'EXCEEDED') return 'critical';
  return (alert.daysRemaining ?? 0) <= 1 ? 'urgent' : 'watch';
}

/** Ligne de la grille correspondant à une compagnie (casse et espaces ignorés), si elle existe. */
export function findGridLine(
  grid: readonly ShippingLineFreeTime[] | undefined,
  shippingLine: string | null | undefined,
): ShippingLineFreeTime | null {
  const key = shippingLine?.trim().toLowerCase();
  if (!key) return null;
  return grid?.find((line) => line.shippingLine.trim().toLowerCase() === key) ?? null;
}
