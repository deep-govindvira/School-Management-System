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
        <div className="kpi-card">
          <div className="kpi-label">Active Students</div>
          <div className="kpi-value">{me.stats.activeStudents}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Sections</div>
          <div className="kpi-value">{me.stats.sections}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Pending Fees</div>
          <div className="kpi-value">{formatCurrencyMinor(me.stats.pendingFeesMinor)}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Today&apos;s Attendance Sessions</div>
          <div className="kpi-value">{me.stats.todayAttendanceSessions}</div>
        </div>
      </div>

      <Card title="Academic Sections & Terms">
        <table>
          <thead>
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
      </Card>
    </>
  );
}
