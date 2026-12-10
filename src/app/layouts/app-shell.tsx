import { Link, Outlet } from 'react-router';
import { ChevronDown, KeyRound, LogOut } from 'lucide-react';
import { Logo } from '@/components/common/logo';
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
import { useAuth, useCurrentUser } from '@/features/auth/auth-context';
import { paths } from '@/app/router/paths';

/**
 * Cadre des pages connectées. Version minimale : la sidebar filtrée par permissions,
 * le fil d'Ariane et la recherche arrivent avec le lot FRONT 3.
 */
export function AppShell() {
  const { logout } = useAuth();
  const user = useCurrentUser();
  const fullName = `${user.firstName} ${user.lastName}`;

  return (
    <div className="min-h-dvh bg-background">
      <header className="sticky top-0 z-30 border-b border-border bg-surface">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link to={paths.root} aria-label="Accueil ESCALE">
            <Logo className="h-9" />
          </Link>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="h-10 gap-2.5 px-2">
                <Avatar name={fullName} size="sm" />
                <span className="hidden max-w-48 truncate text-[13px] sm:inline">{fullName}</span>
                <ChevronDown className="text-muted-foreground" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuLabel className="truncate tracking-normal normal-case">
                {user.email}
              </DropdownMenuLabel>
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
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <Outlet />
      </main>
    </div>
  );
}
