export interface FeeBillSummary {
  id: string;
  billNo: string;
  title: string;
  studentName: string;
  rollNumber: string;
  className: string;
  amountMinor: number;
  dueDate: string;
  status: 'PENDING' | 'PAID';
  paidAt: string | null;
  paymentRef: string | null;
}

export interface EnrollmentOption {
  id: string;
  label: string;
}

export interface ClassOption {
  id: string;
  label: string;
}

export interface FeeLedgerOverview {
  totalBilledMinor: number;
  collectedMinor: number;
  pendingMinor: number;
  bills: FeeBillSummary[];
  enrollments: EnrollmentOption[];
  classes: ClassOption[];
}

export interface CreateFeeBillPayload {
  enrollmentId: string;
  title: string;
  amountInr: number;
  dueDate: string;
}

export interface BulkClassFeePayload {
  classId: string;
  title: string;
  amountInr: number;
  dueDate: string;
}
