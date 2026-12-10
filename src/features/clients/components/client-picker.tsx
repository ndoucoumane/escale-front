import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Check, ChevronDown, Search } from 'lucide-react';
import { Spinner } from '@/components/feedback/spinner';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { inputBaseClass } from '@/components/ui/input';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { cn } from '@/lib/utils';
import { clientApi, clientKeys } from '../api';
import type { ClientSummary } from '../types';

const RESULTS_SHOWN = 8;

interface ClientPickerProps {
  value: ClientSummary | null;
  onChange: (client: ClientSummary) => void;
  id?: string;
  'aria-invalid'?: true;
  'aria-describedby'?: string;
  disabled?: boolean;
}

/** Choix d'un client actif par recherche (code, raison sociale, NINEA, NIF, e-mail). */
export function ClientPicker({ value, onChange, disabled, ...aria }: ClientPickerProps) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState('');
  const debounced = useDebouncedValue(query.trim(), 250);
  const params = { q: debounced || undefined, status: 'ACTIVE' as const };
  const page = { size: RESULTS_SHOWN, sort: { field: 'companyName', direction: 'asc' } } as const;
  const results = useQuery({
    queryKey: clientKeys.list(params, page),
    queryFn: () => clientApi.search(params, page),
    enabled: open,
  });

  const select = (client: ClientSummary) => {
    onChange(client);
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
          <span className="truncate">
            {value ? (
              <>
                {value.companyName}{' '}
                <span className="font-mono text-xs text-muted-foreground">{value.code}</span>
              </>
            ) : (
              'Rechercher un client…'
            )}
          </span>
          <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-(--radix-popover-trigger-width) min-w-72 p-2">
        <Input
          autoFocus
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Code, raison sociale, NINEA…"
          aria-label="Rechercher un client"
          leadingIcon={<Search />}
        />
        <div className="mt-2 max-h-72 overflow-y-auto" role="listbox" aria-label="Clients actifs">
          {results.isPending ? (
            <div className="flex justify-center py-6">
              <Spinner />
            </div>
          ) : results.error ? (
            <p className="px-3 py-4 text-[13px] text-danger">{results.error.message}</p>
          ) : results.data?.content.length === 0 ? (
            <p className="px-3 py-4 text-[13px] text-muted-foreground">
              Aucun client actif ne correspond. Un client inactif ne peut pas recevoir de dossier.
            </p>
          ) : (
            results.data?.content.map((client) => {
              const selected = client.id === value?.id;
              return (
                <button
                  key={client.id}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => select(client)}
                  className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{client.companyName}</span>
                    <span className="font-mono text-xs text-muted-foreground">{client.code}</span>
                  </span>
                  {selected && <Check className="size-4 text-primary" aria-hidden="true" />}
                </button>
              );
            })
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
