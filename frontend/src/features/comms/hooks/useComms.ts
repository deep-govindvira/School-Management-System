import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../auth';
import { useWorkspace } from '../../../store/workspaceStore';
import { commsService } from '../services/commsService';
import type { AnnouncementDto, AuditLogDto, NotificationDeliveryDto } from '../types';

export function useComms() {
  const { hasPerm } = useAuth();
  const { notify, notifyError } = useWorkspace();
  const [announcements, setAnnouncements] = useState<AnnouncementDto[]>([]);
  const [deliveries, setDeliveries] = useState<NotificationDeliveryDto[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogDto[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [ann, notifs] = await Promise.all([
        commsService.listAnnouncements(),
        commsService.listNotifications(),
      ]);
      setAnnouncements(ann);
      setDeliveries(notifs);
      if (hasPerm('AUDIT_READ')) {
        setAuditLogs(await commsService.listAuditLogs());
      }
    } finally {
      setLoading(false);
    }
  }, [hasPerm]);

  useEffect(() => {
    void load().catch(notifyError);
  }, [load, notifyError]);

  const publishAnnouncement = async (title: string, body: string) => {
    await commsService.publishAnnouncement(title, body);
    notify('success', 'Announcement published and queued for email delivery');
    setAnnouncements(await commsService.listAnnouncements());
    window.setTimeout(() => void commsService.listNotifications().then(setDeliveries), 1500);
  };

  const refreshDeliveries = async () => {
    setDeliveries(await commsService.listNotifications());
  };

  return {
    announcements,
    deliveries,
    auditLogs,
    loading,
    publishAnnouncement,
    refreshDeliveries,
  };
}
