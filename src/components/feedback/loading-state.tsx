import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { Spinner } from './spinner';

/** Chargement d'une zone dont la forme est inconnue (indicateur centré). */
export function LoadingState({ label = 'Chargement…', className }: { label?: string; className?: string }) {
  return (
    <div
      className={cn(
        'flex min-h-40 flex-col items-center justify-center gap-3 text-muted-foreground',
        className,
      )}
    >
      <Spinner label={label} />
      <p className="text-[13px]">{label}</p>
    </div>
  );
}

/** Squelette de tableau : conserve la mise en page pendant le chargement. */
export function TableSkeleton({ rows = 6, columns = 5 }: { rows?: number; columns?: number }) {
  return (
    <div className="divide-y divide-border" aria-busy="true" aria-label="Chargement des données">
      {Array.from({ length: rows }, (_, row) => (
        <div key={row} className="flex items-center gap-6 px-4 py-4">
          {Array.from({ length: columns }, (_, col) => (
            <Skeleton key={col} className={cn('h-4', col === 0 ? 'w-28' : 'flex-1')} />
          ))}
        </div>
      ))}
    </div>
  );
}

/** Écran de démarrage plein écran (restauration de session, chargement d'une route). */
export function FullPageLoader({ label = 'Chargement de votre espace…' }: { label?: string }) {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-background">
      <LoadingState label={label} />
    </div>
  );
}
