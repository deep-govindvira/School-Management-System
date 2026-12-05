import type {
  AcademicYearDto,
  AllocationDto,
  AnnouncementDto,
  AssessmentDto,
  AttendanceRecordView,
  AuditLogDto,
  BookDto,
  CampusDto,
  ExpenseDto,
  FeeStructureDto,
  FinancialReportDto,
  GradeLevelDto,
  HomeworkDto,
  InvoiceDto,
  LeaveRequestDto,
  LedgerEntryDto,
  LoanDto,
  LoginResponse,
  MeResponse,
  MyAttendanceDto,
  NotificationDeliveryDto,
  PlatformConfigDto,
  ReportCardDto,
  SchoolSummaryReportDto,
  ScoreRowDto,
  SectionDto,
  StudentPerformanceDto,
  StudentRowDto,
  StudentScoreDetailDto,
  SubjectDto,
  TenantSummary,
  TermDto,
  TimetableSlotDto,
  UserSummaryDto,
} from '../types';

export interface AuthSession {
  idToken: string;
  tenantSlug: string;
}

const SESSION_KEY = 'sms_auth_session';

export function loadSession(): AuthSession | null {
  const raw = localStorage.getItem(SESSION_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AuthSession;
  } catch {
    return null;
  }
}

export function saveSession(session: AuthSession | null): void {
  if (!session) {
    localStorage.removeItem(SESSION_KEY);
  } else {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  session: AuthSession | null = loadSession()
): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (session?.idToken) {
    headers.set('Authorization', `Bearer ${session.idToken}`);
    headers.set('X-Tenant-Slug', session.tenantSlug);
  }

  const res = await fetch(path, { ...options, headers });
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const problem = await res.json();
      message = problem.detail || problem.title || problem.message || message;
    } catch {
      // ignore non-json error body
    }
    throw new Error(message);
  }
  if (res.status === 204) {
    return undefined as T;
  }
  return res.json() as Promise<T>;
}

