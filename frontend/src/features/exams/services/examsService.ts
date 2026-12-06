import { httpRequest } from '../../../services/api';
import type {
  MarksSheetOverview,
  ReportCardOverview,
  SaveMarksSheetPayload,
} from '../types';

export const examsService = {
  getSheet: (classId?: string, examName?: string, subjectName?: string) => {
    const params = new URLSearchParams();
    if (classId) params.set('classId', classId);
    if (examName) params.set('examName', examName);
    if (subjectName) params.set('subjectName', subjectName);
    const qs = params.toString();
    return httpRequest<MarksSheetOverview>(`/api/v1/school/exams/sheet${qs ? `?${qs}` : ''}`);
  },

  saveSheet: (payload: SaveMarksSheetPayload) =>
    httpRequest<{ savedCount: number }>('/api/v1/school/exams/sheet', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  getReportCards: (classId?: string, examName?: string) => {
    const params = new URLSearchParams();
    if (classId) params.set('classId', classId);
    if (examName) params.set('examName', examName);
    const qs = params.toString();
    return httpRequest<ReportCardOverview>(`/api/v1/school/exams/report-card${qs ? `?${qs}` : ''}`);
  },

  deleteMark: (markId: string) =>
    httpRequest<void>(`/api/v1/school/exams/${markId}`, {
      method: 'DELETE',
    }),
};
