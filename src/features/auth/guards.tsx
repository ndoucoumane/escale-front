import { Link, Navigate, Outlet, useLocation } from 'react-router';
import { ShieldAlert } from 'lucide-react';
import { paths } from '@/app/router/paths';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/feedback/empty-state';
import { FullPageLoader } from '@/components/feedback/loading-state';
import { useAuth } from './auth-context';
import type { AccessRequirement } from './permissions';

/** État de navigation transmis à l'écran de connexion. */
export interface LoginLocationState {
  /** Page demandée avant la redirection, rouverte après connexion. */
  from?: string;
}

/**
 * Routes réservées aux utilisateurs connectés ; sinon redirection vers la connexion.
 * Après une déconnexion volontaire, la page quittée n'est pas mémorisée : la connexion suivante
 * (peut-être d'un autre utilisateur) ouvre le tableau de bord.
 */
export function RequireAuth() {
  const { status, signedOut } = useAuth();
  const location = useLocation();

  if (status === 'restoring') return <FullPageLoader />;
  if (status === 'anonymous') {
    const state: LoginLocationState = signedOut
      ? {}
      : { from: location.pathname + location.search + location.hash };
    return <Navigate to={paths.login} replace state={state} />;
  }
  return <Outlet />;
}

/** Routes réservées aux visiteurs (connexion) : un utilisateur connecté retourne à sa page. */
export function GuestOnly() {
  const { status } = useAuth();
  const location = useLocation();

  if (status === 'restoring') return <FullPageLoader />;
  if (status === 'authenticated') {
    const from = (location.state as LoginLocationState | null)?.from;
    return <Navigate to={from && from !== paths.login ? from : paths.root} replace />;
  }
  return <Outlet />;
}

/** Écran affiché à la place d'une page dont l'utilisateur n'a pas les permissions. */
export function RequirePermission({ requirement }: { requirement: AccessRequirement }) {
  const { can } = useAuth();
  if (can(requirement)) return <Outlet />;
  return (
    <EmptyState
      className="py-20"
      icon={<ShieldAlert />}
      title="Accès restreint"
      description="Vous n'avez pas les droits nécessaires pour consulter cette page. Contactez votre administrateur si besoin."
      action={
        <Button asChild variant="outline">
          <Link to={paths.root}>Retour à l'accueil</Link>
        </Button>
      }
    />
  );
}
/*  */