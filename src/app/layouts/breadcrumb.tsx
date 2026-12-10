import { Link, useMatches } from 'react-router';
import { ChevronRight } from 'lucide-react';

/** Métadonnées de route lues par le fil d'Ariane (`handle` de React Router). */
export interface RouteHandle {
  crumb?: string;
}

/** Fil d'Ariane construit à partir des routes actives qui déclarent un `crumb`. */
export function Breadcrumb() {
  const crumbs = useMatches().flatMap((match) => {
    const crumb = (match.handle as RouteHandle | undefined)?.crumb;
    return crumb ? [{ label: crumb, to: match.pathname }] : [];
  });
  if (crumbs.length === 0) return null;

  return (
    <nav aria-label="Fil d'Ariane" className="min-w-0">
      <ol className="flex items-center gap-1.5 text-[13px]">
        {crumbs.map((crumb, index) => {
          const last = index === crumbs.length - 1;
          return (
            <li key={crumb.to} className="flex min-w-0 items-center gap-1.5">
              {index > 0 && (
                <ChevronRight className="size-3.5 shrink-0 text-subtle-foreground" aria-hidden="true" />
              )}
              {last ? (
                <span aria-current="page" className="truncate font-medium text-foreground">
                  {crumb.label}
                </span>
              ) : (
                <Link to={crumb.to} className="truncate text-muted-foreground hover:text-foreground">
                  {crumb.label}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
