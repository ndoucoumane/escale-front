import * as React from 'react';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

interface StatCardProps {
  label: string;
  value: number | null | undefined;
  icon: React.ReactNode;
  /** Précision sous la valeur (ex. « sur 214 dossiers »). Aucune variation n'est inventée. */
  hint?: React.ReactNode;
  loading?: boolean;
  /** Accentuation discrète pour un indicateur qui appelle une action (ex. dossiers bloqués). */
  emphasis?: 'default' | 'attention';
  className?: string;
}

export function StatCard({
  label,
  value,
  icon,
  hint,
  loading,
  emphasis = 'default',
  className,
}: StatCardProps) {
  return (
    <Card className={cn('relative overflow-hidden p-5', className)}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-[13px] font-medium text-muted-foreground">{label}</p>
        <span
          aria-hidden="true"
          className={cn(
            'flex size-9 items-center justify-center rounded-lg [&_svg]:size-[18px]',
            emphasis === 'attention' ? 'bg-warning-soft text-warning' : 'bg-brand-50 text-brand-700',
          )}
        >
          {icon}
        </span>
      </div>
      {loading ? (
        <Skeleton className="mt-3 h-8 w-20" />
      ) : (
        <p className="tabular mt-2 font-display text-[28px] leading-none font-semibold tracking-tight">
          {formatNumber(value ?? null)}
        </p>
      )}
      {hint && <p className="mt-2 text-xs text-muted-foreground">{hint}</p>}
    </Card>
  );
}
