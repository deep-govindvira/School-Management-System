import { Button } from '../../../components/common/Button';
import { Card } from '../../../components/common/Card';
import { ATTENDANCE_STATUSES } from '../../../utils/constants';
import type { SectionDto } from '../../academic/types';
import type { AttendanceRecordView } from '../types';

interface AttendanceMarkerProps {
  sections: SectionDto[];
  selectedSectionId: string;
  attendanceDate: string;
  attendanceRows: AttendanceRecordView[];
  onChangeSection: (id: string) => void;
  onChangeDate: (date: string) => void;
  onChangeRows: (rows: AttendanceRecordView[]) => void;
  onSave: () => Promise<void>;
}

export function AttendanceMarker({
  sections,
  selectedSectionId,
  attendanceDate,
  attendanceRows,
  onChangeSection,
  onChangeDate,
  onChangeRows,
  onSave,
}: AttendanceMarkerProps) {
  return (
    <Card>
      <div className="row g-2 align-items-center mb-3">
        <div className="col-12 col-sm-5 col-md-4">
          <select className="form-select" value={selectedSectionId} onChange={(e) => onChangeSection(e.target.value)}>
            {sections.map((s) => (
              <option key={s.id} value={s.id}>
                {s.gradeName} — {s.name}
              </option>
            ))}
          </select>
        </div>
        <div className="col-12 col-sm-4 col-md-3">
          <input className="form-control" type="date" value={attendanceDate} onChange={(e) => onChangeDate(e.target.value)} />
        </div>
        <div className="col-12 col-sm-auto">
          <Button variant="primary" onClick={() => void onSave()}>
            Save Attendance
          </Button>
        </div>
      </div>

      <div className="table-responsive">
        <table className="table table-hover align-middle mb-0">
          <thead className="table-light">
            <tr>
              <th>Roll #</th>
              <th>Admission #</th>
              <th>Student</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {attendanceRows.map((row, idx) => (
              <tr key={row.enrollmentId}>
                <td>{row.rollNumber ?? '—'}</td>
                <td>{row.admissionNo}</td>
                <td><strong>{row.studentName}</strong></td>
                <td>
                  <div className="d-flex flex-wrap gap-2">
                    {ATTENDANCE_STATUSES.map((st) => (
                      <Button
                        key={st}
                        type="button"
                        size="sm"
                        variant={row.status === st ? 'primary' : 'default'}
                        onClick={() => {
                          const next = [...attendanceRows];
                          next[idx] = { ...row, status: st };
                          onChangeRows(next);
                        }}
                      >
                        {st.charAt(0) + st.slice(1).toLowerCase()}
                      </Button>
                    ))}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
