import type { StatusPresentation } from '@/types/status';
import type { User } from './types';

export type UserAccountState = 'ACTIVE' | 'LOCKED' | 'DISABLED';

export const USER_ACCOUNT_STATE: Record<UserAccountState, StatusPresentation> = {
  ACTIVE: { label: 'Actif', tone: 'success' },
  LOCKED: { label: 'Verrouillé', tone: 'warning' },
  DISABLED: { label: 'Désactivé', tone: 'muted' },
};

/** Un compte désactivé prime sur un verrouillage temporaire (échecs de connexion). */
export function accountState(user: Pick<User, 'enabled' | 'locked'>): UserAccountState {
  if (!user.enabled) return 'DISABLED';
  return user.locked ? 'LOCKED' : 'ACTIVE';
}

/** Format accepté par le backend (`ValidationPatterns.PHONE`). */
export const PHONE_PATTERN = /^\+?[0-9 ().-]{6,30}$/;
