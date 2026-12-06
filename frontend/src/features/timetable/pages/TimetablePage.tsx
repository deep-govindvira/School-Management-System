import { useState, type FormEvent } from 'react';
import { Badge } from '../../../components/common/Badge';
import { Button } from '../../../components/common/Button';
import { Card } from '../../../components/common/Card';
import { Input } from '../../../components/common/Input';
import { Loader } from '../../../components/common/Loader';
import { useWorkspace } from '../../../store/workspaceStore';
import { useAuth } from '../../auth';
import { useTimetable } from '../hooks/useTimetable';
import type { DayOfWeek, TimetableSlotSummary } from '../types';

const DAYS: { value: DayOfWeek; label: string }[] = [
  { value: 'MONDAY', label: 'Monday' },
  { value: 'TUESDAY', label: 'Tuesday' },
  { value: 'WEDNESDAY', label: 'Wednesday' },
  { value: 'THURSDAY', label: 'Thursday' },
  { value: 'FRIDAY', label: 'Friday' },
  { value: 'SATURDAY', label: 'Saturday' },
];

export function TimetablePage() {
  const { hasRole } = useAuth();
  const { notifyError } = useWorkspace();
  const {
    selectedClassId,
    slots,
    classes,
    teachers,
    loading,
    selectClass,
    createSlot,
    deleteSlot,
  } = useTimetable();

  const canManage = hasRole('PRINCIPAL') || hasRole('SCHOOL_ADMIN');
  const isTeacher = hasRole('TEACHER');

  const [showAddForm, setShowAddForm] = useState(false);
  const [onlyMyPeriods, setOnlyMyPeriods] = useState(false);

  // Create form state
  const [dayOfWeek, setDayOfWeek] = useState<DayOfWeek>('MONDAY');
  const [periodNo, setPeriodNo] = useState(1);
  const [startTime, setStartTime] = useState('08:30');
  const [endTime, setEndTime] = useState('09:15');
  const [subjectName, setSubjectName] = useState('');
  const [teacherUserId, setTeacherUserId] = useState('');
  const [room, setRoom] = useState('');

  // Delete confirmation modal state
  const [pendingDelete, setPendingDelete] = useState<TimetableSlotSummary | null>(null);
  const [deleting, setDeleting] = useState(false);

  const visibleSlots = onlyMyPeriods ? slots.filter((s) => s.isMySlot) : slots;
  const mySlotCount = slots.filter((s) => s.isMySlot).length;

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (!selectedClassId) return;
    try {
      await createSlot({
        classId: selectedClassId,
        dayOfWeek,
        periodNo,
        startTime,
        endTime,
        subjectName,
        teacherUserId: teacherUserId || null,
        room: room.trim() || null,
      });
      setSubjectName('');
      setRoom('');
      setShowAddForm(false);
    } catch (err) {
      notifyError(err);
    }
  }

  async function handleConfirmDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await deleteSlot(
        pendingDelete.id,
        `${pendingDelete.dayOfWeek} P${pendingDelete.periodNo} (${pendingDelete.subjectName})`,
        selectedClassId,
      );
      setPendingDelete(null);
    } catch (err) {
      notifyError(err);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      {canManage && showAddForm && (
        <Card
          title={
            <>
              <i className="bi bi-calendar-plus-fill text-primary me-2" />
              Add Timetable Period
            </>
          }
          actions={
            <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setShowAddForm(false)}>
              Cancel
            </button>
          }
        >
          <form onSubmit={handleCreate}>
            <div className="row g-3">
              <div className="col-md-4">
                <label className="form-label fw-semibold small mb-1">Day of Week</label>
                <select
                  className="form-select"
                  value={dayOfWeek}
                  onChange={(e) => setDayOfWeek(e.target.value as DayOfWeek)}
                  required
                >
                  {DAYS.map((d) => (
                    <option key={d.value} value={d.value}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-md-2">
                <Input
                  label="Period #"
                  type="number"
                  min={1}
                  max={12}
                  value={periodNo}
                  onChange={(e) => setPeriodNo(Number(e.target.value))}
                  required
                />
              </div>
              <div className="col-md-3">
                <Input
                  label="Start Time"
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  required
                />
              </div>
              <div className="col-md-3">
                <Input
                  label="End Time"
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  required
                />
              </div>

              <div className="col-md-5">
                <Input
                  label="Subject Name"
                  value={subjectName}
                  onChange={(e) => setSubjectName(e.target.value)}
                  placeholder="e.g. Mathematics"
                  required
                />
              </div>
              <div className="col-md-4">
                <label className="form-label fw-semibold small mb-1">Subject Teacher (Optional)</label>
                <select
                  className="form-select"
                  value={teacherUserId}
                  onChange={(e) => setTeacherUserId(e.target.value)}
                >
                  <option value="">— Unassigned —</option>
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.fullName}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-md-3">
                <Input
                  label="Room (Optional)"
                  value={room}
                  onChange={(e) => setRoom(e.target.value)}
                  placeholder="e.g. Room 204"
                />
              </div>
            </div>
            <div className="mt-3">
              <Button type="submit" variant="primary" disabled={!selectedClassId}>
                <i className="bi bi-check2-circle me-1" />
                Save Period
              </Button>
            </div>
          </form>
        </Card>
      )}

      {loading ? (
        <Loader message="Loading class timetable..." />
      ) : (
        <Card
          title={
            <>
              <i className="bi bi-calendar-week-fill text-primary me-2" />
              Weekly Class Timetable
            </>
          }
          actions={
            <div className="d-flex flex-wrap align-items-center gap-2">
              {classes.length > 0 && (
                <select
                  className="form-select form-select-sm w-auto"
                  value={selectedClassId}
                  onChange={(e) => void selectClass(e.target.value)}
                  aria-label="Select class for timetable"
                >
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              )}
              {isTeacher && (
                <button
                  type="button"
                  className={`btn btn-sm ${onlyMyPeriods ? 'btn-primary' : 'btn-outline-primary'}`}
                  onClick={() => setOnlyMyPeriods((prev) => !prev)}
                >
                  <i className="bi bi-person-check me-1" />
                  {onlyMyPeriods ? 'Showing My Periods' : `My Teaching Periods (${mySlotCount})`}
                </button>
              )}
              {canManage && !showAddForm && selectedClassId && (
                <Button variant="primary" onClick={() => setShowAddForm(true)}>
                  <i className="bi bi-plus-lg me-1" />
                  Add Period
                </Button>
              )}
            </div>
          }
        >
          {classes.length === 0 ? (
            <p className="text-muted mb-0">No class timetable available yet.</p>
          ) : visibleSlots.length === 0 ? (
            <p className="text-muted mb-0">
              {onlyMyPeriods
                ? 'You have no teaching periods assigned in this class.'
                : 'No timetable periods scheduled for this class yet.'}
            </p>
          ) : (
            <div className="row g-3">
              {DAYS.map((day) => {
                const daySlots = visibleSlots.filter((s) => s.dayOfWeek === day.value);
                if (daySlots.length === 0) return null;
                return (
                  <div className="col-12" key={day.value}>
                    <div className="border rounded overflow-hidden">
                      <div className="bg-light px-3 py-2 border-bottom d-flex justify-content-between align-items-center">
                        <span className="fw-semibold">{day.label}</span>
                        <Badge tone="blue">{daySlots.length} periods</Badge>
                      </div>
                      <div className="table-responsive">
                        <table className="table table-sm table-hover align-middle mb-0">
                          <thead>
                            <tr>
                              <th>Period</th>
                              <th>Time</th>
                              <th>Subject</th>
                              <th>Teacher</th>
                              <th>Room</th>
                              {canManage && <th>Action</th>}
                            </tr>
                          </thead>
                          <tbody>
                            {daySlots.map((slot) => (
                              <tr key={slot.id} className={slot.isMySlot ? 'table-primary' : undefined}>
                                <td className="fw-semibold">P{slot.periodNo}</td>
                                <td className="text-nowrap small">
                                  {slot.startTime} – {slot.endTime}
                                </td>
                                <td className="fw-semibold">
                                  {slot.subjectName}
                                  {slot.isMySlot && (
                                    <span className="ms-2">
                                      <Badge tone="green">My Class</Badge>
                                    </span>
                                  )}
                                </td>
                                <td>{slot.teacherName ?? <span className="text-muted small">Unassigned</span>}</td>
                                <td>{slot.room ?? <span className="text-muted small">—</span>}</td>
                                {canManage && (
                                  <td>
                                    <button
                                      type="button"
                                      className="btn btn-sm btn-outline-danger"
                                      onClick={() => setPendingDelete(slot)}
                                    >
                                      <i className="bi bi-trash" />
                                    </button>
                                  </td>
                                )}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      )}

      {pendingDelete && (
        <div className="modal d-block bg-dark bg-opacity-50" tabIndex={-1} role="dialog" aria-modal="true">
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content shadow">
              <div className="modal-header">
                <h5 className="modal-title fw-semibold">
                  <i className="bi bi-exclamation-triangle-fill text-danger me-2" />
                  Delete Timetable Period
                </h5>
                <button type="button" className="btn-close" onClick={() => setPendingDelete(null)} />
              </div>
              <div className="modal-body">
                <p className="mb-0">
                  Remove <strong>{pendingDelete.subjectName}</strong> (Period {pendingDelete.periodNo} on{' '}
                  {pendingDelete.dayOfWeek}) from <strong>{pendingDelete.className}</strong>?
                </p>
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  onClick={() => setPendingDelete(null)}
                  disabled={deleting}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={handleConfirmDelete}
                  disabled={deleting}
                >
                  {deleting ? 'Removing...' : 'Delete Period'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
