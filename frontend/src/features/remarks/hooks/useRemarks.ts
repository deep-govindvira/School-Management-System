import { useCallback, useEffect, useState } from 'react';
import { useWorkspace } from '../../../store/workspaceStore';
import { remarksService } from '../services/remarksService';
import type { CreateRemarkPayload, EnrollmentOption, StudentRemarkSummary } from '../types';

export function useRemarks() {
  const { notify, notifyError } = useWorkspace();
  const [remarks, setRemarks] = useState<StudentRemarkSummary[]>([]);
  const [enrollments, setEnrollments] = useState<EnrollmentOption[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await remarksService.list();
      setRemarks(data.remarks);
      setEnrollments(data.enrollments);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load().catch(notifyError);
  }, [load, notifyError]);

  const createRemark = async (payload: CreateRemarkPayload) => {
    const created = await remarksService.create(payload);
    notify('success', `Posted ${created.category} remark for ${created.studentName}`);
    await load();
  };

  const acknowledgeRemark = async (remarkId: string, studentName: string) => {
    await remarksService.acknowledge(remarkId);
    notify('success', `Acknowledged remark for ${studentName}`);
    await load();
  };

  const deleteRemark = async (remarkId: string) => {
    await remarksService.remove(remarkId);
    notify('success', 'Deleted student remark');
    await load();
  };

  return {
    remarks,
    enrollments,
    loading,
    createRemark,
    acknowledgeRemark,
    deleteRemark,
  };
}
