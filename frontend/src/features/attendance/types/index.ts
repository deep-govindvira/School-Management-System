export type AttendanceStatus = 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED';

export interface ClassOption {
  id: string;
  label: string;
}

export interface StudentAttendanceRow {
  enrollmentId: string;
  rollNumber: string;
  studentName: string;
  studentEmail: string;
  status: AttendanceStatus;
  remarks: string | null;
}

export interface ClassAttendanceOverview {
  selectedClassId: string | null;
  date: string;
  students: StudentAttendanceRow[];
  classes: ClassOption[];
}

export interface SaveAttendancePayload {
  classId: string;
  date: string;
  entries: {
    enrollmentId: string;
    status: AttendanceStatus;
    remarks: string | null;
  }[];
}

export interface SaveAttendanceResult {
  presentCount: number;
  absentCount: number;
  totalMarked: number;
}

export interface MyAttendanceRecord {
  id: string;
  date: string;
  studentName: string;
  className: string;
  status: AttendanceStatus;
  remarks: string | null;
}

export interface MyAttendanceOverview {
  totalDays: number;
  attendedDays: number;
  attendancePct: number;
  records: MyAttendanceRecord[];
}
