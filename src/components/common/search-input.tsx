import * as React from 'react';
import { Search, X } from 'lucide-react';
import { Input, type InputProps } from '@/components/ui/input';
import { useDebouncedValue } from '@/hooks/use-debounced-value';

interface SearchInputProps extends Omit<InputProps, 'value' | 'onChange' | 'leadingIcon' | 'trailing'> {
  value: string;
  /** Appelé après une pause de saisie, pour ne pas solliciter l'API à chaque frappe. */
  onSearch: (value: string) => void;
  debounceMs?: number;
}

export function SearchInput({
  value,
  onSearch,
  debounceMs = 350,
  placeholder = 'Rechercher…',
  ...props
}: SearchInputProps) {
  const [draft, setDraft] = React.useState(value);
  const [syncedValue, setSyncedValue] = React.useState(value);
  const debounced = useDebouncedValue(draft, debounceMs);

  // Valeur modifiée de l'extérieur (réinitialisation des filtres, navigation) : on se resynchronise.
  if (value !== syncedValue) {
    setSyncedValue(value);
    setDraft(value);
  }

  React.useEffect(() => {
    if (debounced !== value) onSearch(debounced.trim());
    // eslint-disable-next-line react-hooks/exhaustive-deps -- seule la valeur temporisée déclenche la recherche
  }, [debounced]);

  return (
    <Input
      type="search"
      role="searchbox"
      value={draft}
      onChange={(event) => setDraft(event.target.value)}
      placeholder={placeholder}
      leadingIcon={<Search />}
      trailing={
        draft && (
          <button
            type="button"
            onClick={() => {
              setDraft('');
              onSearch('');
            }}
            className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label="Effacer la recherche"
          >
            <X className="size-3.5" />
          </button>
        )
      }
      className="[&::-webkit-search-cancel-button]:hidden"
      {...props}
    />
  );
}
