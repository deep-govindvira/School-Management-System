import { httpRequest } from '../../../services/api';
import type {
  ClassAttendanceOverview,
  MyAttendanceOverview,
  SaveAttendancePayload,
  SaveAttendanceResult,
} from '../types';

export const attendanceService = {
  getSession: (classId?: string, date?: string) => {
    const params = new URLSearchParams();
    if (classId) params.set('classId', classId);
    if (date) params.set('date', date);
    const qs = params.toString();
    return httpRequest<ClassAttendanceOverview>(`/api/v1/school/attendance/session${qs ? `?${qs}` : ''}`);
  },

  saveSession: (payload: SaveAttendancePayload) =>
    httpRequest<SaveAttendanceResult>('/api/v1/school/attendance/session', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  getMyAttendance: () => httpRequest<MyAttendanceOverview>('/api/v1/school/attendance/my'),
};
