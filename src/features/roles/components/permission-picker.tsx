import { Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { useAuth } from '@/features/auth/auth-context';
import type { PermissionInfo } from '@/features/users/types';
import { cn } from '@/lib/utils';
import { PERMISSION_MODULE_LABELS, PERMISSION_MODULE_ORDER } from '../constants';

interface PermissionPickerProps {
  catalog: PermissionInfo[];
  value: readonly string[];
  onChange: (permissionCodes: string[]) => void;
  readOnly?: boolean;
}

function groupByModule(catalog: PermissionInfo[]) {
  const groups = new Map<string, PermissionInfo[]>();
  for (const permission of catalog) {
    groups.set(permission.module, [...(groups.get(permission.module) ?? []), permission]);
  }
  const rank = (module: string) => {
    const index = PERMISSION_MODULE_ORDER.indexOf(module);
    return index === -1 ? PERMISSION_MODULE_ORDER.length : index;
  };
  return [...groups.entries()].sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b));
}

/**
 * Permissions d'un rôle, groupées par module. Une permission que l'administrateur ne détient pas
 * ne peut être ni ajoutée ni retirée (règle anti-élévation du backend).
 */
export function PermissionPicker({ catalog, value, onChange, readOnly }: PermissionPickerProps) {
  const { permissions: granted } = useAuth();
  const selected = new Set(value);
  const commit = (next: Set<string>) => onChange(catalog.map((p) => p.code).filter((code) => next.has(code)));

  const toggle = (code: string, checked: boolean) => {
    const next = new Set(selected);
    if (checked) next.add(code);
    else next.delete(code);
    commit(next);
  };

  return (
    <div className="space-y-5">
      {groupByModule(catalog).map(([module, permissions]) => {
        const editable = permissions.filter((p) => granted.has(p.code));
        const allSelected = editable.length > 0 && editable.every((p) => selected.has(p.code));
        const count = permissions.filter((p) => selected.has(p.code)).length;
        return (
          <fieldset key={module} className="rounded-lg border border-border">
            <legend className="sr-only">{PERMISSION_MODULE_LABELS[module] ?? module}</legend>
            <div className="flex items-center justify-between gap-3 border-b border-border bg-muted/60 px-4 py-2.5">
              <p className="text-sm font-semibold" aria-hidden="true">
                {PERMISSION_MODULE_LABELS[module] ?? module}
                <span className="tabular ml-2 text-[13px] font-normal text-muted-foreground">
                  {count} / {permissions.length}
                </span>
              </p>
              {!readOnly && editable.length > 0 && (
                <Button
                  variant="link"
                  className="text-[13px]"
                  onClick={() => {
                    const next = new Set(selected);
                    editable.forEach((p) => (allSelected ? next.delete(p.code) : next.add(p.code)));
                    commit(next);
                  }}
                >
                  {allSelected ? 'Tout retirer' : 'Tout sélectionner'}
                </Button>
              )}
            </div>
            <ul className="divide-y divide-border">
              {permissions.map((permission) => {
                const id = `permission-${permission.code}`;
                const held = granted.has(permission.code);
                const disabled = readOnly || !held;
                return (
                  <li
                    key={permission.code}
                    className={cn('flex gap-3 px-4 py-3', selected.has(permission.code) && 'bg-brand-50/60')}
                  >
                    <Checkbox
                      id={id}
                      className="mt-0.5"
                      checked={selected.has(permission.code)}
                      disabled={disabled}
                      onCheckedChange={(checked) => toggle(permission.code, checked === true)}
                    />
                    <label htmlFor={id} className={cn('min-w-0 flex-1', !disabled && 'cursor-pointer')}>
                      <span className="block text-sm">{permission.description}</span>
                      <span className="mt-0.5 flex flex-wrap items-center gap-2 font-mono text-[11px] text-muted-foreground">
                        {permission.code}
                        {!readOnly && !held && (
                          <span className="inline-flex items-center gap-1 font-sans text-xs text-warning">
                            <Lock className="size-3" aria-hidden="true" />
                            Vous ne détenez pas cette permission
                          </span>
                        )}
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </fieldset>
        );
      })}
    </div>
  );
}
