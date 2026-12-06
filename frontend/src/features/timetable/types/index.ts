export type DayOfWeek = 'MONDAY' | 'TUESDAY' | 'WEDNESDAY' | 'THURSDAY' | 'FRIDAY' | 'SATURDAY';

export interface TimetableSlotSummary {
  id: string;
  classId: string;
  className: string;
  dayOfWeek: DayOfWeek;
  periodNo: number;
  startTime: string;
  endTime: string;
  subjectName: string;
  teacherName: string | null;
  room: string | null;
  isMySlot: boolean;
}

export interface ClassOption {
  id: string;
  label: string;
}

export interface TeacherOption {
  id: string;
  fullName: string;
}

export interface TimetableOverview {
  selectedClassId: string | null;
  slots: TimetableSlotSummary[];
  classes: ClassOption[];
  teachers: TeacherOption[];
}

export interface CreateTimetableSlotPayload {
  classId: string;
  dayOfWeek: DayOfWeek;
  periodNo: number;
  startTime: string;
  endTime: string;
  subjectName: string;
  teacherUserId: string | null;
  room: string | null;
}
