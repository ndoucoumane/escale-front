/**
 * Jeton d'accès conservé **en mémoire uniquement** (jamais dans localStorage / sessionStorage) :
 * il n'est pas lisible par un script injecté après rechargement, et il expire en 15 minutes.
 * Le jeton de rafraîchissement, lui, vit dans un cookie HttpOnly géré par le navigateur.
 */
type Listener = (token: string | null) => void;

let accessToken: string | null = null;
const listeners = new Set<Listener>();

export const tokenStore = {
  get(): string | null {
    return accessToken;
  },

  set(token: string | null): void {
    if (token === accessToken) return;
    accessToken = token;
    listeners.forEach((listener) => listener(token));
  },

  clear(): void {
    tokenStore.set(null);
  },

  subscribe(listener: Listener): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};
