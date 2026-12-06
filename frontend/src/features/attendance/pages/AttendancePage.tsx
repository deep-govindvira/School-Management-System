import { useEffect, useState, type ChangeEvent } from 'react';
import { Badge } from '../../../components/common/Badge';
import { Button } from '../../../components/common/Button';
import { Card } from '../../../components/common/Card';
import { Loader } from '../../../components/common/Loader';
import { useWorkspace } from '../../../store/workspaceStore';
import { downloadCsv, parseCsvText } from '../../../utils/exportUtils';
import { useAuth } from '../../auth';
import { useAttendance } from '../hooks/useAttendance';
import type { AttendanceStatus, StudentAttendanceRow } from '../types';

const STATUS_OPTIONS: { value: AttendanceStatus; label: string; activeClass: string; badgeTone: 'green' | 'red' | 'amber' | 'blue' }[] = [
  { value: 'PRESENT', label: 'Present', activeClass: 'btn-success', badgeTone: 'green' },
  { value: 'ABSENT', label: 'Absent', activeClass: 'btn-danger', badgeTone: 'red' },
  { value: 'LATE', label: 'Late', activeClass: 'btn-warning', badgeTone: 'amber' },
  { value: 'EXCUSED', label: 'Excused', activeClass: 'btn-info', badgeTone: 'blue' },
];

function badgeToneFor(status: AttendanceStatus) {
  return STATUS_OPTIONS.find((s) => s.value === status)?.badgeTone ?? 'default';
}

