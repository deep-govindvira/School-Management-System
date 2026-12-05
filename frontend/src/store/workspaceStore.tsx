import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import type { BannerMessage, BannerType } from '../types/common';
import { getErrorMessage } from '../utils/validators';

interface WorkspaceContextValue {
  banner: BannerMessage | null;
  notify: (type: BannerType, text: string) => void;
  notifyError: (err: unknown) => void;
  clearBanner: () => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [banner, setBanner] = useState<BannerMessage | null>(null);

  const notify = useCallback((type: BannerType, text: string) => {
    setBanner({ type, text });
  }, []);

  const notifyError = useCallback((err: unknown) => {
    setBanner({ type: 'error', text: getErrorMessage(err) });
  }, []);

  const clearBanner = useCallback(() => setBanner(null), []);

  return (
    <WorkspaceContext.Provider value={{ banner, notify, notifyError, clearBanner }}>
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used inside WorkspaceProvider');
  return ctx;
}
