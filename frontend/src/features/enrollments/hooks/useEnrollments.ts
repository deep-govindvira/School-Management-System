import { useCallback, useEffect, useState } from 'react';
import { useWorkspace } from '../../../store/workspaceStore';
import { enrollmentsService } from '../services/enrollmentsService';
import type {
  BulkEnrollPayload,
  ClassOption,
  CreateEnrollmentPayload,
  EnrollmentSummary,
  UpdateEnrollmentPayload,
  UserOption,
} from '../types';

export function useEnrollments() {
  const { notify, notifyError } = useWorkspace();
  const [enrollments, setEnrollments] = useState<EnrollmentSummary[]>([]);
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [students, setStudents] = useState<UserOption[]>([]);
  const [parents, setParents] = useState<UserOption[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await enrollmentsService.list();
      setEnrollments(data.enrollments);
      setClasses(data.classes);
      setStudents(data.students);
      setParents(data.parents);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load().catch(notifyError);
  }, [load, notifyError]);

  const createEnrollment = async (payload: CreateEnrollmentPayload) => {
    const created = await enrollmentsService.create(payload);
    notify('success', `Enrolled ${created.studentName} in ${created.className} (Roll ${created.rollNumber})`);
    await load();
  };

  const bulkEnroll = async (payload: BulkEnrollPayload) => {
    const res = await enrollmentsService.bulkEnroll(payload);
    notify('success', `Bulk enrolled ${res.enrolledCount} student(s) successfully.`);
    await load();
  };

  const updateEnrollment = async (id: string, payload: UpdateEnrollmentPayload) => {
    const updated = await enrollmentsService.update(id, payload);
    notify('success', `Updated enrollment for ${updated.studentName}`);
    await load();
  };

  const deleteEnrollment = async (id: string, studentName: string) => {
    await enrollmentsService.remove(id);
    notify('success', `Removed enrollment for ${studentName}`);
    await load();
  };

  return {
    enrollments,
    classes,
    students,
    parents,
    loading,
    createEnrollment,
    bulkEnroll,
    updateEnrollment,
    deleteEnrollment,
  };
}
