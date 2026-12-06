import { useState } from 'react';
import { Badge } from '../../../components/common/Badge';
import { Card } from '../../../components/common/Card';
import { Loader } from '../../../components/common/Loader';
import { downloadCsv } from '../../../utils/exportUtils';
import { useAudit } from '../hooks/useAudit';

function toneForAction(action: string): 'default' | 'green' | 'red' | 'amber' | 'blue' {
  if (action.includes('DELETE') || action.includes('REMOVE') || action.includes('SUSPEND')) return 'red';
  if (action.includes('CREATE') || action.includes('ADD') || action.includes('PAID') || action.includes('RETURN')) {
    return 'green';
  }
  if (action.includes('ISSUE') || action.includes('RESET')) return 'amber';
  return 'blue';
}

export function AuditPage() {
  const { logs, loading, refresh } = useAudit();
  const [searchTerm, setSearchTerm] = useState('');
  const [entityFilter, setEntityFilter] = useState('');

  const entityTypes = Array.from(new Set(logs.map((l) => l.entityType))).sort();
  const query = searchTerm.trim().toLowerCase();

  const filteredLogs = logs.filter((entry) => {
    if (entityFilter && entry.entityType !== entityFilter) return false;
    if (!query) return true;
    return (
      entry.actorEmail.toLowerCase().includes(query) ||
      entry.action.toLowerCase().includes(query) ||
      entry.entityType.toLowerCase().includes(query) ||
      (entry.details && entry.details.toLowerCase().includes(query))
    );
  });

  if (loading) {
    return <Loader message="Loading activity log..." />;
  }

  return (
    <Card
      title={
        <>
          <i className="bi bi-clock-history text-primary me-2" />
          Activity &amp; Audit Log ({filteredLogs.length})
        </>
      }
      actions={
        <div className="d-flex gap-2">
          {filteredLogs.length > 0 && (
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary"
              onClick={() =>
                downloadCsv(
                  'activity-log.csv',
                  ['Time', 'Actor', 'Action', 'Entity Type', 'Entity ID', 'Details'],
                  filteredLogs.map((l) => [
                    l.createdAt,
                    l.actorEmail,
                    l.action,
                    l.entityType,
                    l.entityId,
                    l.details,
                  ]),
                )
              }
            >
              <i className="bi bi-download me-1" />
              Export CSV
            </button>
          )}
          <button type="button" className="btn btn-sm btn-outline-primary" onClick={refresh}>
            <i className="bi bi-arrow-clockwise me-1" />
            Refresh
          </button>
        </div>
      }
    >
      <div className="row g-2 mb-3">
        <div className="col-md-8">
          <div className="input-group">
            <span className="input-group-text">
              <i className="bi bi-search" />
            </span>
            <input
              type="search"
              className="form-control"
              placeholder="Search by actor email, action, or details..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>
        <div className="col-md-4">
          <select
            className="form-select"
            value={entityFilter}
            onChange={(e) => setEntityFilter(e.target.value)}
          >
            <option value="">All Entity Types</option>
            {entityTypes.map((et) => (
              <option key={et} value={et}>
                {et}
              </option>
            ))}
          </select>
        </div>
      </div>

      {filteredLogs.length === 0 ? (
        <p className="text-muted mb-0">No activity log entries match the current filter.</p>
      ) : (
        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th>Time</th>
                <th>Actor</th>
                <th>Action</th>
                <th>Entity</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {filteredLogs.map((entry) => (
                <tr key={entry.id}>
                  <td className="text-nowrap small text-muted">
                    {new Date(entry.createdAt).toLocaleString('en-IN')}
                  </td>
                  <td className="small fw-medium">{entry.actorEmail}</td>
                  <td>
                    <Badge tone={toneForAction(entry.action)}>{entry.action}</Badge>
                  </td>
                  <td className="font-monospace small">{entry.entityType}</td>
                  <td className="small">{entry.details ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
