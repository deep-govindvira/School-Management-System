import { useState } from 'react';
import { Loader } from '../../../components/common/Loader';
import { useAuth } from '../../auth';
import { useWorkspace } from '../../../store/workspaceStore';
import { AnnouncementsView } from '../components/AnnouncementsView';
import { AuditTrailTable } from '../components/AuditTrailTable';
import { useComms } from '../hooks/useComms';

type CommsTab = 'notices' | 'emails' | 'activity';

export function CommsPage() {
  const { hasPerm } = useAuth();
  const { notifyError } = useWorkspace();
  const { announcements, deliveries, auditLogs, loading, publishAnnouncement, refreshDeliveries } = useComms();
  const [tab, setTab] = useState<CommsTab>('notices');

  const canWrite = hasPerm('ANNOUNCEMENT_WRITE');
  const canAudit = hasPerm('AUDIT_READ');

  return (
    <>
      <Loader loading={loading} message="Loading school notices..." />

      {(canWrite || canAudit) && (
        <ul className="nav nav-tabs mb-3">
          <li className="nav-item">
            <button
              type="button"
              className={`nav-link ${tab === 'notices' ? 'active fw-semibold' : ''}`}
              onClick={() => setTab('notices')}
            >
              School Notices ({announcements.length})
            </button>
          </li>
          <li className="nav-item">
            <button
              type="button"
              className={`nav-link ${tab === 'emails' ? 'active fw-semibold' : ''}`}
              onClick={() => setTab('emails')}
            >
              Sent Emails ({deliveries.length})
            </button>
          </li>
          {canAudit && (
            <li className="nav-item">
              <button
                type="button"
                className={`nav-link ${tab === 'activity' ? 'active fw-semibold' : ''}`}
                onClick={() => setTab('activity')}
              >
                Activity Log ({auditLogs.length})
              </button>
            </li>
          )}
        </ul>
      )}

      {(tab === 'notices' || tab === 'emails') && (
        <AnnouncementsView
          mode={tab}
          announcements={announcements}
          deliveries={deliveries}
          canWrite={canWrite}
          onPublish={(title, body) => publishAnnouncement(title, body).catch(notifyError)}
          onRefreshDeliveries={() => void refreshDeliveries().catch(notifyError)}
        />
      )}

      {tab === 'activity' && canAudit && <AuditTrailTable auditLogs={auditLogs} />}
    </>
  );
}
