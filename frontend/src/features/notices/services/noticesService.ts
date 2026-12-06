import { httpRequest } from '../../../services/api';
import type { NoticePayload, NoticeSummary } from '../types';

export const noticesService = {
  listNotices: () => httpRequest<NoticeSummary[]>('/api/v1/school/notices'),

  createNotice: (payload: NoticePayload) =>
    httpRequest<NoticeSummary>('/api/v1/school/notices', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateNotice: (noticeId: string, payload: NoticePayload) =>
    httpRequest<NoticeSummary>(`/api/v1/school/notices/${noticeId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteNotice: (noticeId: string) =>
    httpRequest<void>(`/api/v1/school/notices/${noticeId}`, {
      method: 'DELETE',
    }),
};
