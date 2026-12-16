import * as React from 'react';
import { Link, Outlet } from 'react-router';
import { ChevronDown, KeyRound, LogOut, Menu, UserRound } from 'lucide-react';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { useAuth, useCurrentUser } from '@/features/auth/auth-context';
import { paths } from '@/app/router/paths';
import { cn } from '@/lib/utils';
import { FreeTimeNotifier } from '@/features/transit/components/free-time-notifier';
import { GlobalSearch } from '@/features/transit/components/global-search';
import { Permissions } from '@/features/auth/permissions';
import { Breadcrumb } from './breadcrumb';
import { SidebarContent } from './sidebar';

function UserMenu() {
  const { logout } = useAuth();
  const user = useCurrentUser();
  const fullName = `${user.firstName} ${user.lastName}`;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="h-10 gap-2.5 px-2">
          <Avatar name={fullName} size="sm" />
          <span className="hidden max-w-48 truncate text-[13px] sm:inline">{fullName}</span>
          <ChevronDown className="text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuLabel className="truncate tracking-normal normal-case">{user.email}</DropdownMenuLabel>
        <DropdownMenuItem asChild>
          <Link to={paths.profile}>
            <UserRound />
            Mon profil
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to={paths.changePassword}>
            <KeyRound />
            Changer le mot de passe
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem destructive onSelect={() => void logout()}>
          <LogOut />
          Se déconnecter
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

const SIDEBAR_STORAGE_KEY = 'escale.sidebar.collapsed';

/** Barre latérale pliée ou dépliée, mémorisée dans le navigateur (simple confort, sans garantie). */
function useSidebarCollapsed() {
  const [collapsed, setCollapsed] = React.useState(() => {
    try {
      return localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const update = React.useCallback((next: boolean) => {
    setCollapsed(next);
    try {
      localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
    } catch {
      // Stockage indisponible (navigation privée) : la préférence vaut pour la session.
    }
  }, []);
  return [collapsed, update] as const;
}

/** Cadre des pages connectées : barre latérale (tiroir sur mobile), en-tête avec fil d'Ariane. */
export function AppShell() {
  const [menuOpen, setMenuOpen] = React.useState(false);
  const [collapsed, setCollapsed] = useSidebarCollapsed();
  const { can } = useAuth();

  return (
    <div
      className={cn(
        'min-h-dvh bg-background transition-[padding] duration-300',
        collapsed ? 'lg:pl-[88px]' : 'lg:pl-72',
      )}
    >
      {can({ allOf: [Permissions.TRANSIT_DOSSIER_READ] }) && <FreeTimeNotifier />}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 hidden transition-[width] duration-300 lg:block',
          collapsed ? 'w-[88px]' : 'w-72',
        )}
      >
        <SidebarContent collapsed={collapsed} onToggle={() => setCollapsed(!collapsed)} />
      </aside>

      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent side="left" className="w-72 border-r-0 bg-sidebar" hideClose>
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SheetDescription className="sr-only">Modules de l'espace ESCALE</SheetDescription>
          <SidebarContent onNavigate={() => setMenuOpen(false)} />
        </SheetContent>
      </Sheet>

      <header className="sticky top-0 z-30 border-b border-border bg-surface">
        <div className="flex h-16 items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              className="-ml-2 lg:hidden"
              aria-label="Ouvrir la navigation"
              onClick={() => setMenuOpen(true)}
            >
              <Menu />
            </Button>
            <Breadcrumb />
          </div>
          <div className="flex flex-1 items-center justify-end gap-3">
            {can({ allOf: [Permissions.TRANSIT_DOSSIER_READ] }) && (
              <div className="hidden w-full max-w-sm md:block">
                <GlobalSearch />
              </div>
            )}
            <UserMenu />
          </div>
        </div>
      </header>

      <main className="px-4 py-8 sm:px-6 lg:px-8 2xl:px-12">
        <Outlet />
      </main>
    </div>
  );
}
