import { httpRequest } from '../../../services/api';
import type { CreateTimetableSlotPayload, TimetableOverview, TimetableSlotSummary } from '../types';

export const timetableService = {
  getTimetable: (classId?: string) =>
    httpRequest<TimetableOverview>(
      classId ? `/api/v1/school/timetable?classId=${encodeURIComponent(classId)}` : '/api/v1/school/timetable',
    ),

  createSlot: (payload: CreateTimetableSlotPayload) =>
    httpRequest<TimetableSlotSummary>('/api/v1/school/timetable', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteSlot: (slotId: string) =>
    httpRequest<void>(`/api/v1/school/timetable/${slotId}`, {
      method: 'DELETE',
    }),
};
