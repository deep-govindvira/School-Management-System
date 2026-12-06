import { httpRequest } from '../../../services/api';
import type { CreateRemarkPayload, RemarkOverview, StudentRemarkSummary } from '../types';

export const remarksService = {
  list: () => httpRequest<RemarkOverview>('/api/v1/school/remarks'),

  create: (payload: CreateRemarkPayload) =>
    httpRequest<StudentRemarkSummary>('/api/v1/school/remarks', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  acknowledge: (remarkId: string) =>
    httpRequest<StudentRemarkSummary>(`/api/v1/school/remarks/${remarkId}/acknowledge`, {
      method: 'PUT',
    }),

  remove: (remarkId: string) =>
    httpRequest<void>(`/api/v1/school/remarks/${remarkId}`, {
      method: 'DELETE',
    }),
};
