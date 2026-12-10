import * as React from 'react';
import { CalendarDays, ChevronsLeft, ChevronsRight, X } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { inputBaseClass } from '@/components/ui/input';
import { businessToday } from '@/lib/business-calendar';
import { cn } from '@/lib/utils';

/** Semaine du lundi au dimanche (usage français). */
const WEEKDAYS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
const WEEKS_SHOWN = 6;

const pad = (value: number) => String(value).padStart(2, '0');
/** Dates manipulées en UTC : une date `AAAA-MM-JJ` ne change jamais de jour selon le fuseau. */
const toIso = (date: Date) =>
  `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
const fromIso = (iso: string) => new Date(`${iso}T00:00:00Z`);
const addDays = (iso: string, days: number) => {
  const date = fromIso(iso);
  date.setUTCDate(date.getUTCDate() + days);
  return toIso(date);
};

const monthTitle = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const fullDate = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'full', timeZone: 'UTC' });
const shortDate = new Intl.DateTimeFormat('fr-FR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  timeZone: 'UTC',
});

/** Les 42 jours affichés pour le mois de `monthIso` (premier jour du mois), lundi en tête. */
function monthGrid(monthIso: string): string[] {
  const first = fromIso(monthIso);
  const offset = (first.getUTCDay() + 6) % 7; // lundi = 0
  const start = addDays(monthIso, -offset);
  return Array.from({ length: WEEKS_SHOWN * 7 }, (_, i) => addDays(start, i));
}

const startOfMonth = (iso: string) => `${iso.slice(0, 7)}-01`;
const shiftMonth = (monthIso: string, delta: number) => {
  const date = fromIso(monthIso);
  date.setUTCMonth(date.getUTCMonth() + delta);
  return toIso(date);
};

interface DatePickerProps {
  /** Date `AAAA-MM-JJ`, ou chaîne vide. */
  value: string;
  onChange: (value: string) => void;
  id?: string;
  'aria-invalid'?: true;
  'aria-describedby'?: string;
  disabled?: boolean;
  placeholder?: string;
}

/** Champ date avec calendrier mensuel (navigation au clavier : flèches, Début / Fin, Page préc. / suiv.). */
export function DatePicker({
  value,
  onChange,
  disabled,
  placeholder = 'jj/mm/aaaa',
  ...aria
}: DatePickerProps) {
  const today = businessToday();
  const [open, setOpen] = React.useState(false);
  const [focused, setFocused] = React.useState(value || today);
  const [month, setMonth] = React.useState(startOfMonth(value || today));
  const gridRef = React.useRef<HTMLDivElement>(null);

  const openChange = (next: boolean) => {
    if (next) {
      setFocused(value || today);
      setMonth(startOfMonth(value || today));
    }
    setOpen(next);
  };

  const moveFocus = (iso: string) => {
    setFocused(iso);
    setMonth(startOfMonth(iso));
  };

  // Le focus clavier suit le jour actif, y compris après un changement de mois.
  const focusDay = (iso: string) =>
    gridRef.current?.querySelector<HTMLButtonElement>(`[data-date="${iso}"]`)?.focus();

  React.useEffect(() => {
    if (open) focusDay(focused);
  }, [open, focused, month]);

  const select = (iso: string) => {
    onChange(iso);
    setOpen(false);
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    const moves: Record<string, () => string> = {
      ArrowLeft: () => addDays(focused, -1),
      ArrowRight: () => addDays(focused, 1),
      ArrowUp: () => addDays(focused, -7),
      ArrowDown: () => addDays(focused, 7),
      Home: () => addDays(focused, -((fromIso(focused).getUTCDay() + 6) % 7)),
      End: () => addDays(focused, 6 - ((fromIso(focused).getUTCDay() + 6) % 7)),
      PageUp: () => shiftMonth(focused, -1),
      PageDown: () => shiftMonth(focused, 1),
    };
    const move = moves[event.key];
    if (move) {
      event.preventDefault();
      moveFocus(move());
    }
  };

  const days = monthGrid(month);

  return (
    <Popover open={open} onOpenChange={openChange}>
      <div className="relative">
        <PopoverTrigger asChild disabled={disabled}>
          <button
            type="button"
            {...aria}
            className={cn(
              inputBaseClass,
              'items-center gap-2 pr-9 text-left',
              !value && 'text-subtle-foreground',
            )}
          >
            <CalendarDays className="size-4 shrink-0 text-primary" aria-hidden="true" />
            <span className="tabular">{value ? shortDate.format(fromIso(value)) : placeholder}</span>
            {value && <span className="sr-only">, {fullDate.format(fromIso(value))}</span>}
          </button>
        </PopoverTrigger>
        {value && !disabled && (
          <button
            type="button"
            onClick={() => onChange('')}
            className="absolute inset-y-0 right-1 my-auto flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label="Effacer la date"
          >
            <X className="size-3.5" />
          </button>
        )}
      </div>

      <PopoverContent
        className="w-[19rem] p-3"
        onOpenAutoFocus={(event) => {
          // À l'ouverture, le focus va sur le jour sélectionné (ou aujourd'hui) plutôt que sur les flèches.
          event.preventDefault();
          focusDay(value || today);
        }}
      >
        <div className="mb-2 flex items-center justify-between">
          <button
            type="button"
            onClick={() => moveFocus(shiftMonth(focused, -1))}
            className="flex size-8 items-center justify-center rounded-md text-primary hover:bg-brand-50"
            aria-label="Mois précédent"
          >
            <ChevronsLeft className="size-4" />
          </button>
          <p className="font-display text-sm font-semibold first-letter:uppercase" aria-live="polite">
            {monthTitle.format(fromIso(month))}
          </p>
          <button
            type="button"
            onClick={() => moveFocus(shiftMonth(focused, 1))}
            className="flex size-8 items-center justify-center rounded-md text-primary hover:bg-brand-50"
            aria-label="Mois suivant"
          >
            <ChevronsRight className="size-4" />
          </button>
        </div>

        <div role="grid" aria-label={monthTitle.format(fromIso(month))} ref={gridRef} onKeyDown={onKeyDown}>
          <div role="row" className="grid grid-cols-7">
            {WEEKDAYS.map((day) => (
              <span
                key={day}
                role="columnheader"
                className="py-1.5 text-center text-xs font-semibold text-primary"
              >
                {day}
              </span>
            ))}
          </div>
          {Array.from({ length: WEEKS_SHOWN }, (_, week) => (
            <div key={week} role="row" className="grid grid-cols-7">
              {days.slice(week * 7, week * 7 + 7).map((iso) => {
                const inMonth = iso.startsWith(month.slice(0, 7));
                const selected = iso === value;
                const isToday = iso === today;
                return (
                  <span
                    key={iso}
                    role="gridcell"
                    aria-selected={selected}
                    className="flex justify-center p-0.5"
                  >
                    <button
                      type="button"
                      data-date={iso}
                      tabIndex={iso === focused ? 0 : -1}
                      onClick={() => select(iso)}
                      aria-label={fullDate.format(fromIso(iso))}
                      aria-current={isToday ? 'date' : undefined}
                      className={cn(
                        'tabular flex size-9 items-center justify-center rounded-md text-sm transition-colors',
                        'focus-visible:shadow-focus focus-visible:outline-none',
                        inMonth
                          ? 'font-medium text-brand-700 hover:bg-brand-50'
                          : 'text-subtle-foreground hover:bg-muted',
                        isToday && !selected && 'border border-primary',
                        selected && 'bg-primary text-primary-foreground hover:bg-primary-hover',
                      )}
                    >
                      {fromIso(iso).getUTCDate()}
                    </button>
                  </span>
                );
              })}
            </div>
          ))}
        </div>

        <div className="mt-2 flex justify-between border-t border-border pt-2">
          <button
            type="button"
            onClick={() => select(today)}
            className="rounded-md px-2 py-1 text-[13px] font-medium text-primary hover:bg-brand-50"
          >
            Aujourd'hui
          </button>
          {value && (
            <button
              type="button"
              onClick={() => {
                onChange('');
                setOpen(false);
              }}
              className="rounded-md px-2 py-1 text-[13px] text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              Effacer
            </button>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
