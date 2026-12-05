import { ShieldCheck } from 'lucide-react';
import { Badge } from '../../../components/common/Badge';
import { Card } from '../../../components/common/Card';
import { formatAuditDetails, formatDateTime } from '../../../utils/formatDate';
import type { AuditLogDto } from '../types';

export function AuditTrailTable({ auditLogs }: { auditLogs: AuditLogDto[] }) {
  return (
    <Card
      title={
        <>
          <ShieldCheck size={17} style={{ verticalAlign: 'middle' }} /> Tenant Audit Trail
        </>
      }
    >
      <table>
        <thead>
          <tr>
            <th>Actor</th>
            <th>Action</th>
            <th>Entity</th>
            <th>Details</th>
            <th>Time</th>
          </tr>
        </thead>
        <tbody>
          {auditLogs.map((al) => {
            const items = formatAuditDetails(al.detailsJson);
            return (
              <tr key={al.id}>
                <td>{al.actorEmail}</td>
                <td><Badge tone="blue">{al.action}</Badge></td>
                <td>{al.entityType}</td>
                <td>
                  {items.length === 0 ? (
                    '—'
                  ) : (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {items.map((item) => (
                        <span key={item.label} className="badge" style={{ fontWeight: 500 }}>
                          <strong>{item.label}:</strong> {item.value}
                        </span>
                      ))}
                    </div>
                  )}
                </td>
                <td>{formatDateTime(al.createdAt)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Card>
  );
}
