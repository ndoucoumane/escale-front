import type { IsoInstant, Uuid } from '@/lib/api';

/** `RoleSummaryResponse` */
export interface RoleSummary {
  code: string;
  name: string;
}

/** `UserSummaryResponse` */
export interface UserSummary {
  id: Uuid;
  fullName: string;
  email: string;
}

/** `UserResponse` */
export interface User {
  id: Uuid;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  enabled: boolean;
  locked: boolean;
  lockedUntil: IsoInstant | null;
  lastLoginAt: IsoInstant | null;
  passwordChangedAt: IsoInstant | null;
  roles: RoleSummary[];
  createdAt: IsoInstant;
  updatedAt: IsoInstant;
}

/** `PermissionResponse` */
export interface PermissionInfo {
  code: string;
  module: string;
  description: string;
}

/** `RoleResponse` */
export interface Role {
  id: Uuid;
  code: string;
  name: string;
  description: string | null;
  systemRole: boolean;
  permissions: PermissionInfo[];
  createdAt: IsoInstant;
  updatedAt: IsoInstant;
}
