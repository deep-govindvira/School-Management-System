import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { authService } from '../features/auth/services/authService';
import type { MeResponse } from '../features/auth/types';
import { loadSession, saveSession, subscribeSessionChange } from '../services/interceptors';
import type { AuthSession } from '../types/common';
import { getErrorMessage } from '../utils/validators';

interface AuthContextValue {
  session: AuthSession | null;
  me: MeResponse | null;
  loading: boolean;
  authError: string | null;
  login: (tenantSlug: string, email: string, password: string) => Promise<void>;
  logout: () => void;
  refreshMe: () => Promise<MeResponse | null>;
  hasRole: (role: string) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(() => loadSession());
  const [me, setMe] = useState<MeResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const refreshMe = useCallback(async () => {
    if (!session) return null;
    setLoading(true);
    setAuthError(null);
    try {
      const profile = await authService.me();
      setMe(profile);
      return profile;
    } catch (err) {
      setAuthError(getErrorMessage(err, 'Failed to load profile'));
      return null;
    } finally {
      setLoading(false);
    }
  }, [session]);

  useEffect(() => {
    return subscribeSessionChange((updated) => {
      setSession((prev) => {
        if (prev?.idToken === updated?.idToken && prev?.tenantSlug === updated?.tenantSlug) {
          return prev;
        }
        return updated;
      });
    });
  }, []);

  useEffect(() => {
    if (session) {
      void refreshMe();
    } else {
      setMe(null);
    }
  }, [session, refreshMe]);

  const login = useCallback(async (tenantSlug: string, email: string, password: string) => {
    const res = await authService.login(tenantSlug, email, password);
    const nextSession: AuthSession = {
      idToken: res.idToken,
      refreshToken: res.refreshToken,
      tenantSlug: res.tenant.slug,
    };
    saveSession(nextSession);
    setSession(nextSession);
  }, []);

  const logout = useCallback(() => {
    saveSession(null);
    setSession(null);
    setMe(null);
    setAuthError(null);
    window.history.replaceState(null, '', '/');
  }, []);

  const hasRole = useCallback((role: string) => me?.roles.includes(role) ?? false, [me]);

  return (
    <AuthContext.Provider value={{ session, me, loading, authError, login, logout, refreshMe, hasRole }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuthContext(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuthContext must be used inside AuthProvider');
  return ctx;
}
