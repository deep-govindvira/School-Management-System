import { useState, type FormEvent } from 'react';
import { Badge } from '../../../components/common/Badge';
import { Button } from '../../../components/common/Button';
import { Card } from '../../../components/common/Card';
import { Input } from '../../../components/common/Input';
import { useWorkspace } from '../../../store/workspaceStore';
import { useTimetableHomework } from '../hooks/useAcademicData';

export function TimetableHomeworkView() {
  const { notifyError } = useWorkspace();
  const {
    slots,
    homeworks,
    allocations,
    performance,
    allocId,
    setAllocId,
    canWriteHw,
    canPerf,
    assignHomework,
  } = useTimetableHomework();

  const [hwTitle, setHwTitle] = useState('');
  const [hwDesc, setHwDesc] = useState('');
  const [hwDue, setHwDue] = useState('2026-12-20');

  async function handleAssignHomework(e: FormEvent) {
    e.preventDefault();
    try {
      await assignHomework(hwTitle, hwDesc, hwDue);
      setHwTitle('');
      setHwDesc('');
    } catch (err) {
      notifyError(err);
    }
  }

  return (
    <>
      <Card title="Class Timetable">
        <table>
          <thead>
            <tr>
              <th>Day</th>
              <th>Period</th>
              <th>Time</th>
              <th>Section</th>
              <th>Subject</th>
              <th>Teacher</th>
              <th>Room</th>
            </tr>
          </thead>
          <tbody>
            {slots.map((s) => (
              <tr key={s.id}>
                <td><strong>{s.dayOfWeek}</strong></td>
                <td>#{s.periodNo}</td>
                <td>{s.startTime} – {s.endTime}</td>
                <td>{s.sectionName}</td>
                <td>{s.subjectName}</td>
                <td>{s.teacherName}</td>
                <td>{s.room ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      {canWriteHw && allocations.length > 0 && (
        <Card title="Assign Homework">
          <form onSubmit={handleAssignHomework}>
            <div className="form-grid">
              <select value={allocId} onChange={(e) => setAllocId(e.target.value)}>
                {allocations.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.sectionName} · {a.subjectName}
                  </option>
                ))}
              </select>
              <Input placeholder="Homework Title" value={hwTitle} onChange={(e) => setHwTitle(e.target.value)} required />
              <Input type="date" value={hwDue} onChange={(e) => setHwDue(e.target.value)} required />
            </div>
            <textarea
              rows={2}
              placeholder="Instructions..."
              value={hwDesc}
              onChange={(e) => setHwDesc(e.target.value)}
              required
              style={{ marginBottom: 10 }}
            />
            <Button variant="primary" type="submit">Assign Homework</Button>
          </form>
        </Card>
      )}

      <Card title="Homework Assignments">
        <table>
          <thead>
            <tr>
              <th>Class</th>
              <th>Subject</th>
              <th>Title</th>
              <th>Instructions</th>
              <th>Due Date</th>
              <th>Teacher</th>
            </tr>
          </thead>
          <tbody>
            {homeworks.map((h) => (
              <tr key={h.id}>
                <td>{h.sectionName}</td>
                <td>{h.subjectName}</td>
                <td><strong>{h.title}</strong></td>
                <td>{h.description}</td>
                <td>{h.dueDate}</td>
                <td>{h.assignedBy}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      {canPerf && (
        <Card title="Student Performance Summary">
          <table>
            <thead>
              <tr>
                <th>Admission #</th>
                <th>Student</th>
                <th>Section</th>
                <th>Attendance %</th>
                <th>Avg Marks %</th>
              </tr>
            </thead>
            <tbody>
              {performance.map((p) => (
                <tr key={p.enrollmentId}>
                  <td>{p.admissionNo}</td>
                  <td><strong>{p.studentName}</strong></td>
                  <td>{p.sectionName}</td>
                  <td><Badge tone="blue">{p.attendancePct}%</Badge></td>
                  <td><Badge tone="green">{p.avgScorePct}%</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </>
  );
}
