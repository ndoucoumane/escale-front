import { NavLink } from 'react-router';
import { ListIndentDecrease, ListIndentIncrease } from 'lucide-react';
import { Logo } from '@/components/common/logo';
import { Tooltip } from '@/components/ui/tooltip';
import { useAuth } from '@/features/auth/auth-context';
import { paths } from '@/app/router/paths';
import { cn } from '@/lib/utils';
import { navigation } from './navigation';

/** Trait fin des icônes, plus léger que le trait par défaut de lucide (2). */
const ICON_STROKE = 1.5;

const itemClass =
  'flex h-10 items-center gap-3 rounded-md px-3 text-[15px] font-normal [&_svg]:size-5 [&_svg]:shrink-0';
/** Version pliée : icône seule dans une tuile carrée centrée ; le libellé reste lu par les lecteurs d'écran. */
const collapsedItemClass =
  'flex size-12 items-center justify-center rounded-xl [&_svg]:size-[22px] [&_svg]:shrink-0';
/** Écart unique entre toutes les tuiles (au sein d'un groupe comme d'un groupe à l'autre) : rythme régulier. */
const collapsedStack = 'flex flex-col items-center gap-5';

interface SidebarContentProps {
  onNavigate?: () => void;
  /** Version réduite (desktop) : icônes seules, libellés en infobulle. */
  collapsed?: boolean;
  /** Affiche le bouton de pliage en bas de la barre (desktop uniquement). */
  onToggle?: () => void;
}

/** Contenu de la barre latérale, partagé par la version fixe (desktop) et le tiroir (mobile). */
export function SidebarContent({ onNavigate, collapsed = false, onToggle }: SidebarContentProps) {
  const { can } = useAuth();
  const groups = navigation
    .map((group) => ({ ...group, items: group.items.filter((item) => can(item.requirement)) }))
    .filter((group) => group.items.length > 0);
  const ToggleIcon = collapsed ? ListIndentIncrease : ListIndentDecrease;

  return (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <div className={cn('pt-6', collapsed ? 'flex justify-center px-2 pb-6' : 'px-5 pb-7')}>
        {/* Version négative : le vert du logo serait illisible sur le fond de marque. */}
        <NavLink
          to={paths.root}
          onClick={onNavigate}
          aria-label="Accueil ESCALE"
          className="block rounded-md"
        >
          {collapsed ? (
            // L'emblème n'existe qu'en vert : posé sur une pastille blanche pour rester lisible.
            <span className="grid size-11 place-items-center rounded-xl bg-white">
              <Logo variant="mark" className="h-8" />
            </span>
          ) : (
            <Logo tone="reversed" className="h-auto w-44" />
          )}
        </NavLink>
      </div>

      <nav
        aria-label="Navigation principale"
        className={cn(
          'flex-1 scrollbar-thin overflow-x-hidden overflow-y-auto',
          collapsed ? cn(collapsedStack, 'px-2 pt-1 pb-4') : 'space-y-6 px-3',
        )}
      >
        {groups.map((group) => (
          <div key={group.label}>
            {!collapsed && (
              <p className="mb-2 px-3 text-xs font-normal tracking-[0.12em] text-sidebar-muted uppercase">
                {group.label}
              </p>
            )}
            <ul className={collapsed ? collapsedStack : 'space-y-0.5'}>
              {group.items.map(({ label, icon: Icon, to }) => (
                <li key={label}>
                  <Tooltip content={to ? label : `${label} (bientôt)`} side="right" disabled={!collapsed}>
                    {to ? (
                      <NavLink
                        to={to}
                        end={to === paths.root}
                        onClick={onNavigate}
                        className={({ isActive }) =>
                          cn(
                            collapsed ? collapsedItemClass : itemClass,
                            'transition-colors',
                            isActive
                              ? 'bg-sidebar-active text-white [&_svg]:text-brand-300'
                              : 'hover:bg-sidebar-active/60 hover:text-white',
                          )
                        }
                      >
                        <Icon aria-hidden="true" strokeWidth={ICON_STROKE} />
                        <span className={cn(collapsed && 'sr-only')}>{label}</span>
                      </NavLink>
                    ) : (
                      <span
                        aria-disabled="true"
                        className={cn(
                          collapsed ? collapsedItemClass : itemClass,
                          'cursor-default text-sidebar-muted/80',
                        )}
                      >
                        <Icon aria-hidden="true" strokeWidth={ICON_STROKE} />
                        <span className={cn(collapsed ? 'sr-only' : 'flex-1')}>{label}</span>
                        {!collapsed && (
                          <span className="rounded-full border border-sidebar-border px-1.5 text-[11px] leading-4">
                            Bientôt
                          </span>
                        )}
                      </span>
                    )}
                  </Tooltip>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      {onToggle && (
        <div className="border-t border-sidebar-border bg-black/15 p-2">
          <button
            type="button"
            onClick={onToggle}
            aria-label={collapsed ? 'Déplier la barre latérale' : 'Plier la barre latérale'}
            aria-expanded={!collapsed}
            className={cn(
              'flex h-10 w-full items-center gap-3 rounded-md text-sm text-sidebar-muted transition-colors',
              'hover:bg-sidebar-active/60 hover:text-white',
              'focus-visible:ring-2 focus-visible:ring-brand-300 focus-visible:outline-none',
              '[&_svg]:size-5 [&_svg]:shrink-0',
              collapsed ? 'justify-center' : 'px-3',
            )}
          >
            <ToggleIcon aria-hidden="true" strokeWidth={ICON_STROKE} />
            {!collapsed && 'Réduire le menu'}
          </button>
        </div>
      )}
    </div>
  );
}
