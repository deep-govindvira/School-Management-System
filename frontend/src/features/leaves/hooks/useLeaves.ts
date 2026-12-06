import { useCallback, useEffect, useState } from 'react';
import { useWorkspace } from '../../../store/workspaceStore';
import { leavesService } from '../services/leavesService';
import type { CreateLeavePayload, EnrollmentOption, LeaveSummary, ReviewLeavePayload } from '../types';

export function useLeaves() {
  const { notify, notifyError } = useWorkspace();
  const [leaves, setLeaves] = useState<LeaveSummary[]>([]);
  const [enrollments, setEnrollments] = useState<EnrollmentOption[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await leavesService.list();
      setLeaves(data.leaves);
      setEnrollments(data.enrollments);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load().catch(notifyError);
  }, [load, notifyError]);

  const submitLeave = async (payload: CreateLeavePayload) => {
    const created = await leavesService.submit(payload);
    notify('success', `Submitted leave request for ${created.studentName} (${created.fromDate} to ${created.toDate})`);
    await load();
  };

  const reviewLeave = async (leaveId: string, payload: ReviewLeavePayload) => {
    await leavesService.review(leaveId, payload);
    notify('success', `Marked leave request as ${payload.status}`);
    await load();
  };

  const deleteLeave = async (leaveId: string) => {
    await leavesService.remove(leaveId);
    notify('success', 'Removed leave request');
    await load();
  };

  return {
    leaves,
    enrollments,
    loading,
    submitLeave,
    reviewLeave,
    deleteLeave,
  };
}
