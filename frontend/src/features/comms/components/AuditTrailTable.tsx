import { Badge } from '../../../components/common/Badge';
import { Card } from '../../../components/common/Card';
import { formatAuditDetails, formatDateTime } from '../../../utils/formatDate';
import type { AuditLogDto } from '../types';

export function AuditTrailTable({ auditLogs }: { auditLogs: AuditLogDto[] }) {
  return (
    <Card
      title={
        <>
          <i className="bi bi-shield-check me-2" /> Tenant Audit Trail
        </>
      }
    >
      <div className="table-responsive">
        <table className="table table-hover align-middle mb-0">
          <thead className="table-light">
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
                      <div className="d-flex flex-wrap gap-1">
                        {items.map((item) => (
                          <span key={item.label} className="badge rounded-pill bg-secondary-subtle text-secondary-emphasis border border-secondary-subtle fw-normal">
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
      </div>
    </Card>
  );
}
