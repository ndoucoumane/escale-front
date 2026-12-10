import * as React from 'react';
import { useNavigate } from 'react-router';
import { Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { dossierPath, paths } from '@/app/router/paths';
import { dossierApi } from '../api';

/**
 * Recherche de l'en-tête : un numéro de dossier exact ouvre directement la fiche ; sinon la liste
 * des dossiers est filtrée sur ce fragment de numéro.
 */
export function GlobalSearch() {
  const navigate = useNavigate();
  const [value, setValue] = React.useState('');
  const [pending, setPending] = React.useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const query = value.trim();
    if (!query) return;
    setPending(true);
    try {
      const dossier = await dossierApi.getByNumber(query.toUpperCase());
      navigate(dossierPath(dossier.id));
    } catch {
      navigate(`${paths.dossiers}?${new URLSearchParams({ q: query })}`);
    } finally {
      setPending(false);
      setValue('');
    }
  };

  return (
    <form role="search" onSubmit={(event) => void submit(event)} className="w-full max-w-sm">
      <Input
        type="search"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder="N° de dossier…"
        aria-label="Rechercher un dossier par numéro"
        leadingIcon={<Search />}
        disabled={pending}
        className="h-9 bg-muted/60 [&::-webkit-search-cancel-button]:hidden"
      />
    </form>
  );
}
