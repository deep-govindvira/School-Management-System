import { useState, type FormEvent } from 'react';
import { Badge } from '../../../components/common/Badge';
import { Button } from '../../../components/common/Button';
import { Card } from '../../../components/common/Card';
import { Input } from '../../../components/common/Input';
import { formatDateTime } from '../../../utils/formatDate';
import type { AnnouncementDto, NotificationDeliveryDto } from '../types';

interface AnnouncementsViewProps {
  mode?: 'notices' | 'emails';
  announcements: AnnouncementDto[];
  deliveries: NotificationDeliveryDto[];
  canWrite: boolean;
  onPublish: (title: string, body: string) => Promise<void>;
  onRefreshDeliveries: () => void;
}

export function AnnouncementsView({
  mode = 'notices',
  announcements,
  deliveries,
  canWrite,
  onPublish,
  onRefreshDeliveries,
}: AnnouncementsViewProps) {
  const [showCompose, setShowCompose] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    await onPublish(title, body);
    setTitle('');
    setBody('');
    setShowCompose(false);
  }

  return (
    <>
      {mode === 'notices' && (
        <>
          {canWrite && (
            <div className="d-flex justify-content-end mb-3">
              <Button
                variant={showCompose ? 'default' : 'primary'}
                onClick={() => setShowCompose((v) => !v)}
              >
                {showCompose ? 'Hide Form' : '+ Post New Notice'}
              </Button>
            </div>
          )}

          {canWrite && showCompose && (
            <Card title="Post School Notice">
              <form onSubmit={handleSubmit} className="d-flex flex-column gap-3">
                <Input placeholder="Notice Title" value={title} onChange={(e) => setTitle(e.target.value)} required />
                <textarea className="form-control" rows={3} placeholder="Write your message for parents, students, and teachers..." value={body} onChange={(e) => setBody(e.target.value)} required />
                <div>
                  <Button variant="primary" type="submit">Post Notice &amp; Send Email</Button>
                </div>
              </form>
            </Card>
          )}

          <Card title="School Notices">
            {announcements.length === 0 ? (
              <p className="text-secondary mb-0">No notices posted yet.</p>
            ) : (
              announcements.map((a) => (
                <div key={a.id} className="py-2 border-bottom">
                  <strong>{a.title}</strong> <Badge>{a.audienceScope}</Badge>
                  <div className="small mt-1">{a.body}</div>
                  <small className="text-secondary">
                    Posted by {a.authorName} &middot; {formatDateTime(a.publishedAt)}
                  </small>
                </div>
              ))
            )}
          </Card>
        </>
      )}

      {mode === 'emails' && (
        <Card
          title="Sent Emails"
          actions={<Button size="sm" onClick={onRefreshDeliveries}>Refresh</Button>}
        >
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th>Recipient</th>
                  <th>Subject</th>
                  <th>Channel</th>
                  <th>Status</th>
                  <th>Message ID</th>
                </tr>
              </thead>
              <tbody>
                {deliveries.map((d) => (
                  <tr key={d.id}>
                    <td>{d.recipientEmail}</td>
                    <td>{d.subject}</td>
                    <td>{d.channel}</td>
                    <td><Badge tone={d.status === 'SENT' ? 'green' : 'red'}>{d.status}</Badge></td>
                    <td><small>{d.providerMsgId ?? '—'}</small></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </>
  );
}
