import { useEffect, useState, type FormEvent } from 'react';
import { Badge } from '../../../components/common/Badge';
import { Button } from '../../../components/common/Button';
import { Card } from '../../../components/common/Card';
import { Input } from '../../../components/common/Input';
import { Loader } from '../../../components/common/Loader';
import { useWorkspace } from '../../../store/workspaceStore';
import { useAuth } from '../../auth';
import { useLeaves } from '../hooks/useLeaves';
import type { LeaveStatus, LeaveSummary } from '../types';

function statusTone(status: LeaveStatus): 'amber' | 'green' | 'red' {
  if (status === 'APPROVED') return 'green';
  if (status === 'REJECTED') return 'red';
  return 'amber';
}

export function LeavesPage() {
  const { hasRole } = useAuth();
  const { notifyError } = useWorkspace();
  const { leaves, enrollments, loading, submitLeave, reviewLeave, deleteLeave } = useLeaves();

  const canReview = hasRole('SCHOOL_ADMIN') || hasRole('PRINCIPAL') || hasRole('TEACHER');
  const canApply = hasRole('PARENT') || hasRole('STUDENT');
  const isLeader = hasRole('SCHOOL_ADMIN') || hasRole('PRINCIPAL');

  const [statusFilter, setStatusFilter] = useState<'ALL' | LeaveStatus>('ALL');
  const [showApplyForm, setShowApplyForm] = useState(false);

  // Submit form state
  const [enrollmentId, setEnrollmentId] = useState('');
  const [fromDate, setFromDate] = useState(new Date(Date.now() + 86400000).toISOString().slice(0, 10));
  const [toDate, setToDate] = useState(new Date(Date.now() + 86400000).toISOString().slice(0, 10));
  const [reason, setReason] = useState('');

  // Review modal state
  const [reviewing, setReviewing] = useState<{ item: LeaveSummary; decision: 'APPROVED' | 'REJECTED' } | null>(null);
  const [reviewNote, setReviewNote] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  // Delete confirmation modal
  const [pendingDelete, setPendingDelete] = useState<LeaveSummary | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!enrollmentId && enrollments.length > 0) {
      setEnrollmentId(enrollments[0].id);
    }
  }, [enrollmentId, enrollments]);

  const filteredLeaves = leaves.filter((item) => statusFilter === 'ALL' || item.status === statusFilter);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    try {
      await submitLeave({ enrollmentId, fromDate, toDate, reason });
      setReason('');
      setShowApplyForm(false);
    } catch (err) {
      notifyError(err);
    }
  }

  async function handleConfirmReview(e: FormEvent) {
    e.preventDefault();
    if (!reviewing) return;
    setSubmittingReview(true);
    try {
      await reviewLeave(reviewing.item.id, {
        status: reviewing.decision,
        reviewNote: reviewNote.trim() || null,
      });
      setReviewing(null);
      setReviewNote('');
    } catch (err) {
      notifyError(err);
    } finally {
      setSubmittingReview(false);
    }
  }

  async function handleConfirmDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await deleteLeave(pendingDelete.id);
      setPendingDelete(null);
    } catch (err) {
      notifyError(err);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      {canApply && showApplyForm && (
        <Card
          title={
            <>
              <i className="bi bi-calendar-minus-fill text-primary me-2" />
              Submit Student Leave Request
            </>
          }
          actions={
            <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setShowApplyForm(false)}>
              Cancel
            </button>
          }
        >
          <form onSubmit={handleSubmit}>
            <div className="row g-3">
              <div className="col-md-6">
                <label className="form-label fw-semibold small mb-1">Student</label>
                <select
                  className="form-select"
                  value={enrollmentId}
                  onChange={(e) => setEnrollmentId(e.target.value)}
                  required
                >
                  <option value="">Select student...</option>
                  {enrollments.map((enr) => (
                    <option key={enr.id} value={enr.id}>
                      {enr.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-md-3">
                <Input
                  label="From Date"
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  required
                />
              </div>
              <div className="col-md-3">
                <Input
                  label="To Date"
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  required
                />
              </div>
              <div className="col-12">
                <Input
                  label="Reason for Leave"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="e.g. Fever & doctor checkup / Family event"
                  required
                />
              </div>
            </div>
            <div className="mt-3">
              <Button type="submit" variant="primary" disabled={enrollments.length === 0}>
                <i className="bi bi-send me-1" />
                Submit Leave Application
              </Button>
            </div>
          </form>
        </Card>
      )}

      {loading ? (
        <Loader message="Loading leave applications..." />
      ) : (
        <Card
          title={
            <>
              <i className="bi bi-envelope-paper-fill text-primary me-2" />
              Student Leave Requests ({filteredLeaves.length})
            </>
          }
          actions={
            <div className="d-flex flex-wrap align-items-center gap-2">
              <select
                className="form-select form-select-sm w-auto"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'ALL' | LeaveStatus)}
              >
                <option value="ALL">All Statuses</option>
                <option value="PENDING">Pending Only</option>
                <option value="APPROVED">Approved Only</option>
                <option value="REJECTED">Rejected Only</option>
              </select>
              {canApply && enrollments.length > 0 && !showApplyForm && (
                <Button variant="primary" onClick={() => setShowApplyForm(true)}>
                  <i className="bi bi-plus-lg me-1" />
                  Apply Leave
                </Button>
              )}
            </div>
          }
        >
          {filteredLeaves.length === 0 ? (
            <p className="text-muted mb-0">No leave requests found matching the filter.</p>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th>Student</th>
                    <th>Dates</th>
                    <th>Reason</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredLeaves.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <div className="fw-semibold">{item.studentName}</div>
                        <div className="text-muted small">
                          {item.rollNumber} · {item.className}
                        </div>
                      </td>
                      <td className="text-nowrap small fw-medium">
                        {item.fromDate === item.toDate
                          ? item.fromDate
                          : `${item.fromDate} → ${item.toDate}`}
                      </td>
                      <td>
                        <div className="small">{item.reason}</div>
                        <div className="text-muted small">Submitted by {item.submittedByName}</div>
                      </td>
                      <td>
                        <Badge tone={statusTone(item.status)}>{item.status}</Badge>
                        {item.reviewNote && (
                          <div className="small text-muted mt-1">{item.reviewNote}</div>
                        )}
                        {item.reviewedByName && (
                          <div className="small text-muted">By {item.reviewedByName}</div>
                        )}
                      </td>
                      <td>
                        <div className="d-flex gap-1">
                          {canReview && item.status === 'PENDING' && (
                            <>
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-success"
                                onClick={() => {
                                  setReviewing({ item, decision: 'APPROVED' });
                                  setReviewNote('');
                                }}
                              >
                                <i className="bi bi-check2 me-1" />
                                Approve
                              </button>
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-danger"
                                onClick={() => {
                                  setReviewing({ item, decision: 'REJECTED' });
                                  setReviewNote('');
                                }}
                              >
                                <i className="bi bi-x-lg me-1" />
                                Reject
                              </button>
                            </>
                          )}
                          {(isLeader || (canApply && item.status === 'PENDING')) && (
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-secondary"
                              onClick={() => setPendingDelete(item)}
                            >
                              <i className="bi bi-trash" />
                            </button>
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

      {reviewing && (
        <div className="modal d-block bg-dark bg-opacity-50" tabIndex={-1} role="dialog" aria-modal="true">
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content shadow">
              <form onSubmit={handleConfirmReview}>
                <div className="modal-header">
                  <h5 className="modal-title fw-semibold">
                    {reviewing.decision === 'APPROVED' ? 'Approve' : 'Reject'} Leave — {reviewing.item.studentName}
                  </h5>
                  <button type="button" className="btn-close" onClick={() => setReviewing(null)} />
                </div>
                <div className="modal-body d-flex flex-column gap-3">
                  <div className="p-3 bg-light-subtle border rounded small">
                    <div>
                      <strong>Dates:</strong> {reviewing.item.fromDate} to {reviewing.item.toDate}
                    </div>
                    <div className="mt-1">
                      <strong>Reason:</strong> {reviewing.item.reason}
                    </div>
                  </div>
                  <Input
                    label="Teacher / Principal Note (Optional)"
                    value={reviewNote}
                    onChange={(e) => setReviewNote(e.target.value)}
                    placeholder="e.g. Approved. Collect notes from class monitor."
                  />
                </div>
                <div className="modal-footer">
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={() => setReviewing(null)}
                    disabled={submittingReview}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className={`btn ${reviewing.decision === 'APPROVED' ? 'btn-success' : 'btn-danger'}`}
                    disabled={submittingReview}
                  >
                    {submittingReview
                      ? 'Saving...'
                      : reviewing.decision === 'APPROVED'
                        ? 'Confirm Approval'
                        : 'Confirm Rejection'}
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
                  Cancel Leave Request
                </h5>
                <button type="button" className="btn-close" onClick={() => setPendingDelete(null)} />
              </div>
              <div className="modal-body">
                <p className="mb-0">
                  Remove leave request for <strong>{pendingDelete.studentName}</strong> ({pendingDelete.fromDate} to{' '}
                  {pendingDelete.toDate})?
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
                  {deleting ? 'Removing...' : 'Remove'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
