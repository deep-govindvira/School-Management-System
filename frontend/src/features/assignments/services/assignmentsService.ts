import { httpRequest } from '../../../services/api';
import type { AssignmentSummary, AssignmentsOverview, CreateAssignmentPayload } from '../types';

export const assignmentsService = {
  list: (classId?: string) =>
    httpRequest<AssignmentsOverview>(
      classId
        ? `/api/v1/school/assignments?classId=${encodeURIComponent(classId)}`
        : '/api/v1/school/assignments',
    ),

  create: (payload: CreateAssignmentPayload) =>
    httpRequest<AssignmentSummary>('/api/v1/school/assignments', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  remove: (id: string) =>
    httpRequest<void>(`/api/v1/school/assignments/${id}`, {
      method: 'DELETE',
    }),
};
