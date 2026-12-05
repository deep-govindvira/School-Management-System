import { useAuth } from '../../auth';
import { useWorkspace } from '../../../store/workspaceStore';
import { AnnouncementsView } from '../components/AnnouncementsView';
import { AuditTrailTable } from '../components/AuditTrailTable';
import { useComms } from '../hooks/useComms';

export function CommsPage() {
  const { hasPerm } = useAuth();
  const { notifyError } = useWorkspace();
  const { announcements, deliveries, auditLogs, publishAnnouncement, refreshDeliveries } = useComms();

  return (
    <>
      <AnnouncementsView
        announcements={announcements}
        deliveries={deliveries}
        canWrite={hasPerm('ANNOUNCEMENT_WRITE')}
        onPublish={(title, body) => publishAnnouncement(title, body).catch(notifyError)}
        onRefreshDeliveries={() => void refreshDeliveries().catch(notifyError)}
      />

      {hasPerm('AUDIT_READ') && <AuditTrailTable auditLogs={auditLogs} />}
    </>
  );
}
