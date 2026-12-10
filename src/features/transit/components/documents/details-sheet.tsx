import * as React from 'react';
import { Pencil } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';

export interface DetailRow {
  label: string;
  value: React.ReactNode;
  /** Valeur longue (notes) : sur toute la largeur, retours à la ligne conservés. */
  wide?: boolean;
}

interface DetailsSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: React.ReactNode;
  description?: React.ReactNode;
  rows: DetailRow[];
  /** Absent : consultation seule (droits ou dossier non modifiable). */
  onEdit?: () => void;
}

/** Panneau latéral de consultation d'un élément du dossier (déclaration, BL), ouvert au clic sur sa ligne. */
export function DetailsSheet({ open, onOpenChange, title, description, rows, onEdit }: DetailsSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>{title}</SheetTitle>
          {description ? (
            <SheetDescription>{description}</SheetDescription>
          ) : (
            <SheetDescription className="sr-only">Détails</SheetDescription>
          )}
        </SheetHeader>
        <dl className="grid flex-1 scrollbar-thin grid-cols-2 content-start gap-x-6 gap-y-4 overflow-y-auto px-6 py-5">
          {rows.map((row) => (
            <div key={row.label} className={row.wide ? 'col-span-2' : undefined}>
              <dt className="text-xs text-muted-foreground">{row.label}</dt>
              <dd
                className={
                  row.wide ? 'mt-0.5 text-sm whitespace-pre-line' : 'mt-0.5 text-sm font-medium break-words'
                }
              >
                {row.value ?? '—'}
              </dd>
            </div>
          ))}
        </dl>
        {onEdit && (
          <div className="flex justify-end border-t border-border px-6 py-4">
            <Button onClick={onEdit}>
              <Pencil />
              Modifier
            </Button>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
