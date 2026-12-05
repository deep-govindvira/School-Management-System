import { Card } from '../../../components/common/Card';
import { useWorkspace } from '../../../store/workspaceStore';
import { formatCurrencyMinor } from '../../../utils/formatDate';
import { useAuth } from '../../auth';

export function DashboardPage() {
  const { me } = useAuth();
  const { sections } = useWorkspace();

  if (!me) return null;

  const kpis = [
    { label: 'Active Students', value: me.stats.activeStudents, icon: 'bi-people-fill' },
    { label: 'Sections', value: me.stats.sections, icon: 'bi-grid-1x2-fill' },
    { label: 'Pending Fees', value: formatCurrencyMinor(me.stats.pendingFeesMinor, me.tenant.currency), icon: 'bi-wallet2' },
    { label: "Today's Attendance", value: me.stats.todayAttendanceSessions, icon: 'bi-calendar2-check-fill' },
  ];

  return (
    <>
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

      <Card title="Academic Sections & Terms">
        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th>Section</th>
                <th>Grade</th>
                <th>Homeroom Teacher</th>
                <th>Capacity</th>
              </tr>
            </thead>
            <tbody>
              {sections.map((s) => (
                <tr key={s.id}>
                  <td><strong>{s.name}</strong></td>
                  <td>{s.gradeName}</td>
                  <td>{s.homeroomTeacher ?? 'Unassigned'}</td>
                  <td>{s.capacity}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
