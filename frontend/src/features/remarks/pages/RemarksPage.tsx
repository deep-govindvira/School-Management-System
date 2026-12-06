import { useState, type FormEvent } from 'react';
import { Badge } from '../../../components/common/Badge';
import { Button } from '../../../components/common/Button';
import { Card } from '../../../components/common/Card';
import { Loader } from '../../../components/common/Loader';
import { useWorkspace } from '../../../store/workspaceStore';
import { aiService } from '../../ai/services/aiService';
import { useAuth } from '../../auth';
import { useRemarks } from '../hooks/useRemarks';
import type { RemarkCategory, StudentRemarkSummary } from '../types';

function toneForCategory(category: RemarkCategory): 'green' | 'blue' | 'amber' | 'red' {
  if (category === 'APPRECIATION') return 'green';
  if (category === 'BEHAVIOR') return 'amber';
  if (category === 'PTM') return 'blue';
  return 'blue';
}

export function RemarksPage() {
  const { hasRole } = useAuth();
  const { notifyError } = useWorkspace();
  const canPost = hasRole('SCHOOL_ADMIN') || hasRole('PRINCIPAL') || hasRole('TEACHER');
  const isParent = hasRole('PARENT');

  const { remarks, enrollments, loading, createRemark, acknowledgeRemark, deleteRemark } = useRemarks();

  const [categoryFilter, setCategoryFilter] = useState<'ALL' | RemarkCategory>('ALL');
  const [showAddForm, setShowAddForm] = useState(false);

  const [enrollmentId, setEnrollmentId] = useState('');
  const [category, setCategory] = useState<RemarkCategory>('ACADEMIC');
  const [note, setNote] = useState('');
  const [draftingAi, setDraftingAi] = useState(false);

  const [pendingDelete, setPendingDelete] = useState<StudentRemarkSummary | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filteredRemarks = remarks.filter((r) => categoryFilter === 'ALL' || r.category === categoryFilter);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    try {
      await createRemark({ enrollmentId, category, note });
      setNote('');
      setShowAddForm(false);
    } catch (err) {
      notifyError(err);
    }
  }

  async function handleDraftWithAi() {
    if (!enrollmentId) return;
    setDraftingAi(true);
    try {
      const res = await aiService.draftRemark(enrollmentId, category, note);
      setNote(res.draft);
    } catch (err) {
      notifyError(err);
    } finally {
      setDraftingAi(false);
    }
  }

  async function handleConfirmDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await deleteRemark(pendingDelete.id);
      setPendingDelete(null);
    } catch (err) {
      notifyError(err);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      {canPost && showAddForm && (
        <Card
          title={
            <>
              <i className="bi bi-chat-square-text-fill text-primary me-2" />
              Post Student Remark / PTM Note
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
              <div className="col-md-7">
                <label className="form-label fw-semibold small mb-1">Student</label>
                <select
                  className="form-select"
                  value={enrollmentId}
                  onChange={(e) => setEnrollmentId(e.target.value)}
                  required
                >
                  <option value="">Select enrolled student...</option>
                  {enrollments.map((enr) => (
                    <option key={enr.id} value={enr.id}>
                      {enr.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-md-5">
                <label className="form-label fw-semibold small mb-1">Category</label>
                <select
                  className="form-select"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as RemarkCategory)}
                >
                  <option value="ACADEMIC">Academic Feedback</option>
                  <option value="APPRECIATION">Appreciation / Merit</option>
                  <option value="PTM">PTM Meeting Note</option>
                  <option value="BEHAVIOR">Behavior / Conduct</option>
                </select>
              </div>
              <div className="col-12">
                <div className="d-flex justify-content-between align-items-center mb-1">
                  <label className="form-label fw-semibold small mb-0">Feedback / Remark</label>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-primary"
                    disabled={!enrollmentId || draftingAi}
                    onClick={handleDraftWithAi}
                  >
                    <i className="bi bi-stars me-1" />
                    {draftingAi ? 'Drafting...' : 'Draft with AI'}
                  </button>
                </div>
                <textarea
                  className="form-control"
                  rows={3}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Write constructive feedback for the parent and student..."
                  required
                />
              </div>
            </div>
            <div className="mt-3">
              <Button type="submit" variant="primary" disabled={enrollments.length === 0}>
                <i className="bi bi-check2-circle me-1" />
                Save Remark
              </Button>
            </div>
          </form>
        </Card>
      )}

      {loading ? (
        <Loader message="Loading student remarks & PTM notes..." />
      ) : (
        <Card
          title={
            <>
              <i className="bi bi-chat-square-text-fill text-primary me-2" />
              Parent–Teacher Remarks ({filteredRemarks.length})
            </>
          }
          actions={
            <div className="d-flex flex-wrap align-items-center gap-2">
              <select
                className="form-select form-select-sm w-auto"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value as 'ALL' | RemarkCategory)}
              >
                <option value="ALL">All Categories</option>
                <option value="ACADEMIC">Academic</option>
                <option value="APPRECIATION">Appreciation</option>
                <option value="PTM">PTM</option>
                <option value="BEHAVIOR">Behavior</option>
              </select>
              {canPost && !showAddForm && (
                <Button variant="primary" onClick={() => setShowAddForm(true)}>
                  <i className="bi bi-plus-lg me-1" />
                  Add Remark
                </Button>
              )}
            </div>
          }
        >
          {filteredRemarks.length === 0 ? (
            <p className="text-muted mb-0">No student remarks recorded matching the filter.</p>
          ) : (
            <div className="row g-3">
              {filteredRemarks.map((item) => (
                <div className="col-md-6" key={item.id}>
                  <div className="border rounded p-3 h-100 bg-light-subtle d-flex flex-column justify-content-between">
                    <div>
                      <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                        <div>
                          <div className="fw-semibold">{item.studentName}</div>
                          <div className="text-muted small">
                            {item.rollNumber} · {item.className}
                          </div>
                        </div>
                        <Badge tone={toneForCategory(item.category)}>{item.category}</Badge>
                      </div>
                      <p className="small mb-2">{item.note}</p>
                    </div>
                    <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 pt-2 border-top small">
                      <span className="text-muted">
                        By {item.authorName} · {new Date(item.createdAt).toLocaleDateString('en-IN')}
                      </span>
                      <div className="d-flex align-items-center gap-2">
                        {item.acknowledgedAt ? (
                          <Badge tone="green">
                            Acknowledged {new Date(item.acknowledgedAt).toLocaleDateString('en-IN')}
                          </Badge>
                        ) : isParent ? (
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-success"
                            onClick={() => void acknowledgeRemark(item.id, item.studentName).catch(notifyError)}
                          >
                            <i className="bi bi-check2-circle me-1" />
                            Acknowledge
                          </button>
                        ) : (
                          <Badge tone="amber">Awaiting Parent</Badge>
                        )}
                        {canPost && (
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
                </div>
              ))}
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
                  Delete Remark
                </h5>
                <button type="button" className="btn-close" onClick={() => setPendingDelete(null)} />
              </div>
              <div className="modal-body">
                <p className="mb-0">
                  Remove this {pendingDelete.category} remark for <strong>{pendingDelete.studentName}</strong>?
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
