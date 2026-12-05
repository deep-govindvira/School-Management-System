export interface TenantSummary {
  id: string;
  slug: string;
  name: string;
  timezone: string;
  currency: string;
  status: string;
  subscriptionPlan: string;
  subscriptionStatus: string;
  maxStudents: number;
}

export interface LoginResponse {
  idToken: string;
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  tenant: TenantSummary;
}

export interface DashboardStats {
  activeStudents: number;
  sections: number;
  pendingFeesMinor: number;
  todayAttendanceSessions: number;
}

export interface MeResponse {
  userId: string;
  email: string;
  fullName: string;
  roles: string[];
  permissions: string[];
  tenant: TenantSummary;
  enabledFeatures: string[];
  assignedSectionIds: string[];
  linkedStudentIds: string[];
  stats: DashboardStats;
}

export interface AcademicYearDto {
  id: string;
  campusId: string;
  name: string;
  startDate: string;
  endDate: string;
  status: string;
}

export interface TermDto {
  id: string;
  academicYearId: string;
  name: string;
  sequenceOrder: number;
  startDate: string;
  endDate: string;
  isLocked: boolean;
}

export interface GradeLevelDto {
  id: string;
  campusId: string;
  code: string;
  name: string;
  sortOrder: number;
}

export interface SectionDto {
  id: string;
  academicYearId: string;
  gradeLevelId: string;
  gradeName: string;
  name: string;
  capacity: number;
  homeroomTeacher: string | null;
}

export interface StudentRowDto {
  id: string;
  admissionNo: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  gender: string | null;
  photoS3Key: string | null;
  status: string;
  enrollmentId: string | null;
  sectionId: string | null;
  sectionName: string | null;
  rollNumber: string | null;
}

export interface AttendanceRecordView {
  enrollmentId: string;
  studentId: string;
  admissionNo: string;
  studentName: string;
  rollNumber: string | null;
  status: string;
  remarks: string | null;
}

export interface AssessmentDto {
  id: string;
  termId: string;
  termName: string;
  sectionSubjectId: string;
  sectionName: string;
  subjectName: string;
  title: string;
  assessmentType: string;
  maxMarks: number;
  weightPct: number;
  dueDate: string | null;
}

export interface ScoreRowDto {
  enrollmentId: string;
  admissionNo: string;
  studentName: string;
  marksObtained: number | null;
  isAbsent: boolean;
  remarks: string | null;
}

export interface ReportCardDto {
  id: string;
  enrollmentId: string;
  studentName: string;
  termName: string;
  percentage: number | null;
  gpa: number | null;
  letterGrade: string | null;
  status: string;
  downloadUrl: string | null;
  publishedAt: string | null;
}

export interface FeeStructureDto {
  id: string;
  academicYearId: string;
  gradeLevelId: string;
  gradeName: string;
  name: string;
  amountMinor: number;
  currency: string;
  frequency: string;
}

export interface InvoiceDto {
  id: string;
  invoiceNo: string;
  enrollmentId: string;
  studentName: string;
  totalMinor: number;
  paidMinor: number;
  balanceMinor: number;
  currency: string;
  dueDate: string;
  status: string;
}

export interface LedgerEntryDto {
  id: string;
  invoiceNo: string;
  entryType: string;
  amountMinor: number;
  reference: string | null;
  postedAt: string;
}

export interface AnnouncementDto {
  id: string;
  title: string;
  body: string;
  audienceScope: string;
  authorName: string;
  publishedAt: string;
}

export interface NotificationDeliveryDto {
  id: string;
  recipientEmail: string;
  channel: string;
  subject: string;
  status: string;
  providerMsgId: string | null;
  createdAt: string;
}

export interface AuditLogDto {
  id: string;
  actorEmail: string;
  action: string;
  entityType: string;
  entityId: string | null;
  detailsJson: string | null;
  createdAt: string;
}

export interface BookDto {
  id: string;
  isbn: string;
  title: string;
  author: string;
  totalCopies: number;
  availableCopies: number;
}

export interface LoanDto {
  id: string;
  bookId: string;
  bookTitle: string;
  studentId: string;
  studentName: string;
  issuedAt: string;
  dueDate: string;
  returnedAt: string | null;
  status: string;
  fineMinor: number;
  finePaid: boolean;
}

export interface PlatformConfigDto {
  key: string;
  value: string;
}

export interface UserSummaryDto {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  status: string;
  roles: string;
}

export interface SubjectDto {
  id: string;
  code: string;
  name: string;
  isElective: boolean;
}

export interface AllocationDto {
  id: string;
  sectionId: string;
  sectionName: string;
  subjectId: string;
  subjectName: string;
  teacherId: string;
  teacherName: string;
}

export interface TimetableSlotDto {
  id: string;
  sectionId: string;
  sectionName: string;
  subjectName: string;
  teacherName: string;
  dayOfWeek: string;
  periodNo: number;
  startTime: string;
  endTime: string;
  room: string | null;
}

export interface HomeworkDto {
  id: string;
  sectionSubjectId: string;
  sectionName: string;
  subjectName: string;
  title: string;
  description: string;
  dueDate: string;
  assignedBy: string;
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

export interface StudentScoreDetailDto {
  studentName: string;
  subjectName: string;
  assessmentTitle: string;
  assessmentType: string;
  marksObtained: number | null;
  maxMarks: number;
  isAbsent: boolean;
}

export interface StudentPerformanceDto {
  enrollmentId: string;
  admissionNo: string;
  studentName: string;
  sectionName: string;
  attendancePct: number;
  avgScorePct: number;
}

export interface SchoolSummaryReportDto {
  totalStudents: number;
  totalTeachers: number;
  pendingLeaveApprovals: number;
  overallAttendancePct: number;
  overallMarksPct: number;
}

export interface ExpenseDto {
  id: string;
  category: string;
  description: string;
  amountMinor: number;
  currency: string;
  expenseDate: string;
  recordedByName: string;
}

export interface FinancialReportDto {
  totalInvoicedMinor: number;
  totalCollectedMinor: number;
  totalPendingMinor: number;
  totalExpensesMinor: number;
  netCashFlowMinor: number;
}

export interface CampusDto {
  id: string;
  code: string;
  name: string;
  address: string | null;
  timezone: string;
  isActive: boolean;
}
