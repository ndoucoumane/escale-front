import * as React from 'react';
import { AlertCircle, Check } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface FormStep {
  title: string;
  description: string;
  icon: React.ReactNode;
}

interface FormStepperProps {
  steps: readonly FormStep[];
  /** Index de l'étape affichée. */
  current: number;
  /** Les étapes d'index inférieur ou égal sont accessibles d'un clic. */
  reachable: number;
  /** Étapes contenant au moins une erreur. */
  invalid?: ReadonlySet<number>;
  onSelect: (index: number) => void;
}

/** Étapes d'un formulaire en plusieurs étapes, reliées par un trait qui se remplit au fil de la saisie. */
export function FormStepper({ steps, current, reachable, invalid, onSelect }: FormStepperProps) {
  const active = steps[current];

  return (
    <nav aria-label="Étapes du formulaire">
      <ol className="flex items-start">
        {steps.map((step, index) => {
          const done = index < current;
          const isCurrent = index === current;
          const hasError = invalid?.has(index) ?? false;
          const enabled = index <= reachable && !isCurrent;
          return (
            <li key={step.title} className="relative flex flex-1 flex-col items-center">
              {index > 0 && (
                // Trait reliant l'étape précédente, rempli une fois celle-ci franchie.
                <span
                  aria-hidden="true"
                  className="absolute top-[1.125rem] right-[calc(50%+1.5rem)] left-[calc(-50%+1.5rem)] h-0.5 overflow-hidden rounded-full bg-border"
                >
                  <span
                    className={cn(
                      'block h-full origin-left bg-primary transition-transform duration-500 ease-out',
                      index <= current ? 'scale-x-100' : 'scale-x-0',
                    )}
                  />
                </span>
              )}
              <button
                type="button"
                onClick={() => onSelect(index)}
                disabled={!enabled}
                aria-current={isCurrent ? 'step' : undefined}
                aria-label={`${step.title}${done ? ' (terminée)' : ''}${hasError ? ' (à corriger)' : ''}`}
                className="group flex flex-col items-center gap-2 rounded-lg px-1 text-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary disabled:cursor-default"
              >
                <span
                  className={cn(
                    'relative z-10 flex size-9 items-center justify-center rounded-full border transition-all duration-300 [&_svg]:size-4',
                    hasError
                      ? 'border-danger bg-danger-soft text-danger'
                      : done
                        ? 'border-primary bg-primary text-primary-foreground group-enabled:group-hover:bg-primary-hover'
                        : isCurrent
                          ? 'border-2 border-primary bg-surface text-primary ring-4 ring-brand-100'
                          : 'border-border-strong bg-surface text-subtle-foreground group-enabled:group-hover:border-primary group-enabled:group-hover:text-primary',
                  )}
                >
                  {hasError ? <AlertCircle /> : done ? <Check strokeWidth={3} /> : step.icon}
                </span>
                <span className="hidden sm:block">
                  <span
                    className={cn(
                      'block text-[13px] leading-tight font-semibold transition-colors',
                      isCurrent || done ? 'text-foreground' : 'text-subtle-foreground',
                    )}
                  >
                    {step.title}
                  </span>
                  <span className="mt-0.5 hidden text-xs text-muted-foreground lg:block">
                    {step.description}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      {/* Sur mobile, seul le titre de l'étape courante est affiché. */}
      {active && <p className="mt-3 text-center text-[13px] font-semibold sm:hidden">{active.title}</p>}
    </nav>
  );
}
