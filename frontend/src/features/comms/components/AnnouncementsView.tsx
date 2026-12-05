import { useState, type FormEvent } from 'react';
import { Badge } from '../../../components/common/Badge';
import { Button } from '../../../components/common/Button';
import { Card } from '../../../components/common/Card';
import { Input } from '../../../components/common/Input';
import { formatDateTime } from '../../../utils/formatDate';
import type { AnnouncementDto, NotificationDeliveryDto } from '../types';

interface AnnouncementsViewProps {
  announcements: AnnouncementDto[];
  deliveries: NotificationDeliveryDto[];
  canWrite: boolean;
  onPublish: (title: string, body: string) => Promise<void>;
  onRefreshDeliveries: () => void;
}

export function AnnouncementsView({
  announcements,
  deliveries,
  canWrite,
  onPublish,
  onRefreshDeliveries,
}: AnnouncementsViewProps) {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    await onPublish(title, body);
    setTitle('');
    setBody('');
  }

  return (
    <>
      {canWrite && (
        <Card title="Publish School Announcement">
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <Input placeholder="Announcement Title" value={title} onChange={(e) => setTitle(e.target.value)} required />
            <textarea rows={3} placeholder="Message body..." value={body} onChange={(e) => setBody(e.target.value)} required />
            <div>
              <Button variant="primary" type="submit">Publish &amp; Send Email Alerts</Button>
            </div>
          </form>
        </Card>
      )}

      <Card title="Announcements">
        {announcements.length === 0 ? (
          <p style={{ color: 'var(--muted)' }}>No announcements yet.</p>
        ) : (
          announcements.map((a) => (
            <div key={a.id} style={{ padding: '10px 0', borderBottom: '1px solid var(--border)' }}>
              <strong>{a.title}</strong> <Badge>{a.audienceScope}</Badge>
              <div style={{ fontSize: '0.88rem', marginTop: 4 }}>{a.body}</div>
              <small style={{ color: 'var(--muted)' }}>
                By {a.authorName} · {formatDateTime(a.publishedAt)}
              </small>
            </div>
          ))
        )}
      </Card>

      <Card
        title="Email Delivery Log"
        actions={<Button size="sm" onClick={onRefreshDeliveries}>Refresh</Button>}
      >
        <table>
          <thead>
            <tr>
              <th>Recipient</th>
              <th>Subject</th>
              <th>Channel</th>
              <th>Status</th>
              <th>Delivery Ref</th>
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
      </Card>
    </>
  );
}
