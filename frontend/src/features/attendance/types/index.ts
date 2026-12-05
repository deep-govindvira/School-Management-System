export interface AttendanceRecordView {
  enrollmentId: string;
  studentId: string;
  admissionNo: string;
  studentName: string;
  rollNumber: string | null;
  status: string;
  remarks: string | null;
}

export interface LeaveRequestDto {
  id: string;
  enrollmentId: string;
  studentName: string;
  startDate: string;
  endDate: string;
  reason: string;
  status: string;
}

export interface MyAttendanceDto {
  sessionDate: string;
  sectionName: string;
  studentName: string;
  status: string;
  remarks: string | null;
}
