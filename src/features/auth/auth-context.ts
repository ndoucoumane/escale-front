import * as React from 'react';
import type { ApiError } from '@/lib/api';
import type { AccessRequirement } from './permissions';
import type { CurrentUser, LoginRequest } from './types';

/** `restoring` : restauration de la session au démarrage (cookie de rafraîchissement). */
export type AuthStatus = 'restoring' | 'authenticated' | 'anonymous';

export interface AuthContextValue {
  status: AuthStatus;
  user: CurrentUser | null;
  /** Raison de la dernière fin de session subie (expirée, révoquée), affichée sur l'écran de connexion. */
  sessionEndedReason: ApiError | null;
  /** Vrai après une déconnexion volontaire : la page quittée n'est pas rouverte à la connexion suivante. */
  signedOut: boolean;
  login: (credentials: LoginRequest) => Promise<void>;
  logout: () => Promise<void>;
  /** Permissions effectives de l'utilisateur connecté (vide sans session). */
  permissions: ReadonlySet<string>;
  /** Vrai si l'utilisateur satisfait l'exigence ; l'API reste seule juge des droits. */
  can: (requirement: AccessRequirement | undefined) => boolean;
}

export const AuthContext = React.createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const context = React.useContext(AuthContext);
  if (!context) throw new Error('useAuth doit être utilisé dans <AuthProvider>.');
  return context;
}

/** Utilisateur connecté, pour les écrans placés derrière <RequireAuth>. */
export function useCurrentUser(): CurrentUser {
  const { user } = useAuth();
  if (!user) throw new Error('useCurrentUser exige une session ouverte (<RequireAuth>).');
  return user;
}
