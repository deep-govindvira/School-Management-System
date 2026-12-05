export interface AnnouncementDto {
  id: string;
  title: string;
  body: string;
  audienceScope: string;
  authorName: string;
  publishedAt: string;
}

export interface NotificationDeliveryDto {
  id: string;
  recipientEmail: string;
  channel: string;
  subject: string;
  status: string;
  providerMsgId: string | null;
  createdAt: string;
}

export interface AuditLogDto {
  id: string;
  actorEmail: string;
  action: string;
  entityType: string;
  entityId: string | null;
  detailsJson: string | null;
  createdAt: string;
}
