import { api, type Uuid } from '@/lib/api';
import type { PermissionInfo, Role } from '@/features/users/types';

/** `CreateRoleRequest` */
export interface CreateRoleRequest {
  code: string;
  name: string;
  description: string | null;
  permissionCodes: string[];
}

/** `UpdateRoleRequest` (le code est immuable). */
export interface UpdateRoleRequest {
  name: string;
  description: string | null;
}

export const roleKeys = {
  all: ['roles'] as const,
  list: () => [...roleKeys.all, 'list'] as const,
  detail: (id: Uuid) => [...roleKeys.all, 'detail', id] as const,
  permissions: () => ['permissions'] as const,
};

/** Rôles : référentiel de taille bornée, non paginé. */
export const roleApi = {
  list: () => api.get<Role[]>('/roles'),
  get: (id: Uuid) => api.get<Role>(`/roles/${id}`),
  create: (request: CreateRoleRequest) => api.post<Role, CreateRoleRequest>('/roles', request),
  update: (id: Uuid, request: UpdateRoleRequest) => api.put<Role, UpdateRoleRequest>(`/roles/${id}`, request),
  replacePermissions: (id: Uuid, permissionCodes: string[]) =>
    api.put<Role>(`/roles/${id}/permissions`, { permissionCodes }),
  delete: (id: Uuid) => api.delete(`/roles/${id}`),
  permissions: () => api.get<PermissionInfo[]>('/permissions'),
};
