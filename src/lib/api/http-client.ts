import axios, { AxiosHeaders, type AxiosRequestConfig, type InternalAxiosRequestConfig } from 'axios';
import { env } from '@/lib/env';
import { ErrorCodes, SESSION_ENDING_CODES } from './error-codes';
import { toApiError, type ApiError } from './errors';
import { sessionEvents } from './session-events';
import { tokenStore } from './token-store';
import type { ApiEnvelope, PageRequest } from './types';

/** Corps de `POST /auth/login` et `POST /auth/refresh` (le jeton de rafraîchissement est dans un cookie). */
export interface AuthTokenResponse {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
  expiresAt: string;
}

export const AUTH_ENDPOINTS = {
  login: '/auth/login',
  refresh: '/auth/refresh',
  logout: '/auth/logout',
  me: '/auth/me',
  changePassword: '/auth/change-password',
} as const;

/** Endpoints publics d'authentification : un 401 y est une réponse métier, pas une session expirée. */
const SESSIONLESS_ENDPOINTS: ReadonlySet<string> = new Set([
  AUTH_ENDPOINTS.login,
  AUTH_ENDPOINTS.refresh,
  AUTH_ENDPOINTS.logout,
]);

interface EscaleRequestConfig extends InternalAxiosRequestConfig {
  /** Jeton envoyé avec la requête, pour détecter un rafraîchissement survenu entre-temps. */
  _sentToken?: string | null;
  _retried?: boolean;
}

const baseConfig: AxiosRequestConfig = {
  baseURL: env.apiBaseUrl,
  timeout: 30_000,
  // Requis pour transmettre le cookie HttpOnly de rafraîchissement (/auth/*) en cross-origin.
  withCredentials: true,
  headers: { Accept: 'application/json' },
  // Paramètres répétés au format attendu par Spring : status=OPEN&status=BLOCKED.
  paramsSerializer: { indexes: null },
};

/** Client applicatif : jeton d'accès injecté, rafraîchissement transparent, erreurs normalisées. */
export const http = axios.create(baseConfig);

/**
 * Client « nu » réservé au rafraîchissement, pour ne jamais repasser par les intercepteurs.
 * Exporté pour les tests uniquement (absent de l'index public du module).
 */
export const refreshClient = axios.create(baseConfig);

let pendingRefresh: Promise<string> | null = null;

/**
 * Renouvelle le jeton d'accès via le cookie de rafraîchissement.
 * Les appels sont **sérialisés** : tant qu'un rafraîchissement est en cours, tous les appelants
 * partagent la même promesse (le backend fait tourner le jeton et révoque la session en cas de rejeu).
 */
export function refreshAccessToken(): Promise<string> {
  pendingRefresh ??= refreshClient
    .post<ApiEnvelope<AuthTokenResponse>>(AUTH_ENDPOINTS.refresh)
    .then((response) => {
      const token = response.data.data.accessToken;
      tokenStore.set(token);
      return token;
    })
    .catch((error: unknown) => {
      throw toApiError(error);
    })
    .finally(() => {
      pendingRefresh = null;
    });
  return pendingRefresh;
}

function endSession(reason: ApiError): void {
  tokenStore.clear();
  sessionEvents.emitSessionEnded(reason);
}

function withToken(config: EscaleRequestConfig, token: string): EscaleRequestConfig {
  const headers = AxiosHeaders.from(config.headers);
  headers.set('Authorization', `Bearer ${token}`);
  return { ...config, headers, _sentToken: token, _retried: true };
}

http.interceptors.request.use((config: EscaleRequestConfig) => {
  const token = tokenStore.get();
  if (token && !config.headers.has('Authorization')) {
    config.headers.set('Authorization', `Bearer ${token}`);
  }
  config._sentToken = token;
  return config;
});

http.interceptors.response.use(undefined, async (error: unknown) => {
  const apiError = toApiError(error);
  const config = axios.isAxiosError(error) ? (error.config as EscaleRequestConfig | undefined) : undefined;

  if (apiError.status !== 401 || !config || SESSIONLESS_ENDPOINTS.has(config.url ?? '')) {
    throw apiError;
  }

  if (apiError.code === ErrorCodes.TOKEN_EXPIRED && !config._retried) {
    // Un autre appel a déjà renouvelé le jeton pendant que celui-ci était en vol : simple rejeu.
    const current = tokenStore.get();
    if (current && current !== config._sentToken) {
      return http(withToken(config, current));
    }
    try {
      const token = await refreshAccessToken();
      return http(withToken(config, token));
    } catch (refreshError) {
      const reason = toApiError(refreshError);
      endSession(reason);
      throw reason;
    }
  }

  if (SESSION_ENDING_CODES.has(apiError.code) || apiError.code === ErrorCodes.TOKEN_EXPIRED) {
    endSession(apiError);
  }
  throw apiError;
});

/** Paramètres de pagination au format Spring (`sort=champ,direction`). */
export function toPageParams<F extends string>(
  request: PageRequest<F> = {},
): Record<string, string | number> {
  const params: Record<string, string | number> = {};
  if (request.page !== undefined) params.page = request.page;
  if (request.size !== undefined) params.size = request.size;
  if (request.sort) params.sort = `${request.sort.field},${request.sort.direction}`;
  return params;
}

/** Appels typés qui renvoient directement `data` de l'enveloppe {@link ApiEnvelope}. */
export const api = {
  async get<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
    return (await http.get<ApiEnvelope<T>>(url, config)).data.data;
  },
  async post<T, B = unknown>(url: string, body?: B, config?: AxiosRequestConfig): Promise<T> {
    return (await http.post<ApiEnvelope<T>>(url, body, config)).data.data;
  },
  async put<T, B = unknown>(url: string, body?: B, config?: AxiosRequestConfig): Promise<T> {
    return (await http.put<ApiEnvelope<T>>(url, body, config)).data.data;
  },
  async patch<T, B = unknown>(url: string, body?: B, config?: AxiosRequestConfig): Promise<T> {
    return (await http.patch<ApiEnvelope<T>>(url, body, config)).data.data;
  },
  async delete<T = void>(url: string, config?: AxiosRequestConfig): Promise<T> {
    return (await http.delete<ApiEnvelope<T>>(url, config)).data.data;
  },
};
