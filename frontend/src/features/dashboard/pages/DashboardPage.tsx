import { Badge } from '../../../components/common/Badge';
import { Card } from '../../../components/common/Card';
import type { AppTab } from '../../../types/common';
import { useAuth } from '../../auth';

interface DashboardPageProps {
  onNavigate?: (tab: AppTab) => void;
}

export function DashboardPage({ onNavigate }: DashboardPageProps) {
  const { me, hasRole } = useAuth();

  if (!me) return null;

  return (
    <>
      <div className="card shadow-sm mb-4">
        <div className="card-body d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3">
          <div>
            <h4 className="mb-1">Welcome, {me.fullName}</h4>
            <p className="text-body-secondary mb-0">
              Signed in to <strong>{me.tenant.name}</strong> ({me.email})
            </p>
          </div>
          {onNavigate && hasRole('SUPER_ADMIN') && (
            <button
              type="button"
              className="btn btn-primary d-inline-flex align-items-center gap-2"
              onClick={() => onNavigate('platform')}
            >
              <i className="bi bi-building-gear" />
              <span>Register School &amp; Manage Admins</span>
            </button>
          )}
        </div>
      </div>

      <Card title={`All System Roles (${me.systemRoles.length})`}>
        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th>Role Name</th>
                <th>Role Code</th>
                <th>Level</th>
                <th>Your Account</th>
              </tr>
            </thead>
            <tbody>
              {me.systemRoles.map((role) => {
                const isMine = me.roles.includes(role.code);
                return (
                  <tr key={role.code}>
                    <td><strong>{role.name}</strong></td>
                    <td><code>{role.code}</code></td>
                    <td>
                      <Badge tone={role.scope === 'PLATFORM' ? 'amber' : 'blue'}>
                        {role.scope === 'PLATFORM' ? 'Platform' : 'School'}
                      </Badge>
                    </td>
                    <td>
                      {isMine ? <Badge tone="green">Assigned to You</Badge> : <span className="text-body-secondary">&mdash;</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
