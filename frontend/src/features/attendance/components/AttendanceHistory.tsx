import { Badge } from '../../../components/common/Badge';
import { Card } from '../../../components/common/Card';
import type { MyAttendanceDto } from '../types';

export function AttendanceHistory({ records }: { records: MyAttendanceDto[] }) {
  return (
    <Card title="Attendance History">
      <div className="table-responsive">
        <table className="table table-hover align-middle mb-0">
          <thead className="table-light">
            <tr>
              <th>Date</th>
              <th>Student</th>
              <th>Section</th>
              <th>Status</th>
              <th>Remarks</th>
            </tr>
          </thead>
          <tbody>
            {records.map((a, idx) => (
              <tr key={`${a.sessionDate}-${idx}`}>
                <td>{a.sessionDate}</td>
                <td><strong>{a.studentName}</strong></td>
                <td>{a.sectionName}</td>
                <td><Badge tone={a.status === 'ABSENT' ? 'red' : 'green'}>{a.status}</Badge></td>
                <td>{a.remarks ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
