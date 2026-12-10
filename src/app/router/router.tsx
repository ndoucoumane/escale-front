import { createBrowserRouter, type RouteObject } from 'react-router';
import { AppShell } from '@/app/layouts/app-shell';
import type { RouteHandle } from '@/app/layouts/breadcrumb';
import { GuestOnly, RequireAuth, RequirePermission } from '@/features/auth/guards';
import { Permissions } from '@/features/auth/permissions';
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
              {
                path: paths.users,
                handle: { crumb: 'Utilisateurs' } satisfies RouteHandle,
                element: <RequirePermission requirement={{ allOf: [Permissions.USER_READ] }} />,
                children: [
                  {
                    index: true,
                    lazy: async () => ({
                      Component: (await import('@/features/users/pages/users-list-page')).default,
                    }),
                  },
                  {
                    path: paths.userCreate,
                    handle: { crumb: 'Nouvel utilisateur' } satisfies RouteHandle,
                    element: <RequirePermission requirement={{ allOf: [Permissions.USER_CREATE] }} />,
                    children: [
                      {
                        index: true,
                        lazy: async () => ({
                          Component: (await import('@/features/users/pages/user-create-page')).default,
                        }),
                      },
                    ],
                  },
                  {
                    path: paths.userDetail,
                    handle: { crumb: 'Fiche utilisateur' } satisfies RouteHandle,
                    lazy: async () => ({
                      Component: (await import('@/features/users/pages/user-detail-page')).default,
                    }),
                  },
                ],
              },
              {
                path: paths.dossiers,
                handle: { crumb: 'Dossiers de transit' } satisfies RouteHandle,
                element: <RequirePermission requirement={{ allOf: [Permissions.TRANSIT_DOSSIER_READ] }} />,
                children: [
                  {
                    index: true,
                    lazy: async () => ({
                      Component: (await import('@/features/transit/pages/dossiers-list-page')).default,
                    }),
                  },
                  {
                    path: paths.dossierCreate,
                    handle: { crumb: 'Nouveau dossier' } satisfies RouteHandle,
                    element: (
                      <RequirePermission requirement={{ allOf: [Permissions.TRANSIT_DOSSIER_CREATE] }} />
                    ),
                    children: [
                      {
                        index: true,
                        lazy: async () => ({
                          Component: (await import('@/features/transit/pages/dossier-create-page')).default,
                        }),
                      },
                    ],
                  },
                  {
                    path: paths.dossierDetail,
                    handle: { crumb: 'Fiche dossier' } satisfies RouteHandle,
                    children: [
                      {
                        index: true,
                        lazy: async () => ({
                          Component: (await import('@/features/transit/pages/dossier-detail-page')).default,
                        }),
                      },
                      {
                        path: paths.dossierEdit,
                        handle: { crumb: 'Modification' } satisfies RouteHandle,
                        element: (
                          <RequirePermission requirement={{ allOf: [Permissions.TRANSIT_DOSSIER_UPDATE] }} />
                        ),
                        children: [
                          {
                            index: true,
                            lazy: async () => ({
                              Component: (await import('@/features/transit/pages/dossier-edit-page')).default,
                            }),
                          },
                        ],
                      },
                    ],
                  },
                ],
              },
              {
                path: paths.containers,
                handle: { crumb: 'Conteneurs' } satisfies RouteHandle,
                element: <RequirePermission requirement={{ allOf: [Permissions.TRANSIT_DOSSIER_READ] }} />,
                children: [
                  {
                    index: true,
                    lazy: async () => ({
                      Component: (await import('@/features/transit/pages/containers-page')).default,
                    }),
                  },
                  {
                    path: paths.containerDetail,
                    handle: { crumb: 'Fiche conteneur' } satisfies RouteHandle,
                    lazy: async () => ({
                      Component: (await import('@/features/transit/pages/container-detail-page')).default,
                    }),
                  },
                ],
              },
              {
                path: paths.clients,
                handle: { crumb: 'Clients' } satisfies RouteHandle,
                element: <RequirePermission requirement={{ allOf: [Permissions.CLIENT_READ] }} />,
                children: [
                  {
                    index: true,
                    lazy: async () => ({
                      Component: (await import('@/features/clients/pages/clients-list-page')).default,
                    }),
                  },
                  {
                    path: paths.clientCreate,
                    handle: { crumb: 'Nouveau client' } satisfies RouteHandle,
                    element: <RequirePermission requirement={{ allOf: [Permissions.CLIENT_CREATE] }} />,
                    children: [
                      {
                        index: true,
                        lazy: async () => ({
                          Component: (await import('@/features/clients/pages/client-create-page')).default,
                        }),
                      },
                    ],
                  },
                  {
                    path: paths.clientDetail,
                    handle: { crumb: 'Fiche client' } satisfies RouteHandle,
                    children: [
                      {
                        index: true,
                        lazy: async () => ({
                          Component: (await import('@/features/clients/pages/client-detail-page')).default,
                        }),
                      },
                      {
                        path: paths.clientEdit,
                        handle: { crumb: 'Modification' } satisfies RouteHandle,
                        element: <RequirePermission requirement={{ allOf: [Permissions.CLIENT_UPDATE] }} />,
                        children: [
                          {
                            index: true,
                            lazy: async () => ({
                              Component: (await import('@/features/clients/pages/client-edit-page')).default,
                            }),
                          },
                        ],
                      },
                    ],
                  },
                ],
              },
              {
                path: paths.roles,
                handle: { crumb: 'Rôles et permissions' } satisfies RouteHandle,
                element: <RequirePermission requirement={{ allOf: [Permissions.ROLE_READ] }} />,
                children: [
                  {
                    index: true,
                    lazy: async () => ({
                      Component: (await import('@/features/roles/pages/roles-list-page')).default,
                    }),
                  },
                  {
                    path: paths.roleCreate,
                    handle: { crumb: 'Nouveau rôle' } satisfies RouteHandle,
                    element: <RequirePermission requirement={{ allOf: [Permissions.ROLE_MANAGE] }} />,
                    children: [
                      {
                        index: true,
                        lazy: async () => ({
                          Component: (await import('@/features/roles/pages/role-form-page')).default,
                        }),
                      },
                    ],
                  },
                  {
                    path: paths.roleDetail,
                    handle: { crumb: 'Détail du rôle' } satisfies RouteHandle,
                    lazy: async () => ({
                      Component: (await import('@/features/roles/pages/role-form-page')).default,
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
