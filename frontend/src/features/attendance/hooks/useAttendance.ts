import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../auth';
import { useWorkspace } from '../../../store/workspaceStore';
import { todayIsoDate } from '../../../utils/formatDate';
import { attendanceService } from '../services/attendanceService';
import type { AttendanceRecordView, MyAttendanceDto } from '../types';

export function useAttendance() {
  const { me, hasPerm } = useAuth();
  const { selectedSectionId, notify, notifyError } = useWorkspace();
  const [attendanceDate, setAttendanceDate] = useState(() => todayIsoDate());
  const [attendanceRows, setAttendanceRows] = useState<AttendanceRecordView[]>([]);
  const [myAttendance, setMyAttendance] = useState<MyAttendanceDto[]>([]);
  const [loading, setLoading] = useState(false);

  const loadAttendance = useCallback(async () => {
    if (!me) return;
    setLoading(true);
    try {
      if (hasPerm('ATTENDANCE_MARK') && selectedSectionId) {
        setAttendanceRows(await attendanceService.getAttendanceSession(selectedSectionId, attendanceDate));
      }
      if (me.roles.includes('STUDENT') || me.roles.includes('PARENT')) {
        setMyAttendance(await attendanceService.getMyAttendance());
      }
    } finally {
      setLoading(false);
    }
  }, [me, hasPerm, selectedSectionId, attendanceDate]);

  useEffect(() => {
    void loadAttendance().catch(notifyError);
  }, [loadAttendance, notifyError]);

  const saveAttendance = async () => {
    if (!selectedSectionId) return;
    const entries = attendanceRows.map((r) => ({
      enrollmentId: r.enrollmentId,
      status: r.status === 'UNMARKED' ? 'PRESENT' : r.status,
    }));
    const res = await attendanceService.markAttendance(selectedSectionId, attendanceDate, entries);
    notify(
      'success',
      `Attendance saved (${res.presentCount} present, ${res.absentCount} absent — guardian alerts queued)`
    );
  };

  return {
    attendanceDate,
    setAttendanceDate,
    attendanceRows,
    setAttendanceRows,
    myAttendance,
    loading,
    saveAttendance,
  };
}
