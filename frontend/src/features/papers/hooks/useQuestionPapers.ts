import { useCallback, useEffect, useState } from 'react';
import { useWorkspace } from '../../../store/workspaceStore';
import { paperService } from '../services/paperService';
import type { PaperDetail, PapersOverview, SubmissionDetail } from '../types';

export function useQuestionPapers() {
  const { notifyError } = useWorkspace();
  const [overview, setOverview] = useState<PapersOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedDetail, setSelectedDetail] = useState<PaperDetail | null>(null);
  const [submissions, setSubmissions] = useState<SubmissionDetail[]>([]);

  const reloadList = useCallback(async (classFilter = '') => {
    setLoading(true);
    try {
      const data = await paperService.list(classFilter || undefined);
      setOverview(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reloadList().catch(notifyError);
  }, [reloadList, notifyError]);

  const openPaper = useCallback(async (paperId: string, loadSubs = false) => {
    const detail = await paperService.getDetail(paperId);
    setSelectedDetail(detail);
    if (loadSubs) {
      const subs = await paperService.listSubmissions(paperId);
      setSubmissions(subs);
    } else {
      setSubmissions([]);
    }
    return detail;
  }, []);

  return {
    overview,
    loading,
    selectedDetail,
    setSelectedDetail,
    submissions,
    setSubmissions,
    reloadList,
    openPaper,
  };
}
