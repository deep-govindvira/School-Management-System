import { useCallback, useEffect, useState } from 'react';
import { useWorkspace } from '../../../store/workspaceStore';
import { attendanceService } from '../services/attendanceService';
import type {
  ClassOption,
  MyAttendanceOverview,
  SaveAttendancePayload,
  StudentAttendanceRow,
} from '../types';

export function useAttendance(canMark: boolean) {
  const { notify, notifyError } = useWorkspace();
  const [selectedClassId, setSelectedClassId] = useState('');
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().slice(0, 10));
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [students, setStudents] = useState<StudentAttendanceRow[]>([]);
  const [myOverview, setMyOverview] = useState<MyAttendanceOverview | null>(null);
  const [loading, setLoading] = useState(true);

  const loadSession = useCallback(async (classId?: string, date?: string) => {
    setLoading(true);
    try {
      const data = await attendanceService.getSession(classId, date);
      setSelectedClassId(data.selectedClassId ?? '');
      setSelectedDate(data.date);
      setClasses(data.classes);
      setStudents(data.students);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadMy = useCallback(async () => {
    setLoading(true);
    try {
      const data = await attendanceService.getMyAttendance();
      setMyOverview(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (canMark) {
      void loadSession(undefined, new Date().toISOString().slice(0, 10)).catch(notifyError);
    } else {
      void loadMy().catch(notifyError);
    }
  }, [canMark, loadSession, loadMy, notifyError]);

  const changeFilter = async (classId: string, date: string) => {
    await loadSession(classId || undefined, date).catch(notifyError);
  };

  const saveSession = async (payload: SaveAttendancePayload) => {
    const result = await attendanceService.saveSession(payload);
    notify(
      'success',
      `Saved attendance for ${payload.date}: ${result.presentCount} present, ${result.absentCount} absent (${result.totalMarked} total)`,
    );
    await loadSession(payload.classId, payload.date);
  };

  return {
    selectedClassId,
    selectedDate,
    classes,
    students,
    myOverview,
    loading,
    changeFilter,
    saveSession,
  };
}
