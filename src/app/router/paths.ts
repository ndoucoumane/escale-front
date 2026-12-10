/** Chemins de l'application, centralisés pour éviter les chaînes dispersées dans les composants. */
export const paths = {
  root: '/',
  login: '/connexion',
  profile: '/compte',
  changePassword: '/compte/mot-de-passe',
  users: '/utilisateurs',
  userCreate: '/utilisateurs/nouveau',
  userDetail: '/utilisateurs/:userId',
  dossiers: '/dossiers',
  dossierCreate: '/dossiers/nouveau',
  dossierDetail: '/dossiers/:dossierId',
  dossierEdit: '/dossiers/:dossierId/modifier',
  containers: '/conteneurs',
  containerDetail: '/conteneurs/:containerId',
  clients: '/clients',
  clientCreate: '/clients/nouveau',
  clientDetail: '/clients/:clientId',
  clientEdit: '/clients/:clientId/modifier',
  roles: '/roles',
  roleCreate: '/roles/nouveau',
  roleDetail: '/roles/:roleId',
  designSystem: '/design-system',
} as const;

export const userPath = (id: string) => `${paths.users}/${id}`;
export const rolePath = (id: string) => `${paths.roles}/${id}`;
export const clientPath = (id: string) => `${paths.clients}/${id}`;
export const clientEditPath = (id: string) => `${paths.clients}/${id}/modifier`;
export const dossierPath = (id: string) => `${paths.dossiers}/${id}`;
export const dossierEditPath = (id: string) => `${paths.dossiers}/${id}/modifier`;
export const containerPath = (id: string) => `${paths.containers}/${id}`;
