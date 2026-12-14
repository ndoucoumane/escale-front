import * as React from 'react';
import { Check, ChevronDown, Plus, Search, X } from 'lucide-react';
import { Input, inputBaseClass } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { SHIPPING_LINES } from '../shipping-lines';

interface ShippingLinePickerProps {
  /** Chaîne vide : non renseigné. */
  value: string;
  onChange: (value: string) => void;
  id?: string;
  'aria-invalid'?: true;
  'aria-describedby'?: string;
  disabled?: boolean;
}

/** Comparaison sans casse ni accents. */
const fold = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

const optionClass =
  'flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm hover:bg-muted focus-visible:bg-muted focus-visible:outline-none';

/** Choix d'une compagnie maritime dans la liste, avec recherche ; une autre compagnie peut être saisie. */
export function ShippingLinePicker({ value, onChange, disabled, ...aria }: ShippingLinePickerProps) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState('');
  const typed = query.trim().replace(/\s+/g, ' ');
  const matches = SHIPPING_LINES.filter((line) => fold(line).includes(fold(typed)));
  const exact = SHIPPING_LINES.some((line) => fold(line) === fold(typed));

  const select = (line: string) => {
    onChange(line);
    setOpen(false);
    setQuery('');
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild disabled={disabled}>
        <button
          type="button"
          {...aria}
          className={cn(
            inputBaseClass,
            'items-center justify-between gap-2 text-left',
            !value && 'text-subtle-foreground',
          )}
        >
          <span className="truncate">{value || 'Choisir une compagnie…'}</span>
          <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-(--radix-popover-trigger-width) min-w-72 p-2">
        <Input
          autoFocus
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            // Entrée valide la seule correspondance, ou la saisie libre.
            if (event.key !== 'Enter' || !typed) return;
            event.preventDefault();
            select(matches.length === 1 ? (matches[0] ?? typed) : typed);
          }}
          placeholder="Rechercher une compagnie…"
          aria-label="Rechercher une compagnie maritime"
          leadingIcon={<Search />}
          maxLength={100}
        />
        <div className="mt-2 max-h-72 overflow-y-auto" role="listbox" aria-label="Compagnies maritimes">
          {value && !typed && (
            <button
              type="button"
              onClick={() => select('')}
              className={cn(optionClass, 'text-muted-foreground')}
            >
              <X className="size-4" aria-hidden="true" />
              Non renseigné
            </button>
          )}
          {matches.map((line) => {
            const selected = line === value;
            return (
              <button
                key={line}
                type="button"
                role="option"
                aria-selected={selected}
                onClick={() => select(line)}
                className={optionClass}
              >
                <span className="min-w-0 flex-1 truncate">{line}</span>
                {selected && <Check className="size-4 text-primary" aria-hidden="true" />}
              </button>
            );
          })}
          {typed && !exact && (
            <button type="button" onClick={() => select(typed)} className={cn(optionClass, 'font-medium')}>
              <Plus className="size-4 text-primary" aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate">Utiliser « {typed} »</span>
            </button>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