export const api = {
  login: (tenantSlug: string, email: string, password: string) =>
    request<LoginResponse>(
      '/api/v1/auth/login',
      { method: 'POST', body: JSON.stringify({ tenantSlug, email, password }) },
      null
    ),

  me: () => request<MeResponse>('/api/v1/me'),
  listAcademicYears: () => request<AcademicYearDto[]>('/api/v1/academic/years'),
  listTerms: () => request<TermDto[]>('/api/v1/academic/terms'),
  listGrades: () => request<GradeLevelDto[]>('/api/v1/academic/grades'),
  listSections: () => request<SectionDto[]>('/api/v1/academic/sections'),

  listStudents: (sectionId?: string) =>
    request<StudentRowDto[]>(
      sectionId ? `/api/v1/students?sectionId=${encodeURIComponent(sectionId)}` : '/api/v1/students'
    ),
  enrollStudent: (payload: Record<string, unknown>) =>
    request<StudentRowDto>('/api/v1/students', { method: 'POST', body: JSON.stringify(payload) }),

  presignUpload: (module: 'students' | 'leave-requests' | 'assignments', fileName: string, contentType: string) =>
    request<{ url: string; objectKey: string; expiresInSeconds: number }>('/api/v1/documents/presign-upload', {
      method: 'POST',
      body: JSON.stringify({ module, fileName, contentType }),
    }),
  presignDownload: (objectKey: string) =>
    request<{ url: string; objectKey: string }>(
      `/api/v1/documents/presign-download?objectKey=${encodeURIComponent(objectKey)}`
    ),

  getAttendanceSession: (sectionId: string, date: string) =>
    request<AttendanceRecordView[]>(
      `/api/v1/attendance/sessions?sectionId=${encodeURIComponent(sectionId)}&date=${encodeURIComponent(date)}`
    ),
  markAttendance: (sectionId: string, sessionDate: string, entries: { enrollmentId: string; status: string; remarks?: string }[]) =>
    request<{ sessionId: string; totalMarked: number; presentCount: number; absentCount: number }>(
      '/api/v1/attendance/sessions',
      { method: 'POST', body: JSON.stringify({ sectionId, sessionDate, entries }) }
    ),

  listAssessments: () => request<AssessmentDto[]>('/api/v1/gradebook/assessments'),
  getAssessmentScores: (assessmentId: string) =>
    request<ScoreRowDto[]>(`/api/v1/gradebook/assessments/${assessmentId}/scores`),
  saveScoresBulk: (assessmentId: string, scores: { enrollmentId: string; marksObtained: number | null; isAbsent: boolean; remarks?: string }[]) =>
    request<{ savedCount: number }>(`/api/v1/gradebook/assessments/${assessmentId}/scores/bulk`, {
      method: 'PUT',
      body: JSON.stringify({ scores }),
    }),
  generateReportCards: (termId: string) =>
    request<{ queuedCount: number; status: string }>(`/api/v1/gradebook/terms/${termId}/report-cards/generate`, {
      method: 'POST',
    }),
  listReportCards: () => request<ReportCardDto[]>('/api/v1/gradebook/report-cards'),

  listFeeStructures: () => request<FeeStructureDto[]>('/api/v1/billing/fee-structures'),
  listInvoices: () => request<InvoiceDto[]>('/api/v1/billing/invoices'),
  batchGenerateInvoices: (feeStructureId: string, termId: string, dueDate: string) =>
    request<{ generatedCount: number }>('/api/v1/billing/invoices/batch-generate', {
      method: 'POST',
      body: JSON.stringify({ feeStructureId, termId, dueDate }),
    }),
  checkoutPayment: (invoiceId: string, amountMinor: number) =>
    request<{ paymentId: string; status: string; gatewayTxId: string }>('/api/v1/billing/payments/checkout', {
      method: 'POST',
      headers: { 'Idempotency-Key': crypto.randomUUID() },
      body: JSON.stringify({ invoiceId, amountMinor }),
    }),
  listLedger: () => request<LedgerEntryDto[]>('/api/v1/billing/ledger'),

  listAnnouncements: () => request<AnnouncementDto[]>('/api/v1/announcements'),
  publishAnnouncement: (title: string, body: string, audienceScope = 'SCHOOL') =>
    request<AnnouncementDto>('/api/v1/announcements', {
      method: 'POST',
      body: JSON.stringify({ title, body, audienceScope }),
    }),
  listNotifications: () => request<NotificationDeliveryDto[]>('/api/v1/notifications'),
  listAuditLogs: () => request<AuditLogDto[]>('/api/v1/platform/audit-logs'),

  listAllTenants: () => request<TenantSummary[]>('/api/v1/platform/tenants'),
  createTenant: (slug: string, name: string, timezone = 'UTC', currency = 'USD') =>
    request<TenantSummary>('/api/v1/platform/tenants', {
      method: 'POST',
      body: JSON.stringify({ slug, name, timezone, currency }),
    }),
  updateSubscription: (tenantId: string, subscriptionPlan: string, subscriptionStatus: string, maxStudents: number) =>
    request<TenantSummary>(`/api/v1/platform/tenants/${tenantId}/subscription`, {
      method: 'PUT',
      body: JSON.stringify({ subscriptionPlan, subscriptionStatus, maxStudents }),
    }),
  provisionSchoolAdmin: (tenantId: string, email: string, fullName: string, password: string) =>
    request<{ userId: string; email: string; role: string }>(`/api/v1/platform/tenants/${tenantId}/school-admins`, {
      method: 'POST',
      body: JSON.stringify({ email, fullName, password }),
    }),
  listPlatformConfig: () => request<PlatformConfigDto[]>('/api/v1/platform/config'),
  updatePlatformConfig: (key: string, value: string) =>
    request<PlatformConfigDto>(`/api/v1/platform/config/${encodeURIComponent(key)}`, {
      method: 'PUT',
      body: JSON.stringify({ value }),
    }),
  updateSchoolSettings: (name: string, timezone: string, currency: string) =>
    request<TenantSummary>('/api/v1/platform/settings', {
      method: 'PUT',
      body: JSON.stringify({ name, timezone, currency }),
    }),
  listCampuses: () => request<CampusDto[]>('/api/v1/platform/campuses'),
  listUsers: () => request<UserSummaryDto[]>('/api/v1/users'),
  createUser: (payload: { email: string; fullName: string; phone?: string; roleCode: string; campusId: string; temporaryPassword: string }) =>
    request<UserSummaryDto>('/api/v1/users', { method: 'POST', body: JSON.stringify(payload) }),

  createAcademicYear: (campusId: string, name: string, startDate: string, endDate: string) =>
    request<AcademicYearDto>('/api/v1/academic/years', {
      method: 'POST',
      body: JSON.stringify({ campusId, name, startDate, endDate }),
    }),
  activateAcademicYear: (yearId: string) =>
    request<AcademicYearDto>(`/api/v1/academic/years/${yearId}/activate`, { method: 'POST' }),
  toggleTermLock: (termId: string, locked: boolean) =>
    request<TermDto>(`/api/v1/academic/terms/${termId}/lock?locked=${locked}`, { method: 'POST' }),
  createSection: (academicYearId: string, gradeLevelId: string, name: string, capacity: number) =>
    request<SectionDto>('/api/v1/academic/sections', {
      method: 'POST',
      body: JSON.stringify({ academicYearId, gradeLevelId, name, capacity }),
    }),
  listSubjects: () => request<SubjectDto[]>('/api/v1/academic/subjects'),
  createSubject: (code: string, name: string, isElective = false) =>
    request<SubjectDto>('/api/v1/academic/subjects', {
      method: 'POST',
      body: JSON.stringify({ code, name, isElective }),
    }),
  listAllocations: () => request<AllocationDto[]>('/api/v1/academic/allocations'),
  assignTeacher: (academicYearId: string, sectionId: string, subjectId: string, teacherId: string) =>
    request<AllocationDto>('/api/v1/academic/allocations', {
      method: 'POST',
      body: JSON.stringify({ academicYearId, sectionId, subjectId, teacherId }),
    }),
  listTimetable: (sectionId?: string) =>
    request<TimetableSlotDto[]>(sectionId ? `/api/v1/academic/timetable?sectionId=${encodeURIComponent(sectionId)}` : '/api/v1/academic/timetable'),
  upsertTimetableSlot: (payload: { sectionId: string; subjectId: string; teacherId: string; dayOfWeek: string; periodNo: number; startTime: string; endTime: string; room?: string }) =>
    request<TimetableSlotDto>('/api/v1/academic/timetable', { method: 'POST', body: JSON.stringify(payload) }),
  listHomework: () => request<HomeworkDto[]>('/api/v1/academic/homework'),
  createHomework: (sectionSubjectId: string, title: string, description: string, dueDate: string) =>
    request<HomeworkDto>('/api/v1/academic/homework', {
      method: 'POST',
      body: JSON.stringify({ sectionSubjectId, title, description, dueDate }),
    }),

  listLeaveRequests: () => request<LeaveRequestDto[]>('/api/v1/attendance/leave-requests'),
  decideLeaveRequest: (leaveId: string, status: 'APPROVED' | 'REJECTED') =>
    request<LeaveRequestDto>(`/api/v1/attendance/leave-requests/${leaveId}/decision`, {
      method: 'POST',
      body: JSON.stringify({ status }),
    }),
  getMyAttendance: () => request<MyAttendanceDto[]>('/api/v1/attendance/my-records'),
  getMyScores: () => request<StudentScoreDetailDto[]>('/api/v1/gradebook/my-scores'),
  getStudentPerformance: (sectionId?: string) =>
    request<StudentPerformanceDto[]>(sectionId ? `/api/v1/gradebook/performance?sectionId=${encodeURIComponent(sectionId)}` : '/api/v1/gradebook/performance'),
  getSchoolSummary: () => request<SchoolSummaryReportDto>('/api/v1/gradebook/school-summary'),

  listExpenses: () => request<ExpenseDto[]>('/api/v1/billing/expenses'),
  createExpense: (category: string, description: string, amountMinor: number, currency: string, expenseDate: string) =>
    request<ExpenseDto>('/api/v1/billing/expenses', {
      method: 'POST',
      body: JSON.stringify({ category, description, amountMinor, currency, expenseDate }),
    }),
  getFinancialReport: () => request<FinancialReportDto>('/api/v1/billing/financial-report'),

  listBooks: () => request<BookDto[]>('/api/v1/library/books'),
  addBook: (isbn: string, title: string, author: string, totalCopies: number) =>
    request<BookDto>('/api/v1/library/books', {
      method: 'POST',
      body: JSON.stringify({ isbn, title, author, totalCopies }),
    }),
  listLoans: () => request<LoanDto[]>('/api/v1/library/loans'),
  issueBook: (bookId: string, studentId: string, dueDate: string) =>
    request<LoanDto>('/api/v1/library/loans', {
      method: 'POST',
      body: JSON.stringify({ bookId, studentId, dueDate }),
    }),
  returnBook: (loanId: string) =>
    request<LoanDto>(`/api/v1/library/loans/${loanId}/return`, { method: 'POST' }),
  assessFine: (loanId: string, fineMinor: number) =>
    request<LoanDto>(`/api/v1/library/loans/${loanId}/assess-fine`, {
      method: 'POST',
      body: JSON.stringify({ fineMinor }),
    }),
  payFine: (loanId: string) =>
    request<LoanDto>(`/api/v1/library/loans/${loanId}/pay-fine`, { method: 'POST' }),
};
