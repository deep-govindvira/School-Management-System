import { useCallback, useEffect, useState } from 'react';
import { useWorkspace } from '../../../store/workspaceStore';
import { auditService } from '../services/auditService';
import type { AuditLogEntry } from '../types';

export function useAudit() {
  const { notifyError } = useWorkspace();
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await auditService.listRecent(100);
      setLogs(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load().catch(notifyError);
  }, [load, notifyError]);

  const refresh = () => {
    void load().catch(notifyError);
  };

  return {
    logs,
    loading,
    refresh,
  };
}
