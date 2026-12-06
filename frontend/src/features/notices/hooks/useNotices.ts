import { useCallback, useEffect, useState } from 'react';
import { useWorkspace } from '../../../store/workspaceStore';
import { noticesService } from '../services/noticesService';
import type { NoticePayload, NoticeSummary } from '../types';

export function useNotices() {
  const { notify, notifyError } = useWorkspace();
  const [notices, setNotices] = useState<NoticeSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setNotices(await noticesService.listNotices());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load().catch(notifyError);
  }, [load, notifyError]);

  const createNotice = async (payload: NoticePayload) => {
    await noticesService.createNotice(payload);
    notify('success', `Posted notice "${payload.title}"`);
    await load();
  };

  const updateNotice = async (noticeId: string, payload: NoticePayload) => {
    await noticesService.updateNotice(noticeId, payload);
    notify('success', `Updated notice "${payload.title}"`);
    await load();
  };

  const deleteNotice = async (noticeId: string, title: string) => {
    await noticesService.deleteNotice(noticeId);
    notify('success', `Deleted notice "${title}"`);
    await load();
  };

  return {
    notices,
    loading,
    createNotice,
    updateNotice,
    deleteNotice,
  };
}