export function AttendancePage() {
  const { hasRole } = useAuth();
  const { notify, notifyError } = useWorkspace();
  const canMark = hasRole('SCHOOL_ADMIN') || hasRole('PRINCIPAL') || hasRole('TEACHER');

  const {
    selectedClassId,
    selectedDate,
    classes,
    students,
    myOverview,
    loading,
    changeFilter,
    saveSession,
  } = useAttendance(canMark);

  const [draftRows, setDraftRows] = useState<StudentAttendanceRow[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraftRows(students);
  }, [students]);

  function updateRowStatus(enrollmentId: string, status: AttendanceStatus) {
    setDraftRows((prev) =>
      prev.map((row) => (row.enrollmentId === enrollmentId ? { ...row, status } : row)),
    );
  }

  function updateRowRemarks(enrollmentId: string, remarks: string) {
    setDraftRows((prev) =>
      prev.map((row) => (row.enrollmentId === enrollmentId ? { ...row, remarks } : row)),
    );
  }

  function markAllPresent() {
    setDraftRows((prev) => prev.map((row) => ({ ...row, status: 'PRESENT' })));
  }

  async function handleCsvUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const rows = parseCsvText(text);
      if (rows.length < 2) {
        throw new Error('CSV file must include a header row and at least one student row');
      }
      const byRoll = new Map<string, { status: AttendanceStatus; remarks: string }>();
      for (const cols of rows.slice(1)) {
        const roll = (cols[0] ?? '').replace(/^'/, '').trim().toUpperCase();
        const rawStatus = (cols[2] ?? '').trim().toUpperCase();
        const validStatus: AttendanceStatus =
          rawStatus === 'PRESENT' || rawStatus === 'ABSENT' || rawStatus === 'LATE' || rawStatus === 'EXCUSED'
            ? rawStatus
            : 'PRESENT';
        if (roll) {
          byRoll.set(roll, { status: validStatus, remarks: (cols[3] ?? '').trim() });
        }
      }
      let matched = 0;
      setDraftRows((prev) =>
        prev.map((row) => {
          const hit = byRoll.get(row.rollNumber.trim().toUpperCase());
          if (!hit) return row;
          matched++;
          return { ...row, status: hit.status, remarks: hit.remarks || null };
        }),
      );
      notify('success', `Imported attendance CSV for ${matched} student(s). Click Save Attendance to persist.`);
    } catch (err) {
      notifyError(err);
    }
  }

  async function handleSave() {
    if (!selectedClassId || draftRows.length === 0) return;
    setSaving(true);
    try {
      await saveSession({
        classId: selectedClassId,
        date: selectedDate,
        entries: draftRows.map((row) => ({
          enrollmentId: row.enrollmentId,
          status: row.status,
          remarks: row.remarks?.trim() || null,
        })),
      });
    } catch (err) {
      notifyError(err);
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <Loader message="Loading attendance records..." />;
  }

  if (!canMark) {
    const records = myOverview?.records ?? [];
    return (
      <>
        <div className="row g-3 mb-4">
          <div className="col-md-4">
            <div className="card shadow-sm h-100">
              <div className="card-body">
                <div className="text-muted small mb-1">Attendance Rate</div>
                <div className="fs-3 fw-bold text-primary">{myOverview?.attendancePct ?? 0}%</div>
              </div>
            </div>
          </div>
          <div className="col-md-4">
            <div className="card shadow-sm h-100">
              <div className="card-body">
                <div className="text-muted small mb-1">Days Present / Late</div>
                <div className="fs-3 fw-bold text-success">{myOverview?.attendedDays ?? 0}</div>
              </div>
            </div>
          </div>
          <div className="col-md-4">
            <div className="card shadow-sm h-100">
              <div className="card-body">
                <div className="text-muted small mb-1">Total Days Marked</div>
                <div className="fs-3 fw-bold">{myOverview?.totalDays ?? 0}</div>
              </div>
            </div>
          </div>
        </div>

        <Card
          title={
            <>
              <i className="bi bi-calendar2-check-fill text-primary me-2" />
              {hasRole('PARENT') ? 'Child Attendance History' : 'My Attendance History'} ({records.length})
            </>
          }
        >
          {records.length === 0 ? (
            <p className="text-muted mb-0">No daily attendance records marked yet.</p>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th>Date</th>
                    <th>Student</th>
                    <th>Class</th>
                    <th>Status</th>
                    <th>Remarks</th>
                  </tr>
                </thead>
                <tbody>
                  {records.map((rec) => (
                    <tr key={rec.id}>
                      <td className="fw-medium text-nowrap">{rec.date}</td>
                      <td>{rec.studentName}</td>
                      <td>{rec.className}</td>
                      <td>
                        <Badge tone={badgeToneFor(rec.status)}>{rec.status}</Badge>
                      </td>
                      <td className="text-muted small">{rec.remarks ?? '—'}</td>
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

  return (
    <Card
      title={
        <>
          <i className="bi bi-calendar2-check-fill text-primary me-2" />
          Daily Class Attendance
        </>
      }
      actions={
        <div className="d-flex flex-wrap align-items-center gap-2">
          {classes.length > 0 && (
            <select
              className="form-select form-select-sm w-auto"
              value={selectedClassId}
              onChange={(e) => void changeFilter(e.target.value, selectedDate)}
              aria-label="Select class"
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          )}
          <input
            type="date"
            className="form-control form-control-sm w-auto"
            value={selectedDate}
            onChange={(e) => void changeFilter(selectedClassId, e.target.value)}
            aria-label="Attendance date"
          />
          {draftRows.length > 0 && (
            <>
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary"
                onClick={() =>
                  downloadCsv(
                    `attendance-template-${selectedDate}.csv`,
                    ['Roll #', 'Student', 'Status (PRESENT|ABSENT|LATE|EXCUSED)', 'Remarks'],
                    draftRows.map((row) => [row.rollNumber, row.studentName, row.status, row.remarks ?? '']),
                  )
                }
              >
                <i className="bi bi-file-earmark-spreadsheet me-1" />
                Template CSV
              </button>
              <label className="btn btn-sm btn-outline-primary mb-0">
                <i className="bi bi-upload me-1" />
                Import CSV
                <input type="file" accept=".csv,text/csv" className="d-none" onChange={handleCsvUpload} />
              </label>
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary"
                onClick={() =>
                  downloadCsv(
                    `attendance-${selectedDate}.csv`,
                    ['Date', 'Roll #', 'Student', 'Email', 'Status', 'Remarks'],
                    draftRows.map((row) => [
                      selectedDate,
                      row.rollNumber,
                      row.studentName,
                      row.studentEmail,
                      row.status,
                      row.remarks,
                    ]),
                  )
                }
              >
                <i className="bi bi-download me-1" />
                Export CSV
              </button>
              <button type="button" className="btn btn-sm btn-outline-success" onClick={markAllPresent}>
                <i className="bi bi-check-all me-1" />
                Mark All Present
              </button>
              <Button variant="primary" onClick={handleSave} disabled={saving}>
                <i className="bi bi-save me-1" />
                {saving ? 'Saving...' : 'Save Attendance'}
              </Button>
            </>
          )}
        </div>
      }
    >
      {classes.length === 0 ? (
        <p className="text-muted mb-0">Create a class and enroll students before marking attendance.</p>
      ) : draftRows.length === 0 ? (
        <p className="text-muted mb-0">No students enrolled in this class yet.</p>
      ) : (
        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th>Roll #</th>
                <th>Student</th>
                <th>Status</th>
                <th>Remarks</th>
              </tr>
            </thead>
            <tbody>
              {draftRows.map((row) => (
                <tr key={row.enrollmentId}>
                  <td>
                    <Badge tone="blue">{row.rollNumber}</Badge>
                  </td>
                  <td>
                    <div className="fw-semibold">{row.studentName}</div>
                    <div className="text-muted small">{row.studentEmail}</div>
                  </td>
                  <td>
                    <div className="btn-group btn-group-sm" role="group" aria-label={`Attendance for ${row.studentName}`}>
                      {STATUS_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          className={`btn ${row.status === opt.value ? opt.activeClass : 'btn-outline-secondary'}`}
                          onClick={() => updateRowStatus(row.enrollmentId, opt.value)}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </td>
                  <td>
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      placeholder="Optional note..."
                      value={row.remarks ?? ''}
                      onChange={(e) => updateRowRemarks(row.enrollmentId, e.target.value)}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
