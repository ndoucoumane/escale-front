import * as React from 'react';
import { MoreHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

export interface RowAction {
  label: string;
  icon: React.ReactNode;
  onSelect: () => void;
  /** Action irréversible : affichée en rouge, séparée des autres. */
  destructive?: boolean;
}

/**
 * Menu « Actions » d'une ligne de tableau. Le clic ne remonte pas à la ligne, qui ouvre elle-même les détails.
 */
export function RowActions({ label, actions }: { label: string; actions: RowAction[] }) {
  const regular = actions.filter((action) => !action.destructive);
  const destructive = actions.filter((action) => action.destructive);
  if (actions.length === 0) return null;

  return (
    <div onClick={(event) => event.stopPropagation()} onKeyDown={(event) => event.stopPropagation()}>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon-sm" aria-label={`Actions sur ${label}`}>
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          {regular.map((action) => (
            <DropdownMenuItem key={action.label} onSelect={action.onSelect}>
              {action.icon}
              {action.label}
            </DropdownMenuItem>
          ))}
          {regular.length > 0 && destructive.length > 0 && <DropdownMenuSeparator />}
          {destructive.map((action) => (
            <DropdownMenuItem key={action.label} destructive onSelect={action.onSelect}>
              {action.icon}
              {action.label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
