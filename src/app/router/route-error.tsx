import { isRouteErrorResponse, Link, useRouteError } from 'react-router';
import { AlertTriangle, Home } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Logo } from '@/components/common/logo';
import { paths } from './paths';

/** Erreur de rendu ou de chargement d'une route : jamais de trace technique affichée à l'utilisateur. */
export function RouteError() {
  const error = useRouteError();
  const notFound = isRouteErrorResponse(error) && error.status === 404;
  if (!notFound) console.error(error);

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-8 bg-background px-4 text-center">
      <Logo className="h-14" />
      <div className="max-w-md space-y-2">
        <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-xl bg-warning-soft text-warning">
          <AlertTriangle className="size-5" />
        </div>
        <h1 className="text-xl font-semibold">{notFound ? 'Page introuvable' : 'Une erreur est survenue'}</h1>
        <p className="text-sm text-muted-foreground">
          {notFound
            ? "La page demandée n'existe pas ou a été déplacée."
            : "L'affichage de cette page a échoué. Rechargez la page ; si le problème persiste, contactez le support."}
        </p>
      </div>
      <div className="flex gap-2">
        {!notFound && (
          <Button variant="outline" onClick={() => window.location.reload()}>
            Recharger
          </Button>
        )}
        <Button asChild>
          <Link to={paths.root}>
            <Home />
            Retour à l'accueil
          </Link>
        </Button>
      </div>
    </main>
  );
}
