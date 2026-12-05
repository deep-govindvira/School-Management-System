import type { AuthSession } from '../types/common';
import { applyAuthHeaders, extractResponseError, loadSession } from './interceptors';

export async function httpRequest<T>(
  path: string,
  options: RequestInit = {},
  session: AuthSession | null = loadSession()
): Promise<T> {
  const headers = applyAuthHeaders(options, session);
  const res = await fetch(path, { ...options, headers });
  if (!res.ok) {
    throw await extractResponseError(res);
  }
  if (res.status === 204) {
    return undefined as T;
  }
  return res.json() as Promise<T>;
}
