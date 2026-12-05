import { Card } from '../../../components/common/Card';
import type { AppTab } from '../../../types/common';
import { useWorkspace } from '../../../store/workspaceStore';
import { formatCurrencyMinor } from '../../../utils/formatDate';
import { useAuth } from '../../auth';

interface DashboardPageProps {
  onNavigate?: (tab: AppTab) => void;
}

interface QuickAction {
  tab: AppTab;
  label: string;
  icon: string;
  perms: string[];
}

const QUICK_ACTIONS: QuickAction[] = [
  { tab: 'attendance', label: 'Take Attendance', icon: 'bi-calendar2-check', perms: ['ATTENDANCE_MARK', 'ATTENDANCE_READ'] },
  { tab: 'gradebook', label: 'Marks & Report Cards', icon: 'bi-award', perms: ['GRADEBOOK_READ'] },
  { tab: 'timetable', label: 'Timetable & Homework', icon: 'bi-calendar-week', perms: ['TIMETABLE_READ', 'HOMEWORK_READ'] },
  { tab: 'directory', label: 'Students', icon: 'bi-people', perms: ['STUDENT_READ'] },
  { tab: 'billing', label: 'Fees & Accounts', icon: 'bi-wallet2', perms: ['BILLING_MANAGE', 'BILLING_PAY', 'FINANCIAL_REPORTS_READ'] },
  { tab: 'library', label: 'Library', icon: 'bi-book', perms: ['LIBRARY_READ'] },
  { tab: 'comms', label: 'Notices', icon: 'bi-megaphone', perms: [] },
  { tab: 'principal', label: 'Approvals & Reports', icon: 'bi-check2-square', perms: ['APPROVALS_MANAGE', 'SCHOOL_REPORTS_READ'] },
  { tab: 'school_setup', label: 'School Settings', icon: 'bi-gear', perms: ['SCHOOL_SETUP_MANAGE'] },
  { tab: 'platform', label: 'Schools & Plans', icon: 'bi-building-gear', perms: ['PLATFORM_ADMIN'] },
];

export function DashboardPage({ onNavigate }: DashboardPageProps) {
  const { me, hasPerm } = useAuth();
  const { sections } = useWorkspace();

  if (!me) return null;

  const visibleActions = QUICK_ACTIONS.filter((a) => a.perms.length === 0 || a.perms.some((p) => hasPerm(p)));

  const kpis = [
    { label: 'Active Students', value: me.stats.activeStudents, icon: 'bi-people-fill' },
    { label: 'Class Sections', value: me.stats.sections, icon: 'bi-grid-1x2-fill' },
    { label: 'Pending Fees', value: formatCurrencyMinor(me.stats.pendingFeesMinor, me.tenant.currency), icon: 'bi-wallet2' },
    { label: 'Attendance Marked Today', value: me.stats.todayAttendanceSessions, icon: 'bi-calendar2-check-fill' },
  ];

  return (
    <>
      <div className="card shadow-sm mb-4">
        <div className="card-body d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3">
          <div>
            <h4 className="mb-1">Welcome, {me.fullName}</h4>
            <p className="text-body-secondary mb-0">
              {me.tenant.name} &middot; Choose a task below to get started.
            </p>
          </div>
          {onNavigate && visibleActions.length > 0 && (
            <div className="d-flex flex-wrap gap-2">
              {visibleActions.slice(0, 5).map((action) => (
                <button
                  key={action.tab}
                  type="button"
                  className="btn btn-sm btn-outline-primary d-inline-flex align-items-center gap-1"
                  onClick={() => onNavigate(action.tab)}
                >
                  <i className={`bi ${action.icon}`} />
                  <span>{action.label}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="row row-cols-1 row-cols-sm-2 row-cols-xl-4 g-3 mb-4">
        {kpis.map((item) => (
          <div key={item.label} className="col">
            <div className="card shadow-sm h-100">
              <div className="card-body d-flex align-items-center justify-content-between gap-3">
                <div>
                  <div className="text-body-secondary small mb-1">{item.label}</div>
                  <div className="fs-3 fw-bold">{item.value}</div>
                </div>
                <span className="badge bg-primary-subtle text-primary-emphasis border border-primary-subtle p-2 rounded-3 fs-5">
                  <i className={`bi ${item.icon}`} />
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>

      <Card title="Classes & Sections">
        {sections.length === 0 ? (
          <p className="text-body-secondary mb-0">No classes configured for this account yet.</p>
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th>Section</th>
                  <th>Class / Grade</th>
                  <th>Class Teacher</th>
                  <th>Seat Limit</th>
                </tr>
              </thead>
              <tbody>
                {sections.map((s) => (
                  <tr key={s.id}>
                    <td><strong>{s.name}</strong></td>
                    <td>{s.gradeName}</td>
                    <td>{s.homeroomTeacher ?? 'Not assigned'}</td>
                    <td>{s.capacity}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
