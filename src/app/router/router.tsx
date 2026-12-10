import { createBrowserRouter, type RouteObject } from 'react-router';
import { AppShell } from '@/app/layouts/app-shell';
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
              // LOT FRONT 3 : l'accueil deviendra le tableau de bord.
              { index: true, lazy: async () => ({ Component: (await import('@/pages/home-page')).default }) },
              {
                path: paths.changePassword,
                lazy: async () => ({
                  Component: (await import('@/features/auth/pages/change-password-page')).default,
                }),
              },
            ],
          },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
