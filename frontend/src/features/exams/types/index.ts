export interface ClassOption {
  id: string;
  label: string;
}

export interface StudentMarkRow {
  enrollmentId: string;
  rollNumber: string;
  studentName: string;
  studentEmail: string;
  markId: string | null;
  marksObtained: number | null;
  remarks: string | null;
}

export interface MarksSheetOverview {
  selectedClassId: string | null;
  examName: string;
  subjectName: string;
  maxMarks: number;
  students: StudentMarkRow[];
  classes: ClassOption[];
  knownExams: string[];
}

export interface SaveMarksSheetPayload {
  classId: string;
  examName: string;
  subjectName: string;
  maxMarks: number;
  entries: {
    enrollmentId: string;
    marksObtained: number | null;
    remarks: string | null;
  }[];
}

export interface MarkItemSummary {
  id: string;
  classId: string;
  className: string;
  enrollmentId: string;
  rollNumber: string;
  studentName: string;
  examName: string;
  subjectName: string;
  marksObtained: number;
  maxMarks: number;
  pct: number;
  grade: string;
  remarks: string | null;
}

export interface StudentExamSummary {
  enrollmentId: string;
  studentName: string;
  rollNumber: string;
  className: string;
  examName: string;
  subjectCount: number;
  totalObtained: number;
  totalMax: number;
  overallPct: number;
  overallGrade: string;
}

export interface ReportCardOverview {
  items: MarkItemSummary[];
  studentSummaries: StudentExamSummary[];
  classes: ClassOption[];
  examNames: string[];
}
