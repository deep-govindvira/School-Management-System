import { useState, type ChangeEvent, type FormEvent } from 'react';
import { Badge } from '../../../components/common/Badge';
import { Button } from '../../../components/common/Button';
import { Card } from '../../../components/common/Card';
import { Input } from '../../../components/common/Input';
import { Loader } from '../../../components/common/Loader';
import { useWorkspace } from '../../../store/workspaceStore';
import { downloadCsv, parseCsvText, printEnrollmentSlip } from '../../../utils/exportUtils';
import { useAuth } from '../../auth';
import { useEnrollments } from '../hooks/useEnrollments';
import type { BulkEnrollRowPayload, EnrollmentSummary } from '../types';

export function EnrollmentsPage() {
  const { me, hasRole } = useAuth();
  const { notifyError } = useWorkspace();
  const {
    enrollments,
    classes,
    students,
    parents,
    loading,
    createEnrollment,
    bulkEnroll,
    updateEnrollment,
    deleteEnrollment,
  } = useEnrollments();

  const canManage = hasRole('PRINCIPAL') || hasRole('SCHOOL_ADMIN');
  const isParentOrStudent = hasRole('PARENT') || hasRole('STUDENT');

  const [showAddForm, setShowAddForm] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [classFilter, setClassFilter] = useState('');

  // Create form state
  const [classId, setClassId] = useState('');
  const [studentUserId, setStudentUserId] = useState('');
  const [parentUserId, setParentUserId] = useState('');
  const [rollNumber, setRollNumber] = useState('');

  // Edit modal state
  const [editing, setEditing] = useState<EnrollmentSummary | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  // Delete confirmation modal state
  const [pendingDelete, setPendingDelete] = useState<EnrollmentSummary | null>(null);
  const [deleting, setDeleting] = useState(false);

  const enrolledStudentIds = new Set(enrollments.map((e) => e.studentUserId));
  const unenrolledStudents = students.filter((s) => !enrolledStudentIds.has(s.id));

  const query = searchTerm.trim().toLowerCase();
  const filteredEnrollments = enrollments.filter((e) => {
    if (classFilter && e.classId !== classFilter) return false;
    if (!query) return true;
    return (
      e.studentName.toLowerCase().includes(query) ||
      e.studentEmail.toLowerCase().includes(query) ||
      e.rollNumber.toLowerCase().includes(query) ||
      e.className.toLowerCase().includes(query) ||
      (e.parentName && e.parentName.toLowerCase().includes(query))
    );
  });

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    try {
      await createEnrollment({
        classId,
        studentUserId,
        parentUserId: parentUserId || null,
        rollNumber,
      });
      setClassId('');
      setStudentUserId('');
      setParentUserId('');
      setRollNumber('');
      setShowAddForm(false);
    } catch (err) {
      notifyError(err);
    }
  }

  async function handleSaveEdit(e: FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setSavingEdit(true);
    try {
      await updateEnrollment(editing.id, {
        classId: editing.classId,
        parentUserId: editing.parentUserId || null,
        rollNumber: editing.rollNumber,
      });
      setEditing(null);
    } catch (err) {
      notifyError(err);
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleConfirmDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await deleteEnrollment(pendingDelete.id, pendingDelete.studentName);
      setPendingDelete(null);
    } catch (err) {
      notifyError(err);
    } finally {
      setDeleting(false);
    }
  }

  async function handleBulkCsvUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const rows = parseCsvText(text);
      if (rows.length < 2) {
        throw new Error('CSV must include a header row and at least one enrollment row');
      }
      const items: BulkEnrollRowPayload[] = rows
        .slice(1)
        .filter((cols) => cols[0] && cols[1] && cols[2])
        .map((cols) => ({
          studentEmail: cols[0].trim(),
          classLabel: cols[1].trim(),
          rollNumber: cols[2].trim(),
          parentEmail: cols[3]?.trim() || null,
        }));
      if (items.length === 0) {
        throw new Error('No complete rows found (Student Email, Class Label, Roll Number required)');
      }
      await bulkEnroll({ items });
    } catch (err) {
      notifyError(err);
    }
  }

  return (
    <>
      {canManage && showAddForm && (
        <Card
          title={
            <>
              <i className="bi bi-person-plus-fill text-primary me-2" />
              Enroll Student in Class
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
              <div className="col-md-6">
                <label className="form-label fw-semibold small mb-1">Student</label>
                <select
                  className="form-select"
                  value={studentUserId}
                  onChange={(e) => setStudentUserId(e.target.value)}
                  required
                >
                  <option value="">Select student...</option>
                  {unenrolledStudents.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.fullName} ({s.email})
                    </option>
                  ))}
                </select>
                {unenrolledStudents.length === 0 && (
                  <div className="form-text text-muted">All active students are already enrolled in a class.</div>
                )}
              </div>

              <div className="col-md-6">
                <label className="form-label fw-semibold small mb-1">Class / Section</label>
                <select
                  className="form-select"
                  value={classId}
                  onChange={(e) => setClassId(e.target.value)}
                  required
                >
                  <option value="">Select class...</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="col-md-4">
                <Input
                  label="Roll Number"
                  value={rollNumber}
                  onChange={(e) => setRollNumber(e.target.value)}
                  placeholder="e.g. NAL-8A-01"
                  required
                />
              </div>

              <div className="col-md-8">
                <label className="form-label fw-semibold small mb-1">Linked Parent / Guardian (Optional)</label>
                <select
                  className="form-select"
                  value={parentUserId}
                  onChange={(e) => setParentUserId(e.target.value)}
                >
                  <option value="">— No parent linked yet —</option>
                  {parents.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.fullName} ({p.email})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mt-3">
              <Button type="submit" variant="primary" disabled={unenrolledStudents.length === 0}>
                <i className="bi bi-check2-circle me-1" />
                Save Enrollment
              </Button>
            </div>
          </form>
        </Card>
      )}

      {loading ? (
        <Loader message="Loading student enrollments..." />
      ) : isParentOrStudent && !canManage && !hasRole('TEACHER') ? (
        <Card
          title={
            <>
              <i className="bi bi-mortarboard-fill text-primary me-2" />
              {hasRole('PARENT') ? 'Linked Children & Classes' : 'My Class Enrollment'}
            </>
          }
        >
          {enrollments.length === 0 ? (
            <p className="text-muted mb-0">No active class enrollment record found yet.</p>
          ) : (
            <div className="row g-3">
              {enrollments.map((item) => (
                <div className="col-md-6" key={item.id}>
                  <div className="border rounded p-3 h-100 bg-light-subtle">
                    <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                      <div>
                        <div className="fw-semibold fs-6">{item.studentName}</div>
                        <div className="text-muted small">{item.studentEmail}</div>
                      </div>
                      <Badge tone="blue">{item.rollNumber}</Badge>
                    </div>
                    <div className="small d-flex flex-column gap-1 mt-2">
                      <div>
                        <span className="text-muted">Class: </span>
                        <span className="fw-semibold">{item.className}</span> ({item.academicYear})
                      </div>
                      <div>
                        <span className="text-muted">Class Teacher: </span>
                        <span className="fw-medium">{item.classTeacherName ?? 'Unassigned'}</span>
                      </div>
                      {item.parentName && (
                        <div>
                          <span className="text-muted">Parent / Guardian: </span>
                          <span className="fw-medium">{item.parentName}</span>
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-primary mt-3"
                      onClick={() => printEnrollmentSlip(item, me?.tenant.name ?? 'School Enrollment')}
                    >
                      <i className="bi bi-printer me-1" />
                      Print ID Slip
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      ) : (
        <Card
          title={
            <>
              <i className="bi bi-mortarboard-fill text-primary me-2" />
              Student Enrollments &amp; Parent Links ({filteredEnrollments.length})
            </>
          }
          actions={
            <div className="d-flex flex-wrap align-items-center gap-2">
              {canManage && (
                <>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-secondary"
                    onClick={() => {
                      const sampleClass = classes[0]?.label ?? 'Class X - A (2026-2027)';
                      const sampleRows =
                        unenrolledStudents.length > 0
                          ? unenrolledStudents.map((s, idx) => [
                              s.email,
                              sampleClass,
                              `NEW-${String(idx + 1).padStart(2, '0')}`,
                              '',
                            ])
                          : [['student@school.edu.in', sampleClass, '10A-02', 'parent@school.edu.in']];
                      downloadCsv(
                        'bulk-enrollment-template.csv',
                        ['Student Email', 'Class Label', 'Roll Number', 'Parent Email (Optional)'],
                        sampleRows,
                      );
                    }}
                  >
                    <i className="bi bi-file-earmark-spreadsheet me-1" />
                    Template CSV
                  </button>
                  <label className="btn btn-sm btn-outline-primary mb-0">
                    <i className="bi bi-upload me-1" />
                    Bulk Enroll CSV
                    <input type="file" accept=".csv,text/csv" className="d-none" onChange={handleBulkCsvUpload} />
                  </label>
                </>
              )}
              {filteredEnrollments.length > 0 && (
                <button
                  type="button"
                  className="btn btn-sm btn-outline-secondary"
                  onClick={() =>
                    downloadCsv(
                      'student-enrollments.csv',
                      ['Roll #', 'Student Name', 'Student Email', 'Class', 'Academic Year', 'Class Teacher', 'Parent Name', 'Parent Email'],
                      filteredEnrollments.map((item) => [
                        item.rollNumber,
                        item.studentName,
                        item.studentEmail,
                        item.className,
                        item.academicYear,
                        item.classTeacherName,
                        item.parentName,
                        item.parentEmail,
                      ]),
                    )
                  }
                >
                  <i className="bi bi-download me-1" />
                  Export CSV
                </button>
              )}
              {canManage && !showAddForm && (
                <Button variant="primary" onClick={() => setShowAddForm(true)}>
                  <i className="bi bi-plus-lg me-1" />
                  Enroll Student
                </Button>
              )}
            </div>
          }
        >
          <div className="row g-2 mb-3">
            <div className="col-md-7">
              <div className="input-group">
                <span className="input-group-text">
                  <i className="bi bi-search" />
                </span>
                <input
                  type="search"
                  className="form-control"
                  placeholder="Search by student name, roll number, class, or parent..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
            </div>
            <div className="col-md-5">
              <select
                className="form-select"
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
              >
                <option value="">All Classes</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {filteredEnrollments.length === 0 ? (
            <p className="text-muted mb-0">
              {enrollments.length === 0
                ? 'No students enrolled in classes yet.'
                : 'No enrollments match the current filter.'}
            </p>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th>Roll #</th>
                    <th>Student</th>
                    <th>Class</th>
                    <th>Class Teacher</th>
                    <th>Linked Parent</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredEnrollments.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <Badge tone="blue">{item.rollNumber}</Badge>
                      </td>
                      <td>
                        <div className="fw-semibold">{item.studentName}</div>
                        <div className="text-muted small">{item.studentEmail}</div>
                      </td>
                      <td>
                        <div className="fw-medium">{item.className}</div>
                        <div className="text-muted small">{item.academicYear}</div>
                      </td>
                      <td>
                        {item.classTeacherName ?? <span className="text-muted small">Unassigned</span>}
                      </td>
                      <td>
                        {item.parentName ? (
                          <div>
                            <div className="fw-medium">{item.parentName}</div>
                            <div className="text-muted small">{item.parentEmail}</div>
                          </div>
                        ) : (
                          <Badge tone="amber">No Parent Linked</Badge>
                        )}
                      </td>
                      <td>
                        <div className="d-flex gap-1">
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-primary"
                            onClick={() => printEnrollmentSlip(item, me?.tenant.name ?? 'School Enrollment')}
                            title="Print Student ID Slip"
                          >
                            <i className="bi bi-printer" />
                          </button>
                          {canManage && (
                            <>
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-secondary"
                                onClick={() => setEditing({ ...item })}
                              >
                                <i className="bi bi-pencil me-1" />
                                Edit
                              </button>
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-danger"
                                onClick={() => setPendingDelete(item)}
                              >
                                <i className="bi bi-trash" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {editing && (
        <div className="modal d-block bg-dark bg-opacity-50" tabIndex={-1} role="dialog" aria-modal="true">
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content shadow">
              <form onSubmit={handleSaveEdit}>
                <div className="modal-header">
                  <h5 className="modal-title fw-semibold">
                    <i className="bi bi-pencil-square text-primary me-2" />
                    Update Enrollment — {editing.studentName}
                  </h5>
                  <button type="button" className="btn-close" onClick={() => setEditing(null)} />
                </div>
                <div className="modal-body d-flex flex-column gap-3">
                  <div>
                    <label className="form-label fw-semibold small mb-1">Class / Section</label>
                    <select
                      className="form-select"
                      value={editing.classId}
                      onChange={(e) => setEditing({ ...editing, classId: e.target.value })}
                      required
                    >
                      {classes.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <Input
                    label="Roll Number"
                    value={editing.rollNumber}
                    onChange={(e) => setEditing({ ...editing, rollNumber: e.target.value })}
                    required
                  />
                  <div>
                    <label className="form-label fw-semibold small mb-1">Linked Parent / Guardian</label>
                    <select
                      className="form-select"
                      value={editing.parentUserId ?? ''}
                      onChange={(e) => setEditing({ ...editing, parentUserId: e.target.value || null })}
                    >
                      <option value="">— No parent linked —</option>
                      {parents.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.fullName} ({p.email})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="modal-footer">
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={() => setEditing(null)}
                    disabled={savingEdit}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={savingEdit}>
                    {savingEdit ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {pendingDelete && (
        <div className="modal d-block bg-dark bg-opacity-50" tabIndex={-1} role="dialog" aria-modal="true">
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content shadow">
              <div className="modal-header">
                <h5 className="modal-title fw-semibold">
                  <i className="bi bi-exclamation-triangle-fill text-danger me-2" />
                  Remove Student Enrollment
                </h5>
                <button type="button" className="btn-close" onClick={() => setPendingDelete(null)} />
              </div>
              <div className="modal-body">
                <p className="mb-0">
                  Remove <strong>{pendingDelete.studentName}</strong> ({pendingDelete.rollNumber}) from{' '}
                  <strong>{pendingDelete.className}</strong>? Associated attendance and fee records linked to this
                  enrollment will also be removed.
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
                  {deleting ? 'Removing...' : 'Remove Enrollment'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
