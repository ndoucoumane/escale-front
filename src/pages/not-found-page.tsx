import { Link } from 'react-router';
import { Compass, Home } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/feedback/empty-state';
import { paths } from '@/app/router/paths';

export function NotFoundPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-4">
      <EmptyState
        icon={<Compass />}
        title="Page introuvable"
        description="La page demandée n'existe pas ou a été déplacée."
        action={
          <Button asChild>
            <Link to={paths.root}>
              <Home />
              Retour à l'accueil
            </Link>
          </Button>
        }
      />
    </main>
  );
}
