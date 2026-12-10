import type { IsoInstant, Uuid } from '@/lib/api';
import type { RoleSummary } from '@/features/users/types';

/** `LoginRequest` */
export interface LoginRequest {
  email: string;
  password: string;
}

/** `ChangePasswordRequest` */
export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

/** `CurrentUserResponse` (GET /auth/me) : profil et permissions effectives. */
export interface CurrentUser {
  id: Uuid;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  roles: RoleSummary[];
  permissions: string[];
  lastLoginAt: IsoInstant | null;
  passwordChangedAt: IsoInstant | null;
}
