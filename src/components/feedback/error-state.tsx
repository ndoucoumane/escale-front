import { AlertTriangle, Lock, RefreshCw, SearchX, WifiOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toApiError } from '@/lib/api';
import { EmptyState } from './empty-state';

interface ErrorStateProps {
  error: unknown;
  onRetry?: () => void;
  className?: string;
}

/** Restitue une erreur d'API de façon compréhensible, selon sa nature (droits, absence, réseau…). */
export function ErrorState({ error, onRetry, className }: ErrorStateProps) {
  const apiError = toApiError(error);

  if (apiError.isForbidden) {
    return (
      <EmptyState
        className={className}
        icon={<Lock />}
        title="Accès non autorisé"
        description="Vous ne disposez pas des droits nécessaires pour consulter ces informations. Contactez votre administrateur si besoin."
      />
    );
  }

  if (apiError.isNotFound) {
    return (
      <EmptyState
        className={className}
        icon={<SearchX />}
        title="Élément introuvable"
        description={apiError.message}
      />
    );
  }

  return (
    <EmptyState
      className={className}
      icon={apiError.isNetworkError ? <WifiOff /> : <AlertTriangle />}
      title={apiError.isNetworkError ? 'Connexion impossible' : 'Impossible de charger les données'}
      description={
        <>
          {apiError.message}
          {apiError.requestId && (
            <span className="mt-2 block font-mono text-[11px] text-subtle-foreground">
              Référence : {apiError.requestId}
            </span>
          )}
        </>
      }
      action={
        onRetry && (
          <Button variant="outline" onClick={onRetry}>
            <RefreshCw />
            Réessayer
          </Button>
        )
      }
    />
  );
}
