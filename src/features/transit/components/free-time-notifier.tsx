import * as React from 'react';
import { useNavigate } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { dossierPath, paths } from '@/app/router/paths';
import { formatDate, formatMoney } from '@/lib/format';
import { FREE_TIME_KIND_LABELS, freeTimePresentation } from '../constants';
import { documentApi, documentKeys } from '../documents-api';
import { urgencyOf } from '../free-time';
import type { FreeTimeAlert } from '../types';

/** Rafraîchissement des alertes tant que l'application est ouverte. */
const REFRESH_MS = 5 * 60_000;
/** Une alerte fermée (ou suivie via « Voir le dossier ») revient après ce délai si rien n'a changé. */
export const SNOOZE_MS = 60 * 60_000;
const MAX_TOASTS = 3;
const STORAGE_KEY = 'escale.free-time.snoozed';
const MORE_ID = 'free-time:more';

/** Clé d'une alerte : une aggravation (urgente → dépassée) la fait réapparaître malgré une mise en sourdine. */
const keyOf = (alert: FreeTimeAlert) => `${alert.associationId}:${alert.kind}:${urgencyOf(alert)}`;

function readSnoozed(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Record<string, number>;
  } catch {
    return {};
  }
}

function snooze(key: string) {
  const now = Date.now();
  // On ne garde que les mises en sourdine encore actives.
  const active = Object.fromEntries(Object.entries(readSnoozed()).filter(([, until]) => until > now));
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...active, [key]: now + SNOOZE_MS }));
  } catch {
    // Stockage indisponible (navigation privée) : l'alerte reviendra au prochain rafraîchissement.
  }
}

function describe(alert: FreeTimeAlert): string {
  const { label } = freeTimePresentation(alert);
  const situation =
    alert.status === 'EXCEEDED'
      ? alert.penaltyAmount
        ? `${label} · ${formatMoney(alert.penaltyAmount, 'XOF')} à ce jour`
        : label
      : `${label} de franchise · jusqu'au ${formatDate(alert.lastFreeDay)}`;
  return [
    situation,
    `Dossier ${alert.dossierNumber}`,
    alert.redCircuit && 'circuit rouge',
    alert.dossierStatus === 'BLOCKED' && 'dossier bloqué',
  ]
    .filter(Boolean)
    .join(' · ');
}

/**
 * Notifications persistantes, en haut à droite, pour les conteneurs dont la franchise est dépassée ou
 * se termine dans la journée ou le lendemain. Elles restent affichées jusqu'à la sortie du port (ou le
 * retour du vide) ; fermées, elles reviennent une heure plus tard tant que le problème demeure.
 */
export function FreeTimeNotifier() {
  const navigate = useNavigate();
  const { data } = useQuery({
    queryKey: documentKeys.freeTimeAlerts,
    queryFn: documentApi.freeTimeAlerts,
    refetchInterval: REFRESH_MS,
  });
  const shown = React.useRef(new Set<string>());

  React.useEffect(() => {
    if (!data) return;
    const now = Date.now();
    const snoozed = readSnoozed();
    // Les conteneurs « à surveiller » (2 à 3 jours) restent sur la page Conteneurs, sans notification.
    const pending = data.filter(
      (alert) => urgencyOf(alert) !== 'watch' && !((snoozed[keyOf(alert)] ?? 0) > now),
    );
    const visible = pending.slice(0, MAX_TOASTS);
    const more = pending.length - visible.length;
    const wanted = new Set(visible.map((alert) => `free-time:${keyOf(alert)}`));
    if (more > 0) wanted.add(MORE_ID);

    // Problème réglé (ou mis en sourdine ailleurs) : la notification disparaît d'elle-même.
    for (const id of shown.current) if (!wanted.has(id)) toast.dismiss(id);

    for (const alert of visible) {
      const key = keyOf(alert);
      const notify = alert.status === 'EXCEEDED' ? toast.error : toast.warning;
      notify(`${alert.containerNumber} · ${FREE_TIME_KIND_LABELS[alert.kind]}`, {
        id: `free-time:${key}`,
        duration: Infinity,
        description: describe(alert),
        action: {
          label: 'Voir le dossier',
          onClick: () => navigate(`${dossierPath(alert.dossierId)}?onglet=conteneurs`),
        },
        onDismiss: () => snooze(key),
      });
    }
    if (more > 0) {
      toast.warning(`${more} autre${more > 1 ? 's' : ''} conteneur${more > 1 ? 's' : ''} en alerte`, {
        id: MORE_ID,
        duration: Infinity,
        description: 'Franchises dépassées ou qui se terminent bientôt.',
        action: { label: 'Voir le suivi', onClick: () => navigate(paths.containers) },
      });
    }
    shown.current = wanted;
  }, [data, navigate]);

  return null;
}
