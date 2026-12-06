export interface TeacherOption {
  id: string;
  fullName: string;
  email: string;
}

export interface SchoolClassSummary {
  id: string;
  gradeName: string;
  sectionName: string;
  academicYear: string;
  capacity: number;
  classTeacherId: string | null;
  classTeacherName: string | null;
  classTeacherEmail: string | null;
  isMyClass: boolean;
}

export interface ClassesOverview {
  classes: SchoolClassSummary[];
  teachers: TeacherOption[];
}

export interface SchoolClassPayload {
  gradeName: string;
  sectionName: string;
  academicYear: string;
  classTeacherId: string | null;
  capacity: number;
}
