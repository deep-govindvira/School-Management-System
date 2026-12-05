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
