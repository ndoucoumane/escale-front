import { createBrowserRouter, Navigate, type RouteObject } from 'react-router';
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
      // LOT FRONT 2 : l'accueil redirigera vers la connexion ou l'espace de travail selon la session.
      { index: true, element: env.isDev ? <Navigate to={paths.designSystem} replace /> : <NotFoundPage /> },
      ...devRoutes,
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
