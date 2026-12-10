/**
 * Tonalités visuelles partagées par tous les badges de statut.
 * Pas d'or : il est réservé aux accents de marque, jamais porteur d'un sens métier.
 */
export type StatusTone = 'neutral' | 'info' | 'brand' | 'success' | 'warning' | 'danger' | 'muted';

export interface StatusPresentation {
  label: string;
  tone: StatusTone;
}
