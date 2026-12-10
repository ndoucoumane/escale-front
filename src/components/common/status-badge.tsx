import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import type { StatusPresentation, StatusTone } from '@/types/status';

const dotColors: Record<StatusTone, string> = {
  neutral: 'bg-neutral/60',
  info: 'bg-info',
  brand: 'bg-brand-500',
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
  muted: 'bg-subtle-foreground',
};

interface StatusBadgeProps<S extends string> {
  status: S;
  /** Table de correspondance statut → libellé français et tonalité (ex. DOSSIER_STATUS). */
  presentation: Record<S, StatusPresentation>;
  withDot?: boolean;
  className?: string;
}

/** Badge de statut générique : le libellé est toujours affiché, la couleur n'est jamais la seule information. */
export function StatusBadge<S extends string>({
  status,
  presentation,
  withDot = true,
  className,
}: StatusBadgeProps<S>) {
  const { label, tone } = presentation[status] ?? { label: status, tone: 'neutral' as const };
  return (
    <Badge tone={tone} className={className}>
      {withDot && <span aria-hidden="true" className={cn('size-1.5 rounded-full', dotColors[tone])} />}
      {label}
    </Badge>
  );
}
