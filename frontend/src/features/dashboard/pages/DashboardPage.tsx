import { Badge } from '../../../components/common/Badge';
import { Card } from '../../../components/common/Card';
import type { AppTab } from '../../../types/common';
import { ROLE_ICONS } from '../../../utils/constants';
import { useAuth } from '../../auth';

interface DashboardPageProps {
  onNavigate?: (tab: AppTab) => void;
  onChangePassword?: () => void;
}

export function DashboardPage({ onNavigate, onChangePassword }: DashboardPageProps) {
  const { me, hasRole } = useAuth();

  if (!me) return null;

  return (
    <>
      <div className="card shadow-sm mb-4">
        <div className="card-body d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3">
          <div className="d-flex align-items-center gap-3">
            <span className="badge bg-primary-subtle text-primary-emphasis border border-primary-subtle p-3 rounded-3 fs-4">
              <i className="bi bi-person-badge-fill" />
            </span>
            <div>
              <h4 className="mb-1">Welcome, {me.fullName}</h4>
              <p className="text-body-secondary mb-0">
                <i className="bi bi-building me-1" />
                <strong>{me.tenant.name}</strong> &middot;{' '}
                <i className="bi bi-envelope me-1" />
                {me.email}
              </p>
            </div>
          </div>
          <div className="d-flex flex-wrap gap-2">
            {onNavigate && hasRole('SUPER_ADMIN') && (
              <button
                type="button"
                className="btn btn-primary d-inline-flex align-items-center gap-2"
                onClick={() => onNavigate('platform')}
              >
                <i className="bi bi-building-gear" />
                <span>Schools &amp; Admins</span>
              </button>
            )}
            {onNavigate && hasRole('SCHOOL_ADMIN') && (
              <button
                type="button"
                className="btn btn-primary d-inline-flex align-items-center gap-2"
                onClick={() => onNavigate('school_users')}
              >
                <i className="bi bi-people-fill" />
                <span>School Users</span>
              </button>
            )}
            {onNavigate && (hasRole('SCHOOL_ADMIN') || hasRole('PRINCIPAL') || hasRole('TEACHER')) && (
              <button
                type="button"
                className="btn btn-outline-primary d-inline-flex align-items-center gap-2"
                onClick={() => onNavigate('classes')}
              >
                <i className="bi bi-easel2-fill" />
                <span>Classes &amp; Teachers</span>
              </button>
            )}
            {onNavigate &&
              (hasRole('SCHOOL_ADMIN') ||
                hasRole('PRINCIPAL') ||
                hasRole('TEACHER') ||
                hasRole('PARENT') ||
                hasRole('STUDENT')) && (
                <>
                  <button
                    type="button"
                    className="btn btn-outline-primary d-inline-flex align-items-center gap-2"
                    onClick={() => onNavigate('attendance')}
                  >
                    <i className="bi bi-calendar2-check-fill" />
                    <span>Attendance</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline-primary d-inline-flex align-items-center gap-2"
                    onClick={() => onNavigate('timetable')}
                  >
                    <i className="bi bi-calendar-week-fill" />
                    <span>Timetable</span>
                  </button>
                </>
              )}
            {onNavigate &&
              (hasRole('ACCOUNTANT') ||
                hasRole('PRINCIPAL') ||
                hasRole('SCHOOL_ADMIN') ||
                hasRole('PARENT') ||
                hasRole('STUDENT')) && (
                <button
                  type="button"
                  className="btn btn-outline-primary d-inline-flex align-items-center gap-2"
                  onClick={() => onNavigate('fees')}
                >
                  <i className="bi bi-currency-rupee" />
                  <span>Fee Ledger</span>
                </button>
              )}
            {onNavigate && !hasRole('SUPER_ADMIN') && (
              <>
                <button
                  type="button"
                  className="btn btn-outline-primary d-inline-flex align-items-center gap-2"
                  onClick={() => onNavigate('library')}
                >
                  <i className="bi bi-book-fill" />
                  <span>Library</span>
                </button>
                <button
                  type="button"
                  className="btn btn-outline-primary d-inline-flex align-items-center gap-2"
                  onClick={() => onNavigate('notices')}
                >
                  <i className="bi bi-megaphone-fill" />
                  <span>Notice Board</span>
                </button>
              </>
            )}
            {onNavigate && (hasRole('SUPER_ADMIN') || hasRole('SCHOOL_ADMIN') || hasRole('PRINCIPAL')) && (
              <button
                type="button"
                className="btn btn-outline-secondary d-inline-flex align-items-center gap-2"
                onClick={() => onNavigate('audit')}
              >
                <i className="bi bi-clock-history" />
                <span>Activity Log</span>
              </button>
            )}
            {onChangePassword && (
              <button
                type="button"
                className="btn btn-outline-secondary d-inline-flex align-items-center gap-2"
                onClick={onChangePassword}
              >
                <i className="bi bi-key" />
                <span>Change Password</span>
              </button>
            )}
          </div>
        </div>
      </div>

      <Card
        title={
          <>
            <i className="bi bi-shield-check me-2 text-primary" />
            All System Roles ({me.systemRoles.length})
          </>
        }
      >
        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th><i className="bi bi-person-badge me-1" />Role Name</th>
                <th><i className="bi bi-upc me-1" />Role Code</th>
                <th><i className="bi bi-layers me-1" />Level</th>
                <th><i className="bi bi-check2-circle me-1" />Your Account</th>
              </tr>
            </thead>
            <tbody>
              {me.systemRoles.map((role) => {
                const isMine = me.roles.includes(role.code);
                return (
                  <tr key={role.code}>
                    <td>
                      <i className={`bi ${ROLE_ICONS[role.code] ?? 'bi-person-badge'} text-primary me-2`} />
                      <strong>{role.name}</strong>
                    </td>
                    <td><code>{role.code}</code></td>
                    <td>
                      <Badge tone={role.scope === 'PLATFORM' ? 'amber' : 'blue'}>
                        <i className={`bi ${role.scope === 'PLATFORM' ? 'bi-globe' : 'bi-building'} me-1`} />
                        {role.scope === 'PLATFORM' ? 'Platform' : 'School'}
                      </Badge>
                    </td>
                    <td>
                      {isMine ? (
                        <Badge tone="green">
                          <i className="bi bi-check-circle-fill me-1" />
                          Assigned to You
                        </Badge>
                      ) : (
                        <span className="text-body-secondary">&mdash;</span>
                      )}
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
