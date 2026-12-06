import { httpRequest } from '../../../services/api';
import type { ClassesOverview, SchoolClassPayload, SchoolClassSummary } from '../types';

export const classesService = {
  listClasses: () => httpRequest<ClassesOverview>('/api/v1/school/classes'),

  createClass: (payload: SchoolClassPayload) =>
    httpRequest<SchoolClassSummary>('/api/v1/school/classes', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateClass: (classId: string, payload: SchoolClassPayload) =>
    httpRequest<SchoolClassSummary>(`/api/v1/school/classes/${classId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteClass: (classId: string) =>
    httpRequest<void>(`/api/v1/school/classes/${classId}`, {
      method: 'DELETE',
    }),
};
