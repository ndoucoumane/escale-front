import { api, toPageParams, type Page, type PageRequest, type Uuid } from '@/lib/api';
import type { User } from './types';

export type UserSortField = 'email' | 'firstName' | 'lastName' | 'enabled' | 'lastLoginAt' | 'createdAt';

/** Critères de `GET /users`. */
export interface UserSearchParams {
  /** Texte recherché dans l'e-mail, le prénom et le nom. */
  q?: string;
  enabled?: boolean;
  roleCode?: string;
}

/** `CreateUserRequest` */
export interface CreateUserRequest {
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  password: string;
  roleCodes: string[];
}

/** `UpdateUserRequest` */
export interface UpdateUserRequest {
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
}

export const userKeys = {
  all: ['users'] as const,
  list: (params: UserSearchParams, page: PageRequest<UserSortField>) =>
    [...userKeys.all, 'list', params, page] as const,
  detail: (id: Uuid) => [...userKeys.all, 'detail', id] as const,
};

export const userApi = {
  search: (params: UserSearchParams = {}, page: PageRequest<UserSortField> = {}) =>
    api.get<Page<User>>('/users', { params: { ...params, ...toPageParams(page) } }),
  get: (id: Uuid) => api.get<User>(`/users/${id}`),
  create: (request: CreateUserRequest) => api.post<User, CreateUserRequest>('/users', request),
  update: (id: Uuid, request: UpdateUserRequest) => api.put<User, UpdateUserRequest>(`/users/${id}`, request),
  enable: (id: Uuid) => api.patch<User>(`/users/${id}/enable`),
  disable: (id: Uuid) => api.patch<User>(`/users/${id}/disable`),
  assignRoles: (id: Uuid, roleCodes: string[]) => api.put<User>(`/users/${id}/roles`, { roleCodes }),
  resetPassword: (id: Uuid, newPassword: string) => api.put<null>(`/users/${id}/password`, { newPassword }),
};
