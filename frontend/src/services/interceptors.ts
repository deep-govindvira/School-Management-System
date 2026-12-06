import type { AuthSession } from '../types/common';
import type { ProblemDetailError } from '../types/api';
import { SESSION_STORAGE_KEY } from '../utils/constants';

type SessionListener = (session: AuthSession | null) => void;
const listeners = new Set<SessionListener>();

export function subscribeSessionChange(listener: SessionListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function loadSession(): AuthSession | null {
  const raw = localStorage.getItem(SESSION_STORAGE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AuthSession;
  } catch {
    return null;
  }
}

export function saveSession(session: AuthSession | null): void {
  if (!session) {
    localStorage.removeItem(SESSION_STORAGE_KEY);
  } else {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  }
  listeners.forEach((listener) => listener(session));
}

export function applyAuthHeaders(options: RequestInit, session: AuthSession | null): Headers {
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }
  if (session?.idToken) {
    headers.set('Authorization', `Bearer ${session.idToken}`);
    headers.set('X-Tenant-Slug', session.tenantSlug);
  }
  return headers;
}

export async function extractResponseError(res: Response): Promise<Error> {
  let message = `Request failed (${res.status})`;
  try {
    const problem = (await res.json()) as ProblemDetailError;
    message = problem.detail || problem.title || problem.message || message;
  } catch {
    // ignore non-json error body
  }
  return new Error(message);
}
