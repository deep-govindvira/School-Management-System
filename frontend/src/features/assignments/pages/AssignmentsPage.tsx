import { useEffect, useState, type FormEvent } from 'react';
import { Badge } from '../../../components/common/Badge';
import { Button } from '../../../components/common/Button';
import { Card } from '../../../components/common/Card';
import { FormattedText } from '../../../components/common/FormattedText';
import { Input } from '../../../components/common/Input';
import { Loader } from '../../../components/common/Loader';
import { useWorkspace } from '../../../store/workspaceStore';
import { aiService } from '../../ai/services/aiService';
import { useAuth } from '../../auth';
import { catalogService } from '../../catalog/services/catalogService';
import type { SubjectSummary } from '../../catalog/types';
import { useAssignments } from '../hooks/useAssignments';
import type { AssignmentSummary } from '../types';

export function AssignmentsPage() {
  const { hasRole } = useAuth();
  const { notifyError } = useWorkspace();
  const canManage = hasRole('SCHOOL_ADMIN') || hasRole('PRINCIPAL') || hasRole('TEACHER');

  const {
    assignments,
    classes,
    loading,
    filterByClass,
    createAssignment,
    deleteAssignment,
  } = useAssignments();

  const [classFilter, setClassFilter] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [subjects, setSubjects] = useState<SubjectSummary[]>([]);

  useEffect(() => {
    if (!canManage) return;
    catalogService
      .getOverview()
      .then((c) => setSubjects(c.subjects))
      .catch(() => {});
  }, [canManage]);

  // Create form state
  const [classId, setClassId] = useState('');
  const [subjectName, setSubjectName] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState(new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10));
  const [draftingAi, setDraftingAi] = useState(false);

  // Delete confirmation modal
  const [pendingDelete, setPendingDelete] = useState<AssignmentSummary | null>(null);
  const [deleting, setDeleting] = useState(false);

  const today = new Date().toISOString().slice(0, 10);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    try {
      await createAssignment(
        {
          classId,
          subjectName,
          title,
          description: description.trim() || null,
          dueDate,
        },
        classFilter,
      );
      setSubjectName('');
      setTitle('');
      setDescription('');
      setShowAddForm(false);
    } catch (err) {
      notifyError(err);
    }
  }

  async function handleConfirmDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await deleteAssignment(pendingDelete.id, pendingDelete.title, classFilter);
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
              <i className="bi bi-journal-plus text-primary me-2" />
              Post Class Homework / Assignment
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
                  label="Subject"
                  list="catalog-assignment-subjects"
                  value={subjectName}
                  onChange={(e) => setSubjectName(e.target.value)}
                  placeholder="e.g. Mathematics (Standard)"
                  required
                />
                <datalist id="catalog-assignment-subjects">
                  {subjects.map((sub) => (
                    <option key={sub.id} value={sub.name} />
                  ))}
                </datalist>
              </div>
              <div className="col-md-4">
                <Input
                  label="Due Date"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  required
                />
              </div>
              <div className="col-12">
                <Input
                  label="Assignment Title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Chapter 8 Practice Worksheet"
                  required
                />
              </div>
              <div className="col-12">
                <div className="d-flex justify-content-between align-items-center mb-1">
                  <label className="form-label fw-semibold small mb-0">Instructions / Details (Optional)</label>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-primary"
                    disabled={!subjectName.trim() || draftingAi}
                    onClick={async () => {
                      setDraftingAi(true);
                      try {
                        const cls = classes.find((c) => c.id === classId)?.label;
                        const res = await aiService.draftAssignment(subjectName, title || subjectName, cls);
                        setTitle(res.title);
                        setDescription(res.description);
                      } catch (err) {
                        notifyError(err);
                      } finally {
                        setDraftingAi(false);
                      }
                    }}
                  >
                    <i className="bi bi-stars me-1" />
                    {draftingAi ? 'Drafting...' : 'Draft Homework with AI'}
                  </button>
                </div>
                <textarea
                  className="form-control"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Exercises, page numbers, submission notes..."
                />
              </div>
            </div>
            <div className="mt-3">
              <Button type="submit" variant="primary" disabled={classes.length === 0}>
                <i className="bi bi-check2-circle me-1" />
                Publish Assignment
              </Button>
            </div>
          </form>
        </Card>
      )}

      {loading ? (
        <Loader message="Loading homework & assignments..." />
      ) : (
        <Card
          title={
            <>
              <i className="bi bi-journal-text text-primary me-2" />
              Homework &amp; Assignments ({assignments.length})
            </>
          }
          actions={
            <div className="d-flex flex-wrap align-items-center gap-2">
              {classes.length > 0 && (
                <select
                  className="form-select form-select-sm w-auto"
                  value={classFilter}
                  onChange={(e) => {
                    const next = e.target.value;
                    setClassFilter(next);
                    void filterByClass(next);
                  }}
                >
                  <option value="">All Visible Classes</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              )}
              {canManage && !showAddForm && (
                <Button variant="primary" onClick={() => setShowAddForm(true)}>
                  <i className="bi bi-plus-lg me-1" />
                  Post Homework
                </Button>
              )}
            </div>
          }
        >
          {assignments.length === 0 ? (
            <p className="text-muted mb-0">No assignments posted for this class yet.</p>
          ) : (
            <div className="row g-3">
              {assignments.map((item) => {
                const isPastDue = item.dueDate < today;
                return (
                  <div className="col-md-6" key={item.id}>
                    <div className="border rounded p-3 h-100 d-flex flex-column justify-content-between bg-light-subtle">
                      <div>
                        <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                          <div>
                            <h6 className="fw-semibold mb-1">{item.title}</h6>
                            <div className="d-flex flex-wrap gap-1">
                              <Badge tone="blue">{item.className}</Badge>
                              <Badge tone="default">{item.subjectName}</Badge>
                            </div>
                          </div>
                          <Badge tone={isPastDue ? 'red' : 'green'}>
                            {isPastDue ? `Past Due · ${item.dueDate}` : `Due ${item.dueDate}`}
                          </Badge>
                        </div>
                        {item.description && (
                          <FormattedText text={item.description} className="small text-body-secondary mb-2 mt-2" />
                        )}
                      </div>
                      <div className="d-flex justify-content-between align-items-center pt-2 border-top small text-muted">
                        <span>
                          <i className="bi bi-person me-1" />
                          Posted by {item.assignedByName}
                        </span>
                        {canManage && (
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-danger"
                            onClick={() => setPendingDelete(item)}
                          >
                            <i className="bi bi-trash" />
                          </button>
                        )}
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
                  Delete Assignment
                </h5>
                <button type="button" className="btn-close" onClick={() => setPendingDelete(null)} />
              </div>
              <div className="modal-body">
                <p className="mb-0">
                  Remove homework <strong>{pendingDelete.title}</strong> ({pendingDelete.className})?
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
                  {deleting ? 'Deleting...' : 'Delete'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
