import * as React from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { refreshAccessToken, sessionEvents, tokenStore, type ApiError } from '@/lib/api';
import { authApi } from './api';
import { AuthContext, type AuthContextValue, type AuthStatus } from './auth-context';
import { satisfies } from './permissions';
import type { CurrentUser, LoginRequest } from './types';

interface AuthState {
  status: AuthStatus;
  user: CurrentUser | null;
  sessionEndedReason: ApiError | null;
  signedOut: boolean;
}

/**
 * Session de l'utilisateur. Au démarrage, la session est restaurée via le cookie de rafraîchissement
 * (`POST /auth/refresh` puis `GET /auth/me`) ; le jeton d'accès ne vit qu'en mémoire.
 */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const [state, setState] = React.useState<AuthState>({
    status: 'restoring',
    user: null,
    sessionEndedReason: null,
    signedOut: false,
  });

  React.useEffect(() => {
    let active = true;
    // Les appels concurrents (StrictMode) partagent le même rafraîchissement sérialisé.
    refreshAccessToken()
      .then(() => authApi.me())
      .then((user) => {
        if (active) setState({ status: 'authenticated', user, sessionEndedReason: null, signedOut: false });
      })
      .catch(() => {
        // Pas de session valide : cas normal d'un premier accès, aucun message à afficher.
        tokenStore.clear();
        if (active) setState({ status: 'anonymous', user: null, sessionEndedReason: null, signedOut: false });
      });
    return () => {
      active = false;
    };
  }, []);

  React.useEffect(
    () =>
      sessionEvents.onSessionEnded((reason) => {
        queryClient.clear();
        setState((current) =>
          current.status === 'authenticated'
            ? { status: 'anonymous', user: null, sessionEndedReason: reason, signedOut: false }
            : current,
        );
      }),
    [queryClient],
  );

  const login = React.useCallback(async (credentials: LoginRequest) => {
    const { accessToken } = await authApi.login(credentials);
    tokenStore.set(accessToken);
    try {
      const user = await authApi.me();
      setState({ status: 'authenticated', user, sessionEndedReason: null, signedOut: false });
    } catch (error) {
      tokenStore.clear();
      throw error;
    }
  }, []);

  const logout = React.useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // Déconnexion idempotente côté serveur : on ferme la session locale quoi qu'il arrive.
    } finally {
      tokenStore.clear();
      queryClient.clear();
      setState({ status: 'anonymous', user: null, sessionEndedReason: null, signedOut: true });
    }
  }, [queryClient]);

  const permissions = React.useMemo(() => new Set(state.user?.permissions ?? []), [state.user]);

  const value = React.useMemo<AuthContextValue>(
    () => ({
      ...state,
      permissions,
      login,
      logout,
      can: (requirement) => satisfies(permissions, requirement),
    }),
    [state, login, logout, permissions],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
