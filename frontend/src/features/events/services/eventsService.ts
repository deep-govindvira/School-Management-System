import { httpRequest } from '../../../services/api';
import type { CreateSchoolEventPayload, SchoolEventSummary } from '../types';

export const eventsService = {
  list: () => httpRequest<SchoolEventSummary[]>('/api/v1/school/events'),

  create: (payload: CreateSchoolEventPayload) =>
    httpRequest<SchoolEventSummary>('/api/v1/school/events', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  remove: (eventId: string) =>
    httpRequest<void>(`/api/v1/school/events/${eventId}`, {
      method: 'DELETE',
    }),
};
