import { api, AUTH_ENDPOINTS, type AuthTokenResponse } from '@/lib/api';
import type { ChangePasswordRequest, CurrentUser, LoginRequest } from './types';

/** Appels du module d'authentification (`/auth/*`). */
export const authApi = {
  login: (request: LoginRequest) => api.post<AuthTokenResponse, LoginRequest>(AUTH_ENDPOINTS.login, request),
  me: () => api.get<CurrentUser>(AUTH_ENDPOINTS.me),
  logout: () => api.post<null>(AUTH_ENDPOINTS.logout),
  changePassword: (request: ChangePasswordRequest) =>
    api.post<null, ChangePasswordRequest>(AUTH_ENDPOINTS.changePassword, request),
};
