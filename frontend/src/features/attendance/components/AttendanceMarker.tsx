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
      <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 16 }}>
        <select style={{ maxWidth: 260 }} value={selectedSectionId} onChange={(e) => onChangeSection(e.target.value)}>
          {sections.map((s) => (
            <option key={s.id} value={s.id}>
              {s.gradeName} — {s.name}
            </option>
          ))}
        </select>
        <input style={{ maxWidth: 180 }} type="date" value={attendanceDate} onChange={(e) => onChangeDate(e.target.value)} />
        <Button variant="primary" onClick={() => void onSave()}>
          Save Attendance
        </Button>
      </div>

      <table>
        <thead>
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
                <div style={{ display: 'flex', gap: 6 }}>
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
                      {st}
                    </Button>
                  ))}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}
