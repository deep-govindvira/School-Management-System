export interface EnrollmentSummary {
  id: string;
  classId: string;
  className: string;
  academicYear: string;
  classTeacherName: string | null;
  studentUserId: string;
  studentName: string;
  studentEmail: string;
  parentUserId: string | null;
  parentName: string | null;
  parentEmail: string | null;
  rollNumber: string;
}

export interface ClassOption {
  id: string;
  label: string;
}

export interface UserOption {
  id: string;
  fullName: string;
  email: string;
}

export interface EnrollmentOverview {
  enrollments: EnrollmentSummary[];
  classes: ClassOption[];
  students: UserOption[];
  parents: UserOption[];
}

export interface CreateEnrollmentPayload {
  classId: string;
  studentUserId: string;
  parentUserId: string | null;
  rollNumber: string;
}

export interface UpdateEnrollmentPayload {
  classId: string;
  parentUserId: string | null;
  rollNumber: string;
}

export interface BulkEnrollRowPayload {
  studentEmail: string;
  classLabel: string;
  rollNumber: string;
  parentEmail: string | null;
}

export interface BulkEnrollPayload {
  items: BulkEnrollRowPayload[];
}
