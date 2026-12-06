import { httpRequest } from '../../../services/api';
import type { CreateLeavePayload, LeaveOverview, LeaveSummary, ReviewLeavePayload } from '../types';

export const leavesService = {
  list: () => httpRequest<LeaveOverview>('/api/v1/school/leaves'),

  submit: (payload: CreateLeavePayload) =>
    httpRequest<LeaveSummary>('/api/v1/school/leaves', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  review: (leaveId: string, payload: ReviewLeavePayload) =>
    httpRequest<LeaveSummary>(`/api/v1/school/leaves/${leaveId}/review`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  remove: (leaveId: string) =>
    httpRequest<void>(`/api/v1/school/leaves/${leaveId}`, {
      method: 'DELETE',
    }),
};
