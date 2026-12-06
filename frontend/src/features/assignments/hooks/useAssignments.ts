import { useCallback, useEffect, useState } from 'react';
import { useWorkspace } from '../../../store/workspaceStore';
import { assignmentsService } from '../services/assignmentsService';
import type { AssignmentSummary, ClassOption, CreateAssignmentPayload } from '../types';

export function useAssignments() {
  const { notify, notifyError } = useWorkspace();
  const [assignments, setAssignments] = useState<AssignmentSummary[]>([]);
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (classId?: string) => {
    setLoading(true);
    try {
      const data = await assignmentsService.list(classId);
      setAssignments(data.assignments);
      setClasses(data.classes);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load().catch(notifyError);
  }, [load, notifyError]);

  const filterByClass = async (classId: string) => {
    await load(classId || undefined).catch(notifyError);
  };

  const createAssignment = async (payload: CreateAssignmentPayload, activeClassFilter: string) => {
    const created = await assignmentsService.create(payload);
    notify('success', `Posted assignment '${created.title}' (${created.className})`);
    await load(activeClassFilter || undefined);
  };

  const deleteAssignment = async (id: string, title: string, activeClassFilter: string) => {
    await assignmentsService.remove(id);
    notify('success', `Deleted assignment '${title}'`);
    await load(activeClassFilter || undefined);
  };

  return {
    assignments,
    classes,
    loading,
    filterByClass,
    createAssignment,
    deleteAssignment,
  };
}
