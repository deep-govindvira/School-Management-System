import { httpRequest } from '../../../services/api';
import type { AttendanceRecordView, LeaveRequestDto, MyAttendanceDto } from '../types';

export const attendanceService = {
  getAttendanceSession: (sectionId: string, date: string) =>
    httpRequest<AttendanceRecordView[]>(
      `/api/v1/attendance/sessions?sectionId=${encodeURIComponent(sectionId)}&date=${encodeURIComponent(date)}`
    ),

  markAttendance: (
    sectionId: string,
    sessionDate: string,
    entries: { enrollmentId: string; status: string; remarks?: string }[]
  ) =>
    httpRequest<{ sessionId: string; totalMarked: number; presentCount: number; absentCount: number }>(
      '/api/v1/attendance/sessions',
      { method: 'POST', body: JSON.stringify({ sectionId, sessionDate, entries }) }
    ),

  listLeaveRequests: () => httpRequest<LeaveRequestDto[]>('/api/v1/attendance/leave-requests'),

  decideLeaveRequest: (leaveId: string, status: 'APPROVED' | 'REJECTED') =>
    httpRequest<LeaveRequestDto>(`/api/v1/attendance/leave-requests/${leaveId}/decision`, {
      method: 'POST',
      body: JSON.stringify({ status }),
    }),

  getMyAttendance: () => httpRequest<MyAttendanceDto[]>('/api/v1/attendance/my-records'),
};
