import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { DOSSIER_STATUS } from '../constants';
import type { DossierStatus } from '../types';

/** Parcours nominal d'un dossier ; « Bloqué » et « Annulé » sont signalés à part. */
const MAIN_PATH: readonly DossierStatus[] = ['DRAFT', 'OPEN', 'IN_PROGRESS', 'COMPLETED', 'CLOSED'];

/** Étapes du cycle de vie, l'étape courante mise en évidence. */
export function StatusTrack({ status }: { status: DossierStatus }) {
  // Un dossier bloqué reste à l'étape « En cours » ; un dossier annulé n'a plus d'étape courante.
  const position = MAIN_PATH.indexOf(status === 'BLOCKED' ? 'IN_PROGRESS' : status);

  return (
    <ol className="flex flex-wrap items-center gap-y-2" aria-label="Cycle de vie du dossier">
      {MAIN_PATH.map((step, index) => {
        const done = position > index || status === 'CLOSED';
        const current = position === index && status !== 'CLOSED';
        return (
          <li key={step} className="flex items-center" aria-current={current ? 'step' : undefined}>
            {index > 0 && (
              <span
                aria-hidden="true"
                className={cn('mx-2 h-px w-6 sm:w-10', done || current ? 'bg-primary' : 'bg-border-strong')}
              />
            )}
            <span
              className={cn(
                'flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium',
                current && 'bg-primary text-primary-foreground',
                done && 'bg-brand-100 text-brand-800',
                !done && !current && 'text-muted-foreground',
              )}
            >
              {done && <Check className="size-3" aria-hidden="true" />}
              {DOSSIER_STATUS[step].label}
              {current && status === 'BLOCKED' && ' · bloqué'}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
