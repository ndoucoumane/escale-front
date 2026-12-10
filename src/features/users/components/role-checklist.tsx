import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/features/auth/auth-context';
import { canGrantAll } from '@/features/roles/constants';
import { cn } from '@/lib/utils';
import type { Role } from '../types';

interface RoleChecklistProps {
  roles: Role[];
  value: readonly string[];
  onChange: (roleCodes: string[]) => void;
  disabled?: boolean;
}

/**
 * Choix des rôles d'un utilisateur. Un rôle dont l'administrateur ne détient pas toutes les
 * permissions ne peut être ni ajouté ni retiré (règle anti-élévation du backend).
 */
export function RoleChecklist({ roles, value, onChange, disabled }: RoleChecklistProps) {
  const { permissions } = useAuth();
  const selected = new Set(value);

  const toggle = (code: string, checked: boolean) => {
    const next = new Set(selected);
    if (checked) next.add(code);
    else next.delete(code);
    onChange(roles.map((r) => r.code).filter((c) => next.has(c)));
  };

  return (
    <ul className="divide-y divide-border rounded-lg border border-border">
      {roles.map((role) => {
        const grantable = canGrantAll(
          permissions,
          role.permissions.map((p) => p.code),
        );
        const id = `role-${role.code}`;
        return (
          <li
            key={role.code}
            className={cn('flex gap-3 px-4 py-3', selected.has(role.code) && 'bg-brand-50/60')}
          >
            <Checkbox
              id={id}
              className="mt-0.5"
              checked={selected.has(role.code)}
              disabled={disabled || !grantable}
              onCheckedChange={(checked) => toggle(role.code, checked === true)}
            />
            <label htmlFor={id} className={cn('min-w-0 flex-1', grantable && !disabled && 'cursor-pointer')}>
              <span className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-medium">{role.name}</span>
                <Badge tone="muted" className="font-mono text-[11px]">
                  {role.code}
                </Badge>
              </span>
              {role.description && (
                <span className="mt-0.5 block text-[13px] text-muted-foreground">{role.description}</span>
              )}
              {!grantable && (
                <span className="mt-1 block text-xs text-warning">
                  Ce rôle accorde des permissions que vous ne détenez pas.
                </span>
              )}
            </label>
          </li>
        );
      })}
    </ul>
  );
}
