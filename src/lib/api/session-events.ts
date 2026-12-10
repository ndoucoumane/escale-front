import type { ApiError } from './errors';

/**
 * Signale à l'application que la session ne peut plus être prolongée (révoquée, expirée,
 * jeton invalide). La couche d'authentification s'y abonne pour revenir à l'écran de connexion.
 */
type SessionEndedListener = (reason: ApiError) => void;

const listeners = new Set<SessionEndedListener>();

export const sessionEvents = {
  emitSessionEnded(reason: ApiError): void {
    listeners.forEach((listener) => listener(reason));
  },

  onSessionEnded(listener: SessionEndedListener): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};
