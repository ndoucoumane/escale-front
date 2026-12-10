import logoUrl from '@/assets/logos/logo-escale.png';
import markUrl from '@/assets/logos/logo-mark.png';
import { cn } from '@/lib/utils';

interface LogoProps {
  /** `full` : logo officiel complet ; `mark` : emblème seul (sidebar réduite, mobile). */
  variant?: 'full' | 'mark';
  className?: string;
}

/**
 * Logo officiel ESCALE, jamais redessiné ni déformé : seule la hauteur est fixée,
 * la largeur suit le ratio d'origine. Fichiers générés par `npm run assets:logo`.
 */
export function Logo({ variant = 'full', className }: LogoProps) {
  return (
    <img
      src={variant === 'full' ? logoUrl : markUrl}
      alt={variant === 'full' ? 'ESCALE — Entreprise Sénégalaise de Conseil et Action Logistique' : 'ESCALE'}
      className={cn(
        'w-auto shrink-0 object-contain select-none',
        variant === 'full' ? 'h-12' : 'h-8',
        className,
      )}
      draggable={false}
    />
  );
}
