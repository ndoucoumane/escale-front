import * as React from 'react';
import { render } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router';
import { TooltipProvider } from '@/components/ui/tooltip';
import { AuthContext, type AuthContextValue } from '@/features/auth/auth-context';
import { satisfies } from '@/features/auth/permissions';
import type { CurrentUser } from '@/features/auth/types';

export const envelope = <T,>(data: T) => ({
  success: true,
  message: null,
  data,
  timestamp: '2026-12-10T08:00:00Z',
});

export const pageOf = <T,>(content: T[], totalElements = content.length) =>
  envelope({ content, page: 0, size: 20, totalElements, totalPages: 1, first: true, last: true });

export const problem = (status: number, errorCode: string, detail: string) => ({
  status,
  errorCode,
  detail,
  title: 'x',
});

export const testUser: CurrentUser = {
  id: '00000000-0000-4000-8000-000000000001',
  email: 'admin@escale.sn',
  firstName: 'Awa',
  lastName: 'Diop',
  phone: null,
  roles: [{ code: 'ADMIN', name: 'Administrateur' }],
  permissions: [],
  lastLoginAt: null,
  passwordChangedAt: null,
};

interface RenderAppOptions {
  permissions: string[];
  /** Routes de la page testée ; `path` et `initialPath` déterminent l'URL de départ. */
  routes: RouteObject[];
  initialPath: string;
}

/** Rend des routes dans une session simulée (sans appel à /auth), avec un QueryClient isolé. */
export function renderApp({ permissions, routes, initialPath }: RenderAppOptions) {
  const granted = new Set(permissions);
  const auth: AuthContextValue = {
    status: 'authenticated',
    user: { ...testUser, permissions },
    sessionEndedReason: null,
    signedOut: false,
    permissions: granted,
    login: async () => {},
    logout: async () => {},
    can: (requirement) => satisfies(granted, requirement),
  };
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter(routes, { initialEntries: [initialPath] });
  const view = render(
    <QueryClientProvider client={queryClient}>
      <AuthContext.Provider value={auth}>
        <TooltipProvider>
          <RouterProvider router={router} />
        </TooltipProvider>
      </AuthContext.Provider>
    </QueryClientProvider>,
  );
  return { ...view, router };
}

export const ALL_IDENTITY_PERMISSIONS = [
  'USER_READ',
  'USER_CREATE',
  'USER_UPDATE',
  'USER_ACTIVATION',
  'USER_RESET_PASSWORD',
  'USER_ASSIGN_ROLES',
  'ROLE_READ',
  'ROLE_MANAGE',
];

export function Placeholder({ text }: { text: string }): React.ReactElement {
  return <p>{text}</p>;
}
