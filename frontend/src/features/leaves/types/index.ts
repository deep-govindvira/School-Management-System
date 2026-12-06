export type LeaveStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface LeaveSummary {
  id: string;
  enrollmentId: string;
  studentName: string;
  rollNumber: string;
  className: string;
  submittedByName: string;
  fromDate: string;
  toDate: string;
  reason: string;
  status: LeaveStatus;
  reviewNote: string | null;
  reviewedByName: string | null;
  reviewedAt: string | null;
}

export interface EnrollmentOption {
  id: string;
  label: string;
}

export interface LeaveOverview {
  leaves: LeaveSummary[];
  enrollments: EnrollmentOption[];
}

export interface CreateLeavePayload {
  enrollmentId: string;
  fromDate: string;
  toDate: string;
  reason: string;
}

export interface ReviewLeavePayload {
  status: 'APPROVED' | 'REJECTED';
  reviewNote: string | null;
}
