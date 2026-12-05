import { Card } from '../../../components/common/Card';
import { useWorkspace } from '../../../store/workspaceStore';
import { formatCurrencyMinor } from '../../../utils/formatDate';
import { useAuth } from '../../auth';

export function DashboardPage() {
  const { me } = useAuth();
  const { sections } = useWorkspace();

  if (!me) return null;

  return (
    <>
      <div className="kpi-grid">
        <div className="card shadow-sm border-0">
          <div className="card-body">
            <div className="text-secondary small mb-1">Active Students</div>
            <div className="fs-3 fw-bold">{me.stats.activeStudents}</div>
          </div>
        </div>
        <div className="card shadow-sm border-0">
          <div className="card-body">
            <div className="text-secondary small mb-1">Sections</div>
            <div className="fs-3 fw-bold">{me.stats.sections}</div>
          </div>
        </div>
        <div className="card shadow-sm border-0">
          <div className="card-body">
            <div className="text-secondary small mb-1">Pending Fees</div>
            <div className="fs-3 fw-bold">{formatCurrencyMinor(me.stats.pendingFeesMinor)}</div>
          </div>
        </div>
        <div className="card shadow-sm border-0">
          <div className="card-body">
            <div className="text-secondary small mb-1">Today&apos;s Attendance Sessions</div>
            <div className="fs-3 fw-bold">{me.stats.todayAttendanceSessions}</div>
          </div>
        </div>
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
