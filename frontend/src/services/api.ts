import type { AuthSession } from '../types/common';
import { applyAuthHeaders, extractResponseError, loadSession, saveSession } from './interceptors';

interface RefreshApiResponse {
  idToken: string;
  refreshToken: string;
  tenant: { slug: string };
}

let inFlightRefresh: Promise<AuthSession | null> | null = null;

async function refreshAuthSession(current: AuthSession): Promise<AuthSession | null> {
  if (!current.refreshToken) {
    saveSession(null);
    return null;
  }
  if (inFlightRefresh) {
    return inFlightRefresh;
  }
  inFlightRefresh = (async () => {
    try {
      const res = await fetch('/api/v1/auth/refresh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantSlug: current.tenantSlug,
          refreshToken: current.refreshToken,
        }),
      });
      if (!res.ok) {
        saveSession(null);
        return null;
      }
      const data = (await res.json()) as RefreshApiResponse;
      const updated: AuthSession = {
        idToken: data.idToken,
        refreshToken: data.refreshToken || current.refreshToken,
        tenantSlug: data.tenant.slug,
      };
      saveSession(updated);
      return updated;
    } catch {
      saveSession(null);
      return null;
    } finally {
      inFlightRefresh = null;
    }
  })();
  return inFlightRefresh;
}

export async function httpRequest<T>(
  path: string,
  options: RequestInit = {},
  session: AuthSession | null = loadSession()
): Promise<T> {
  let res = await fetch(path, { ...options, headers: applyAuthHeaders(options, session) });

  if (res.status === 401 && session && !path.startsWith('/api/v1/auth/')) {
    const refreshed = await refreshAuthSession(session);
    if (refreshed) {
      res = await fetch(path, { ...options, headers: applyAuthHeaders(options, refreshed) });
    } else {
      throw new Error('Session expired. Please sign in again.');
    }
  }

  if (!res.ok) {
    throw await extractResponseError(res);
  }
  if (res.status === 204) {
    return undefined as T;
  }
  return res.json() as Promise<T>;
}
