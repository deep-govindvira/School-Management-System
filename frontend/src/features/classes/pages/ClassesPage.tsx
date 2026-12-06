import { useState, type FormEvent } from 'react';
import { Badge } from '../../../components/common/Badge';
import { Button } from '../../../components/common/Button';
import { Card } from '../../../components/common/Card';
import { Input } from '../../../components/common/Input';
import { Loader } from '../../../components/common/Loader';
import { useWorkspace } from '../../../store/workspaceStore';
import { useAuth } from '../../auth';
import { useClasses } from '../hooks/useClasses';
import type { SchoolClassSummary } from '../types';

export function ClassesPage() {
  const { me, hasRole } = useAuth();
  const { notifyError } = useWorkspace();
  const { classes, teachers, loading, createClass, updateClass, deleteClass } = useClasses();

  const canManage = hasRole('PRINCIPAL') || hasRole('SCHOOL_ADMIN');
  const isTeacher = hasRole('TEACHER');

  const [showAddForm, setShowAddForm] = useState(false);
  const [onlyMyClasses, setOnlyMyClasses] = useState(false);

  // Add class form
  const [gradeName, setGradeName] = useState('');
  const [sectionName, setSectionName] = useState('');
  const [academicYear, setAcademicYear] = useState('2026-2027');
  const [classTeacherId, setClassTeacherId] = useState('');
  const [capacity, setCapacity] = useState(40);

  // Edit class modal
  const [editingClass, setEditingClass] = useState<SchoolClassSummary | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  // Delete class modal
  const [pendingDelete, setPendingDelete] = useState<SchoolClassSummary | null>(null);
  const [deleting, setDeleting] = useState(false);

  const myClassesCount = classes.filter((c) => c.isMyClass).length;
  const visibleClasses = onlyMyClasses ? classes.filter((c) => c.isMyClass) : classes;

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    try {
      await createClass({
        gradeName,
        sectionName,
        academicYear,
        classTeacherId: classTeacherId || null,
        capacity,
      });
      setGradeName('');
      setSectionName('');
      setClassTeacherId('');
      setCapacity(40);
      setShowAddForm(false);
    } catch (err) {
      notifyError(err);
    }
  }

  async function handleSaveEdit(e: FormEvent) {
    e.preventDefault();
    if (!editingClass) return;
    setSavingEdit(true);
    try {
      await updateClass(editingClass.id, {
        gradeName: editingClass.gradeName,
        sectionName: editingClass.sectionName,
        academicYear: editingClass.academicYear,
        classTeacherId: editingClass.classTeacherId || null,
        capacity: editingClass.capacity,
      });
      setEditingClass(null);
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
      await deleteClass(pendingDelete.id, `${pendingDelete.gradeName} - ${pendingDelete.sectionName}`);
      setPendingDelete(null);
    } catch (err) {
      notifyError(err);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <Loader loading={loading} message="Loading classes & teachers..." />

      {isTeacher && (
        <div className="card shadow-sm mb-3">
          <div className="card-body d-flex flex-wrap align-items-center justify-content-between gap-2">
            <div className="d-flex align-items-center gap-2">
              <span className="badge bg-primary-subtle text-primary-emphasis border border-primary-subtle p-2 rounded-3 fs-5">
                <i className="bi bi-easel2-fill" />
              </span>
              <div>
                <div className="fw-semibold">My Assigned Classes: {myClassesCount}</div>
                <small className="text-body-secondary">Classes where you are the Class Teacher</small>
              </div>
            </div>
            <div className="form-check form-switch mb-0">
              <input
                className="form-check-input"
                type="checkbox"
                id="onlyMyClassesSwitch"
                checked={onlyMyClasses}
                onChange={(e) => setOnlyMyClasses(e.target.checked)}
              />
              <label className="form-check-label small fw-semibold" htmlFor="onlyMyClassesSwitch">
                Show My Assigned Classes Only
              </label>
            </div>
          </div>
        </div>
      )}

      {canManage && (
        <div className="d-flex justify-content-end mb-3">
          <Button
            variant={showAddForm ? 'default' : 'primary'}
            onClick={() => setShowAddForm((v) => !v)}
          >
            <i className={`bi ${showAddForm ? 'bi-x-lg' : 'bi-plus-lg'}`} />
            <span>{showAddForm ? 'Hide Add Class Form' : 'Add Class'}</span>
          </Button>
        </div>
      )}

      {canManage && showAddForm && (
        <Card
          title={
            <>
              <i className="bi bi-easel2-fill me-2 text-primary" />
              Create New Class &amp; Assign Teacher
            </>
          }
        >
          <form onSubmit={handleCreate}>
            <div className="row g-3 mb-3">
              <div className="col-12 col-sm-6 col-lg-3">
                <label className="form-label small fw-semibold">
                  <i className="bi bi-mortarboard me-1" /> Class / Grade
                </label>
                <Input
                  placeholder="e.g. Class X"
                  value={gradeName}
                  onChange={(e) => setGradeName(e.target.value)}
                  required
                />
              </div>
              <div className="col-12 col-sm-6 col-lg-2">
                <label className="form-label small fw-semibold">
                  <i className="bi bi-grid me-1" /> Section
                </label>
                <Input
                  placeholder="e.g. A"
                  value={sectionName}
                  onChange={(e) => setSectionName(e.target.value)}
                  required
                />
              </div>
              <div className="col-12 col-sm-6 col-lg-2">
                <label className="form-label small fw-semibold">
                  <i className="bi bi-calendar-event me-1" /> Year
                </label>
                <Input
                  placeholder="2026-2027"
                  value={academicYear}
                  onChange={(e) => setAcademicYear(e.target.value)}
                  required
                />
              </div>
              <div className="col-12 col-sm-6 col-lg-3">
                <label className="form-label small fw-semibold">
                  <i className="bi bi-easel me-1" /> Class Teacher
                </label>
                <select
                  className="form-select"
                  value={classTeacherId}
                  onChange={(e) => setClassTeacherId(e.target.value)}
                >
                  <option value="">Unassigned</option>
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.fullName} ({t.email})
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-12 col-sm-6 col-lg-2">
                <label className="form-label small fw-semibold">
                  <i className="bi bi-people me-1" /> Seat Limit
                </label>
                <Input
                  type="number"
                  min={1}
                  value={capacity}
                  onChange={(e) => setCapacity(Number(e.target.value))}
                  required
                />
              </div>
            </div>
            <Button variant="primary" type="submit">
              <i className="bi bi-check-lg" />
              <span>Save Class</span>
            </Button>
          </form>
        </Card>
      )}

      <Card
        title={
          <>
            <i className="bi bi-easel2-fill me-2 text-primary" />
            Classes &amp; Class Teachers in {me?.tenant.name ?? 'School'} ({visibleClasses.length})
          </>
        }
      >
        {visibleClasses.length === 0 ? (
          <p className="text-body-secondary mb-0">
            <i className="bi bi-info-circle me-1" />
            {onlyMyClasses ? 'You are not assigned as Class Teacher to any classes yet.' : 'No classes added yet.'}
          </p>
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th><i className="bi bi-mortarboard me-1" />Class / Section</th>
                  <th><i className="bi bi-calendar-event me-1" />Academic Year</th>
                  <th><i className="bi bi-easel me-1" />Class Teacher</th>
                  <th><i className="bi bi-people me-1" />Capacity</th>
                  {canManage && <th><i className="bi bi-sliders me-1" />Actions</th>}
                </tr>
              </thead>
              <tbody>
                {visibleClasses.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <strong>{c.gradeName} &ndash; {c.sectionName}</strong>
                    </td>
                    <td><code>{c.academicYear}</code></td>
                    <td>
                      {c.classTeacherName ? (
                        <div className="d-flex flex-wrap align-items-center gap-2">
                          <span>
                            <i className="bi bi-person-fill me-1 text-primary" />
                            <strong>{c.classTeacherName}</strong>
                            <small className="text-body-secondary ms-1">({c.classTeacherEmail})</small>
                          </span>
                          {c.isMyClass && (
                            <Badge tone="green">
                              <i className="bi bi-check-circle-fill me-1" />
                              You
                            </Badge>
                          )}
                        </div>
                      ) : (
                        <Badge tone="amber">Not Assigned</Badge>
                      )}
                    </td>
                    <td>{c.capacity}</td>
                    {canManage && (
                      <td>
                        <div className="d-flex flex-wrap gap-1">
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-primary d-inline-flex align-items-center gap-1"
                            onClick={() => setEditingClass({ ...c })}
                          >
                            <i className="bi bi-pencil-square" />
                            <span>Edit / Assign</span>
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-danger d-inline-flex align-items-center gap-1"
                            onClick={() => setPendingDelete(c)}
                          >
                            <i className="bi bi-trash3" />
                            <span>Delete</span>
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {editingClass && (
        <div
          className="modal d-block bg-dark bg-opacity-50"
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-labelledby="editClassModalTitle"
        >
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content shadow">
              <form onSubmit={handleSaveEdit}>
                <div className="modal-header">
                  <h5 className="modal-title fw-bold d-flex align-items-center gap-2" id="editClassModalTitle">
                    <i className="bi bi-pencil-square text-primary" />
                    <span>Edit Class &amp; Teacher</span>
                  </h5>
                  <button
                    type="button"
                    className="btn-close"
                    aria-label="Close"
                    disabled={savingEdit}
                    onClick={() => setEditingClass(null)}
                  />
                </div>
                <div className="modal-body d-flex flex-column gap-3">
                  <div className="row g-2">
                    <div className="col-6">
                      <label className="form-label small fw-semibold">Class / Grade</label>
                      <Input
                        value={editingClass.gradeName}
                        onChange={(e) => setEditingClass({ ...editingClass, gradeName: e.target.value })}
                        required
                      />
                    </div>
                    <div className="col-6">
                      <label className="form-label small fw-semibold">Section</label>
                      <Input
                        value={editingClass.sectionName}
                        onChange={(e) => setEditingClass({ ...editingClass, sectionName: e.target.value })}
                        required
                      />
                    </div>
                  </div>
                  <div className="row g-2">
                    <div className="col-6">
                      <label className="form-label small fw-semibold">Academic Year</label>
                      <Input
                        value={editingClass.academicYear}
                        onChange={(e) => setEditingClass({ ...editingClass, academicYear: e.target.value })}
                        required
                      />
                    </div>
                    <div className="col-6">
                      <label className="form-label small fw-semibold">Seat Limit</label>
                      <Input
                        type="number"
                        min={1}
                        value={editingClass.capacity}
                        onChange={(e) => setEditingClass({ ...editingClass, capacity: Number(e.target.value) })}
                        required
                      />
                    </div>
                  </div>
                  <div>
                    <label className="form-label small fw-semibold">Class Teacher</label>
                    <select
                      className="form-select"
                      value={editingClass.classTeacherId ?? ''}
                      onChange={(e) =>
                        setEditingClass({ ...editingClass, classTeacherId: e.target.value || null })
                      }
                    >
                      <option value="">Unassigned</option>
                      {teachers.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.fullName} ({t.email})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="modal-footer">
                  <button
                    type="button"
                    className="btn btn-outline-secondary d-inline-flex align-items-center gap-1"
                    disabled={savingEdit}
                    onClick={() => setEditingClass(null)}
                  >
                    <i className="bi bi-x-lg" />
                    <span>Cancel</span>
                  </button>
                  <button
                    type="submit"
                    className="btn btn-primary d-inline-flex align-items-center gap-1"
                    disabled={savingEdit}
                  >
                    <i className="bi bi-check-lg" />
                    <span>{savingEdit ? 'Saving...' : 'Save Class'}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {pendingDelete && (
        <div
          className="modal d-block bg-dark bg-opacity-50"
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-labelledby="deleteClassModalTitle"
        >
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content shadow">
              <div className="modal-header">
                <h5 className="modal-title fw-bold d-flex align-items-center gap-2" id="deleteClassModalTitle">
                  <i className="bi bi-exclamation-triangle-fill text-danger" />
                  <span>Confirm Class Deletion</span>
                </h5>
                <button
                  type="button"
                  className="btn-close"
                  aria-label="Close"
                  disabled={deleting}
                  onClick={() => setPendingDelete(null)}
                />
              </div>
              <div className="modal-body">
                <p className="mb-0">
                  Are you sure you want to delete{' '}
                  <strong>
                    {pendingDelete.gradeName} &ndash; {pendingDelete.sectionName}
                  </strong>{' '}
                  (<code>{pendingDelete.academicYear}</code>)?
                </p>
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-outline-secondary d-inline-flex align-items-center gap-1"
                  disabled={deleting}
                  onClick={() => setPendingDelete(null)}
                >
                  <i className="bi bi-x-lg" />
                  <span>Cancel</span>
                </button>
                <button
                  type="button"
                  className="btn btn-danger d-inline-flex align-items-center gap-1"
                  disabled={deleting}
                  onClick={() => void handleConfirmDelete()}
                >
                  <i className="bi bi-trash3-fill" />
                  <span>{deleting ? 'Deleting...' : 'Yes, Delete Class'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
