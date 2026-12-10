import { createBrowserRouter, type RouteObject } from 'react-router';
import { AppShell } from '@/app/layouts/app-shell';
import type { RouteHandle } from '@/app/layouts/breadcrumb';
import { GuestOnly, RequireAuth } from '@/features/auth/guards';
import { env } from '@/lib/env';
import { NotFoundPage } from '@/pages/not-found-page';
import { paths } from './paths';
import { RouteError } from './route-error';

/** Catalogue du design system : uniquement en développement (absent du build de production). */
const devRoutes: RouteObject[] = env.isDev
  ? [
      {
        path: paths.designSystem,
        lazy: async () => ({ Component: (await import('@/pages/design-system/design-system-page')).default }),
      },
    ]
  : [];

export const router = createBrowserRouter([
  {
    path: paths.root,
    errorElement: <RouteError />,
    children: [
      ...devRoutes,
      {
        element: <GuestOnly />,
        children: [
          {
            path: paths.login,
            lazy: async () => ({ Component: (await import('@/features/auth/pages/login-page')).default }),
          },
        ],
      },
      {
        element: <RequireAuth />,
        children: [
          {
            element: <AppShell />,
            children: [
              {
                index: true,
                handle: { crumb: 'Tableau de bord' } satisfies RouteHandle,
                lazy: async () => ({
                  Component: (await import('@/features/dashboard/dashboard-page')).default,
                }),
              },
              {
                path: paths.profile,
                handle: { crumb: 'Mon compte' } satisfies RouteHandle,
                children: [
                  {
                    index: true,
                    lazy: async () => ({ Component: (await import('@/pages/profile-page')).default }),
                  },
                  {
                    path: paths.changePassword,
                    handle: { crumb: 'Mot de passe' } satisfies RouteHandle,
                    lazy: async () => ({
                      Component: (await import('@/features/auth/pages/change-password-page')).default,
                    }),
                  },
                ],
              },
            ],
          },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
