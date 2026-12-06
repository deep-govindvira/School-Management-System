import { useCallback, useEffect, useState } from 'react';
import { useWorkspace } from '../../../store/workspaceStore';
import { classesService } from '../services/classesService';
import type { SchoolClassPayload, SchoolClassSummary, TeacherOption } from '../types';

export function useClasses() {
  const { notify, notifyError } = useWorkspace();
  const [classes, setClasses] = useState<SchoolClassSummary[]>([]);
  const [teachers, setTeachers] = useState<TeacherOption[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const overview = await classesService.listClasses();
      setClasses(overview.classes);
      setTeachers(overview.teachers);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load().catch(notifyError);
  }, [load, notifyError]);

  const createClass = async (payload: SchoolClassPayload) => {
    await classesService.createClass(payload);
    notify('success', `Added ${payload.gradeName} - ${payload.sectionName} (${payload.academicYear})`);
    await load();
  };

  const updateClass = async (classId: string, payload: SchoolClassPayload) => {
    await classesService.updateClass(classId, payload);
    notify('success', `Updated ${payload.gradeName} - ${payload.sectionName}`);
    await load();
  };

  const deleteClass = async (classId: string, label: string) => {
    await classesService.deleteClass(classId);
    notify('success', `Deleted ${label}`);
    await load();
  };

  return {
    classes,
    teachers,
    loading,
    createClass,
    updateClass,
    deleteClass,
  };
}
