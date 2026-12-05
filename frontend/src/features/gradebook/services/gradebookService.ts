import { httpRequest } from '../../../services/api';
import type {
  AssessmentDto,
  ReportCardDto,
  SchoolSummaryReportDto,
  ScoreRowDto,
  StudentPerformanceDto,
  StudentScoreDetailDto,
} from '../types';

export const gradebookService = {
  listAssessments: () => httpRequest<AssessmentDto[]>('/api/v1/gradebook/assessments'),
  getAssessmentScores: (assessmentId: string) =>
    httpRequest<ScoreRowDto[]>(`/api/v1/gradebook/assessments/${assessmentId}/scores`),
  saveScoresBulk: (
    assessmentId: string,
    scores: { enrollmentId: string; marksObtained: number | null; isAbsent: boolean; remarks?: string }[]
  ) =>
    httpRequest<{ savedCount: number }>(`/api/v1/gradebook/assessments/${assessmentId}/scores/bulk`, {
      method: 'PUT',
      body: JSON.stringify({ scores }),
    }),
  generateReportCards: (termId: string) =>
    httpRequest<{ queuedCount: number; status: string }>(
      `/api/v1/gradebook/terms/${termId}/report-cards/generate`,
      { method: 'POST' }
    ),
  listReportCards: () => httpRequest<ReportCardDto[]>('/api/v1/gradebook/report-cards'),
  getMyScores: () => httpRequest<StudentScoreDetailDto[]>('/api/v1/gradebook/my-scores'),
  getStudentPerformance: (sectionId?: string) =>
    httpRequest<StudentPerformanceDto[]>(
      sectionId ? `/api/v1/gradebook/performance?sectionId=${encodeURIComponent(sectionId)}` : '/api/v1/gradebook/performance'
    ),
  getSchoolSummary: () => httpRequest<SchoolSummaryReportDto>('/api/v1/gradebook/school-summary'),
};
