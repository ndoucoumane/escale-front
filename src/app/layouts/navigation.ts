import type { LucideIcon } from 'lucide-react';
import { Building2, Container, FolderKanban, LayoutDashboard, ShieldCheck, Users } from 'lucide-react';
import { Permissions, type AccessRequirement } from '@/features/auth/permissions';
import { paths } from '@/app/router/paths';

export interface NavItem {
  label: string;
  icon: LucideIcon;
  /** Absent : module annoncé mais pas encore livré (affiché comme « Bientôt », non cliquable). */
  to?: string;
  /** Masqué si l'utilisateur ne satisfait pas l'exigence. */
  requirement?: AccessRequirement;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

/** Navigation principale. Seuls les modules exposés par l'API y figurent. */
export const navigation: NavGroup[] = [
  {
    label: 'Pilotage',
    items: [{ label: 'Tableau de bord', icon: LayoutDashboard, to: paths.root }],
  },
  {
    label: 'Opérations',
    items: [
      {
        label: 'Dossiers de transit',
        icon: FolderKanban,
        to: paths.dossiers,
        requirement: { allOf: [Permissions.TRANSIT_DOSSIER_READ] },
      },
      {
        label: 'Conteneurs',
        icon: Container,
        to: paths.containers,
        requirement: { allOf: [Permissions.TRANSIT_DOSSIER_READ] },
      },
      {
        label: 'Clients',
        icon: Building2,
        to: paths.clients,
        requirement: { allOf: [Permissions.CLIENT_READ] },
      },
    ],
  },
  {
    label: 'Administration',
    items: [
      {
        label: 'Utilisateurs',
        icon: Users,
        to: paths.users,
        requirement: { allOf: [Permissions.USER_READ] },
      },
      {
        label: 'Rôles et permissions',
        icon: ShieldCheck,
        to: paths.roles,
        requirement: { allOf: [Permissions.ROLE_READ] },
      },
    ],
  },
];
