import { httpRequest } from '../../../services/api';
import type { AnnouncementDto, AuditLogDto, NotificationDeliveryDto } from '../types';

export const commsService = {
  listAnnouncements: () => httpRequest<AnnouncementDto[]>('/api/v1/announcements'),
  publishAnnouncement: (title: string, body: string, audienceScope = 'SCHOOL') =>
    httpRequest<AnnouncementDto>('/api/v1/announcements', {
      method: 'POST',
      body: JSON.stringify({ title, body, audienceScope }),
    }),
  listNotifications: () => httpRequest<NotificationDeliveryDto[]>('/api/v1/notifications'),
  listAuditLogs: () => httpRequest<AuditLogDto[]>('/api/v1/platform/audit-logs'),
};
