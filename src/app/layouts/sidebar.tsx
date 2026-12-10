import { NavLink } from 'react-router';
import { Logo } from '@/components/common/logo';
import { useAuth } from '@/features/auth/auth-context';
import { paths } from '@/app/router/paths';
import { cn } from '@/lib/utils';
import { navigation } from './navigation';

const itemClass =
  'flex h-10 items-center gap-3 rounded-md px-3 text-[15px] font-medium [&_svg]:size-5 [&_svg]:shrink-0';

/** Contenu de la barre latérale, partagé par la version fixe (desktop) et le tiroir (mobile). */
export function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { can } = useAuth();
  const groups = navigation
    .map((group) => ({ ...group, items: group.items.filter((item) => can(item.requirement)) }))
    .filter((group) => group.items.length > 0);

  return (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <div className="px-5 pt-6 pb-7">
        {/* Version négative : le vert du logo serait illisible sur le fond de marque. */}
        <NavLink
          to={paths.root}
          onClick={onNavigate}
          aria-label="Accueil ESCALE"
          className="block rounded-md"
        >
          <Logo tone="reversed" className="h-auto w-full" />
        </NavLink>
      </div>

      <nav
        aria-label="Navigation principale"
        className="flex-1 scrollbar-thin space-y-6 overflow-y-auto px-3"
      >
        {groups.map((group) => (
          <div key={group.label}>
            <p className="mb-2 px-3 text-xs font-semibold tracking-[0.12em] text-sidebar-muted uppercase">
              {group.label}
            </p>
            <ul className="space-y-0.5">
              {group.items.map(({ label, icon: Icon, to }) => (
                <li key={label}>
                  {to ? (
                    <NavLink
                      to={to}
                      end={to === paths.root}
                      onClick={onNavigate}
                      className={({ isActive }) =>
                        cn(
                          itemClass,
                          'transition-colors',
                          isActive
                            ? 'bg-sidebar-active text-white [&_svg]:text-brand-300'
                            : 'hover:bg-sidebar-active/60 hover:text-white',
                        )
                      }
                    >
                      <Icon aria-hidden="true" />
                      {label}
                    </NavLink>
                  ) : (
                    <span
                      aria-disabled="true"
                      className={cn(itemClass, 'cursor-default text-sidebar-muted/80')}
                    >
                      <Icon aria-hidden="true" />
                      <span className="flex-1">{label}</span>
                      <span className="rounded-full border border-sidebar-border px-1.5 text-[11px] leading-4">
                        Bientôt
                      </span>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-sidebar-border px-5 py-4">
        <span className="mb-2.5 brand-rule" aria-hidden="true" />
        <p className="text-xs leading-relaxed text-sidebar-muted">
          Entreprise Sénégalaise de Conseil et Action Logistique
        </p>
      </div>
    </div>
  );
}
