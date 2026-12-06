import { useState, type FormEvent } from 'react';
import { Badge } from '../../../components/common/Badge';
import { Button } from '../../../components/common/Button';
import { Card } from '../../../components/common/Card';
import { Input } from '../../../components/common/Input';
import { Loader } from '../../../components/common/Loader';
import { useWorkspace } from '../../../store/workspaceStore';
import { aiService } from '../../ai/services/aiService';
import { useAuth } from '../../auth';
import { useTickets } from '../hooks/useTickets';
import type { SupportTicketSummary, TicketCategory, TicketStatus } from '../types';

function statusTone(status: TicketStatus): 'red' | 'amber' | 'green' {
  if (status === 'RESOLVED') return 'green';
  if (status === 'IN_PROGRESS') return 'amber';
  return 'red';
}

export function TicketsPage() {
  const { me, hasRole } = useAuth();
  const { notifyError } = useWorkspace();
  const canResolve = hasRole('SCHOOL_ADMIN') || hasRole('PRINCIPAL');

  const { tickets, loading, createTicket, updateTicketStatus, deleteTicket } = useTickets();

  const [statusFilter, setStatusFilter] = useState<'ALL' | TicketStatus>('ALL');
  const [showCreateForm, setShowCreateForm] = useState(false);

  const [category, setCategory] = useState<TicketCategory>('FEES');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');

  const [resolving, setResolving] = useState<SupportTicketSummary | null>(null);
  const [nextStatus, setNextStatus] = useState<TicketStatus>('IN_PROGRESS');
  const [resolutionNote, setResolutionNote] = useState('');
  const [savingStatus, setSavingStatus] = useState(false);
  const [draftingAi, setDraftingAi] = useState(false);

  const [pendingDelete, setPendingDelete] = useState<SupportTicketSummary | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filteredTickets = tickets.filter((t) => statusFilter === 'ALL' || t.status === statusFilter);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    try {
      await createTicket({ category, subject, description });
      setSubject('');
      setDescription('');
      setShowCreateForm(false);
    } catch (err) {
      notifyError(err);
    }
  }

  async function handleSaveResolution(e: FormEvent) {
    e.preventDefault();
    if (!resolving) return;
    setSavingStatus(true);
    try {
      await updateTicketStatus(resolving.id, {
        status: nextStatus,
        resolutionNote: resolutionNote.trim() || null,
      });
      setResolving(null);
    } catch (err) {
      notifyError(err);
    } finally {
      setSavingStatus(false);
    }
  }

  async function handleConfirmDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await deleteTicket(pendingDelete.id);
      setPendingDelete(null);
    } catch (err) {
      notifyError(err);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      {showCreateForm && (
        <Card
          title={
            <>
              <i className="bi bi-life-preserver text-primary me-2" />
              Raise Helpdesk / Issue Ticket
            </>
          }
          actions={
            <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setShowCreateForm(false)}>
              Cancel
            </button>
          }
        >
          <form onSubmit={handleCreate}>
            <div className="row g-3">
              <div className="col-md-4">
                <label className="form-label fw-semibold small mb-1">Category</label>
                <select
                  className="form-select"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as TicketCategory)}
                >
                  <option value="FEES">Fees &amp; Receipts</option>
                  <option value="ACADEMIC">Academic / Timetable</option>
                  <option value="LIBRARY">Library</option>
                  <option value="FACILITY">Facility / Transport</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>
              <div className="col-md-8">
                <Input
                  label="Subject"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Short summary of your request or issue"
                  required
                />
              </div>
              <div className="col-12">
                <label className="form-label fw-semibold small mb-1">Description</label>
                <textarea
                  className="form-control"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Provide details so the school office can assist quickly..."
                  required
                />
              </div>
            </div>
            <div className="mt-3">
              <Button type="submit" variant="primary">
                <i className="bi bi-send me-1" />
                Submit Ticket
              </Button>
            </div>
          </form>
        </Card>
      )}

      {loading ? (
        <Loader message="Loading school helpdesk tickets..." />
      ) : (
        <Card
          title={
            <>
              <i className="bi bi-life-preserver text-primary me-2" />
              School Helpdesk Tickets ({filteredTickets.length})
            </>
          }
          actions={
            <div className="d-flex flex-wrap align-items-center gap-2">
              <select
                className="form-select form-select-sm w-auto"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'ALL' | TicketStatus)}
              >
                <option value="ALL">All Statuses</option>
                <option value="OPEN">Open Only</option>
                <option value="IN_PROGRESS">In Progress</option>
                <option value="RESOLVED">Resolved</option>
              </select>
              {!showCreateForm && (
                <Button variant="primary" onClick={() => setShowCreateForm(true)}>
                  <i className="bi bi-plus-lg me-1" />
                  New Ticket
                </Button>
              )}
            </div>
          }
        >
          {filteredTickets.length === 0 ? (
            <p className="text-muted mb-0">No helpdesk tickets match the current filter.</p>
          ) : (
            <div className="row g-3">
              {filteredTickets.map((t) => {
                const isOwnerOpen = t.createdByUserId === me?.userId && t.status === 'OPEN';
                return (
                  <div className="col-md-6" key={t.id}>
                    <div className="border rounded p-3 h-100 bg-light-subtle d-flex flex-column justify-content-between">
                      <div>
                        <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                          <div>
                            <h6 className="fw-semibold mb-1">{t.subject}</h6>
                            <Badge tone="blue">{t.category}</Badge>
                          </div>
                          <Badge tone={statusTone(t.status)}>{t.status.replace('_', ' ')}</Badge>
                        </div>
                        <p className="small mb-2">{t.description}</p>
                        {t.resolutionNote && (
                          <div className="p-2 rounded border bg-body small mb-2">
                            <div className="fw-semibold mb-1">
                              Office Note
                              {t.resolvedByName && <span className="fw-normal text-muted"> — {t.resolvedByName}</span>}
                            </div>
                            <div className="text-break">{t.resolutionNote}</div>
                          </div>
                        )}
                      </div>
                      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 pt-2 border-top small">
                        <span className="text-muted">
                          {t.createdByName} · {new Date(t.createdAt).toLocaleDateString('en-IN')}
                        </span>
                        <div className="d-flex gap-1">
                          {canResolve && (
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-primary"
                              onClick={() => {
                                setResolving(t);
                                setNextStatus(t.status);
                                setResolutionNote(t.resolutionNote ?? '');
                              }}
                            >
                              <i className="bi bi-pencil-square me-1" />
                              Update Status
                            </button>
                          )}
                          {(canResolve || isOwnerOpen) && (
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-danger"
                              onClick={() => setPendingDelete(t)}
                            >
                              <i className="bi bi-trash" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      )}

      {resolving && (
        <div className="modal d-block bg-dark bg-opacity-50" tabIndex={-1} role="dialog" aria-modal="true">
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content shadow">
              <form onSubmit={handleSaveResolution}>
                <div className="modal-header">
                  <h5 className="modal-title fw-semibold">Update Ticket — {resolving.subject}</h5>
                  <button type="button" className="btn-close" onClick={() => setResolving(null)} />
                </div>
                <div className="modal-body d-flex flex-column gap-3">
                  <div>
                    <label className="form-label fw-semibold small mb-1">Status</label>
                    <select
                      className="form-select"
                      value={nextStatus}
                      onChange={(e) => setNextStatus(e.target.value as TicketStatus)}
                    >
                      <option value="OPEN">OPEN</option>
                      <option value="IN_PROGRESS">IN PROGRESS</option>
                      <option value="RESOLVED">RESOLVED</option>
                    </select>
                  </div>
                  <div>
                    <div className="d-flex justify-content-between align-items-center mb-1">
                      <label className="form-label fw-semibold small mb-0">Resolution / Office Response Note</label>
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-primary"
                        disabled={draftingAi}
                        onClick={async () => {
                          setDraftingAi(true);
                          try {
                            const res = await aiService.draftTicketReply(resolving.id);
                            setResolutionNote(res.draft);
                          } catch (err) {
                            notifyError(err);
                          } finally {
                            setDraftingAi(false);
                          }
                        }}
                      >
                        <i className="bi bi-stars me-1" />
                        {draftingAi ? 'Drafting...' : 'Suggest Reply with AI'}
                      </button>
                    </div>
                    <textarea
                      className="form-control"
                      rows={3}
                      value={resolutionNote}
                      onChange={(e) => setResolutionNote(e.target.value)}
                      placeholder="e.g. Consolidated certificate ready at accounts desk."
                    />
                  </div>
                </div>
                <div className="modal-footer">
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={() => setResolving(null)}
                    disabled={savingStatus}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={savingStatus}>
                    {savingStatus ? 'Saving...' : 'Save Status'}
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
                  Delete Support Ticket
                </h5>
                <button type="button" className="btn-close" onClick={() => setPendingDelete(null)} />
              </div>
              <div className="modal-body">
                <p className="mb-0">
                  Remove ticket <strong>{pendingDelete.subject}</strong>?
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
                  {deleting ? 'Removing...' : 'Delete Ticket'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
