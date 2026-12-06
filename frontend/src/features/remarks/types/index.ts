export type RemarkCategory = 'ACADEMIC' | 'BEHAVIOR' | 'APPRECIATION' | 'PTM';

export interface StudentRemarkSummary {
  id: string;
  enrollmentId: string;
  studentName: string;
  rollNumber: string;
  className: string;
  authorName: string;
  category: RemarkCategory;
  note: string;
  acknowledgedAt: string | null;
  createdAt: string;
}

export interface EnrollmentOption {
  id: string;
  label: string;
}

export interface RemarkOverview {
  remarks: StudentRemarkSummary[];
  enrollments: EnrollmentOption[];
}

export interface CreateRemarkPayload {
  enrollmentId: string;
  category: RemarkCategory;
  note: string;
}
