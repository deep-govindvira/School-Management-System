import { httpRequest } from '../../../services/api';
import type {
  BulkEnrollPayload,
  CreateEnrollmentPayload,
  EnrollmentOverview,
  EnrollmentSummary,
  UpdateEnrollmentPayload,
} from '../types';

export const enrollmentsService = {
  list: () => httpRequest<EnrollmentOverview>('/api/v1/school/enrollments'),

  create: (payload: CreateEnrollmentPayload) =>
    httpRequest<EnrollmentSummary>('/api/v1/school/enrollments', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  bulkEnroll: (payload: BulkEnrollPayload) =>
    httpRequest<{ enrolledCount: number }>('/api/v1/school/enrollments/bulk', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  update: (id: string, payload: UpdateEnrollmentPayload) =>
    httpRequest<EnrollmentSummary>(`/api/v1/school/enrollments/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  remove: (id: string) =>
    httpRequest<void>(`/api/v1/school/enrollments/${id}`, {
      method: 'DELETE',
    }),
};
