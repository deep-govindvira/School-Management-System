import { useState, type FormEvent } from 'react';
import { Badge } from '../../../components/common/Badge';
import { Button } from '../../../components/common/Button';
import { Card } from '../../../components/common/Card';
import { Input } from '../../../components/common/Input';
import { Loader } from '../../../components/common/Loader';
import { useWorkspace } from '../../../store/workspaceStore';
import { useAuth } from '../../auth';
import { useNotices } from '../hooks/useNotices';
import type { NoticeAudience, NoticeSummary } from '../types';

const AUDIENCE_LABELS: Record<NoticeAudience, { label: string; icon: string; tone: 'blue' | 'amber' | 'green' }> = {
  ALL: { label: 'Everyone', icon: 'bi-globe', tone: 'green' },
  STAFF: { label: 'Staff Only', icon: 'bi-person-workspace', tone: 'blue' },
  PARENTS_STUDENTS: { label: 'Parents & Students', icon: 'bi-people-fill', tone: 'amber' },
};

export function NoticesPage() {
  const { me, hasRole } = useAuth();
  const { notifyError } = useWorkspace();
  const { notices, loading, createNotice, updateNotice, deleteNotice } = useNotices();

  const canManage = hasRole('PRINCIPAL') || hasRole('SCHOOL_ADMIN');
  const [searchQuery, setSearchQuery] = useState('');
  const [audienceFilter, setAudienceFilter] = useState<'ALL_FILTER' | NoticeAudience>('ALL_FILTER');
  const [showPostForm, setShowPostForm] = useState(false);

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [audience, setAudience] = useState<NoticeAudience>('ALL');

  const [editingNotice, setEditingNotice] = useState<NoticeSummary | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const [pendingDelete, setPendingDelete] = useState<NoticeSummary | null>(null);
  const [deleting, setDeleting] = useState(false);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredNotices = notices.filter((n) => {
    if (audienceFilter !== 'ALL_FILTER' && n.audience !== audienceFilter) return false;
    if (!normalizedQuery) return true;
    return (
      n.title.toLowerCase().includes(normalizedQuery) ||
      n.body.toLowerCase().includes(normalizedQuery) ||
      n.authorName.toLowerCase().includes(normalizedQuery)
    );
  });

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    try {
      await createNotice({ title, body, audience });
      setTitle('');
      setBody('');
      setAudience('ALL');
      setShowPostForm(false);
    } catch (err) {
      notifyError(err);
    }
  }

  async function handleSaveEdit(e: FormEvent) {
    e.preventDefault();
    if (!editingNotice) return;
    setSavingEdit(true);
    try {
      await updateNotice(editingNotice.id, {
        title: editingNotice.title,
        body: editingNotice.body,
        audience: editingNotice.audience,
      });
      setEditingNotice(null);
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
      await deleteNotice(pendingDelete.id, pendingDelete.title);
      setPendingDelete(null);
    } catch (err) {
      notifyError(err);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <Loader loading={loading} message="Loading notice board..." />

      {canManage && (
        <div className="d-flex justify-content-end mb-3">
          <Button
            variant={showPostForm ? 'default' : 'primary'}
            onClick={() => setShowPostForm((v) => !v)}
          >
            <i className={`bi ${showPostForm ? 'bi-x-lg' : 'bi-megaphone-fill'}`} />
            <span>{showPostForm ? 'Hide Post Form' : 'Post New Notice'}</span>
          </Button>
        </div>
      )}

      {canManage && showPostForm && (
        <Card
          title={
            <>
              <i className="bi bi-megaphone-fill me-2 text-primary" />
              Post School Notice
            </>
          }
        >
          <form onSubmit={handleCreate} className="d-flex flex-column gap-3">
            <div className="row g-3">
              <div className="col-12 col-md-8">
                <label className="form-label small fw-semibold">
                  <i className="bi bi-card-heading me-1" /> Notice Title
                </label>
                <Input
                  placeholder="e.g. Annual Sports Day Schedule"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </div>
              <div className="col-12 col-md-4">
                <label className="form-label small fw-semibold">
                  <i className="bi bi-people me-1" /> Audience
                </label>
                <select
                  className="form-select"
                  value={audience}
                  onChange={(e) => setAudience(e.target.value as NoticeAudience)}
                >
                  <option value="ALL">Everyone in School</option>
                  <option value="STAFF">Staff Only</option>
                  <option value="PARENTS_STUDENTS">Parents &amp; Students</option>
                </select>
              </div>
            </div>
            <div>
              <label className="form-label small fw-semibold">
                <i className="bi bi-chat-left-text me-1" /> Message
              </label>
              <textarea
                className="form-control"
                rows={3}
                placeholder="Write the school announcement details..."
                value={body}
                onChange={(e) => setBody(e.target.value)}
                required
              />
            </div>
            <div>
              <Button variant="primary" type="submit">
                <i className="bi bi-send-fill" />
                <span>Publish Notice</span>
              </Button>
            </div>
          </form>
        </Card>
      )}

      <Card
        title={
          <>
            <i className="bi bi-megaphone-fill me-2 text-primary" />
            {me?.tenant.name ?? 'School'} Notice Board ({filteredNotices.length}
            {filteredNotices.length !== notices.length ? ` of ${notices.length}` : ''})
          </>
        }
      >
        {notices.length === 0 ? (
          <p className="text-body-secondary mb-0">
            <i className="bi bi-info-circle me-1" /> No notices posted yet.
          </p>
        ) : (
          <>
            <div className="row g-2 mb-3 align-items-center">
              <div className="col-12 col-md-8">
                <div className="input-group">
                  <span className="input-group-text">
                    <i className="bi bi-search" />
                  </span>
                  <input
                    type="search"
                    className="form-control"
                    placeholder="Search notices by title, message, or author..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      className="btn btn-outline-secondary"
                      aria-label="Clear search"
                      onClick={() => setSearchQuery('')}
                    >
                      <i className="bi bi-x-lg" />
                    </button>
                  )}
                </div>
              </div>
              <div className="col-12 col-md-4">
                <div className="input-group">
                  <span className="input-group-text">
                    <i className="bi bi-funnel" />
                  </span>
                  <select
                    className="form-select"
                    aria-label="Filter notices by audience"
                    value={audienceFilter}
                    onChange={(e) => setAudienceFilter(e.target.value as 'ALL_FILTER' | NoticeAudience)}
                  >
                    <option value="ALL_FILTER">All Audiences</option>
                    <option value="ALL">Everyone</option>
                    <option value="STAFF">Staff Only</option>
                    <option value="PARENTS_STUDENTS">Parents &amp; Students</option>
                  </select>
                </div>
              </div>
            </div>

            {filteredNotices.length === 0 ? (
              <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 text-body-secondary py-2">
                <span>
                  <i className="bi bi-search me-1" /> No notices match your search.
                </span>
                <button
                  type="button"
                  className="btn btn-sm btn-outline-secondary d-inline-flex align-items-center gap-1"
                  onClick={() => {
                    setSearchQuery('');
                    setAudienceFilter('ALL_FILTER');
                  }}
                >
                  <i className="bi bi-arrow-counterclockwise" />
                  <span>Reset Filters</span>
                </button>
              </div>
            ) : (
              <div className="d-flex flex-column gap-3">
                {filteredNotices.map((n) => {
                  const aud = AUDIENCE_LABELS[n.audience] ?? AUDIENCE_LABELS.ALL;
                  const postedDate = new Date(n.createdAt).toLocaleString('en-IN', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  });
                  return (
                    <div key={n.id} className="border rounded-3 p-3 bg-body-tertiary">
                      <div className="d-flex flex-wrap align-items-start justify-content-between gap-2 mb-2">
                        <div className="d-flex flex-wrap align-items-center gap-2">
                          <h6 className="fw-bold mb-0">{n.title}</h6>
                          <Badge tone={aud.tone}>
                            <i className={`bi ${aud.icon} me-1`} />
                            {aud.label}
                          </Badge>
                        </div>
                        {canManage && (
                          <div className="d-flex gap-1">
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-primary py-0 px-2 d-inline-flex align-items-center gap-1"
                              onClick={() => setEditingNotice({ ...n })}
                            >
                              <i className="bi bi-pencil-square" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-danger py-0 px-2 d-inline-flex align-items-center gap-1"
                              onClick={() => setPendingDelete(n)}
                            >
                              <i className="bi bi-trash3" />
                              <span>Delete</span>
                            </button>
                          </div>
                        )}
                      </div>
                      <p className="mb-2">{n.body}</p>
                      <small className="text-body-secondary">
                        <i className="bi bi-person-fill me-1" />
                        Posted by <strong>{n.authorName}</strong> &middot;{' '}
                        <i className="bi bi-clock me-1" />
                        {postedDate}
                      </small>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </Card>

      {editingNotice && (
        <div
          className="modal d-block bg-dark bg-opacity-50"
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-labelledby="editNoticeModalTitle"
        >
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content shadow">
              <form onSubmit={handleSaveEdit}>
                <div className="modal-header">
                  <h5 className="modal-title fw-bold d-flex align-items-center gap-2" id="editNoticeModalTitle">
                    <i className="bi bi-pencil-square text-primary" />
                    <span>Edit Notice</span>
                  </h5>
                  <button
                    type="button"
                    className="btn-close"
                    aria-label="Close"
                    disabled={savingEdit}
                    onClick={() => setEditingNotice(null)}
                  />
                </div>
                <div className="modal-body d-flex flex-column gap-3">
                  <div>
                    <label className="form-label small fw-semibold">Title</label>
                    <Input
                      value={editingNotice.title}
                      onChange={(e) => setEditingNotice({ ...editingNotice, title: e.target.value })}
                      required
                    />
                  </div>
                  <div>
                    <label className="form-label small fw-semibold">Audience</label>
                    <select
                      className="form-select"
                      value={editingNotice.audience}
                      onChange={(e) =>
                        setEditingNotice({ ...editingNotice, audience: e.target.value as NoticeAudience })
                      }
                    >
                      <option value="ALL">Everyone in School</option>
                      <option value="STAFF">Staff Only</option>
                      <option value="PARENTS_STUDENTS">Parents &amp; Students</option>
                    </select>
                  </div>
                  <div>
                    <label className="form-label small fw-semibold">Message</label>
                    <textarea
                      className="form-control"
                      rows={4}
                      value={editingNotice.body}
                      onChange={(e) => setEditingNotice({ ...editingNotice, body: e.target.value })}
                      required
                    />
                  </div>
                </div>
                <div className="modal-footer">
                  <button
                    type="button"
                    className="btn btn-outline-secondary d-inline-flex align-items-center gap-1"
                    disabled={savingEdit}
                    onClick={() => setEditingNotice(null)}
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
                    <span>{savingEdit ? 'Saving...' : 'Save Notice'}</span>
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
          aria-labelledby="deleteNoticeModalTitle"
        >
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content shadow">
              <div className="modal-header">
                <h5 className="modal-title fw-bold d-flex align-items-center gap-2" id="deleteNoticeModalTitle">
                  <i className="bi bi-exclamation-triangle-fill text-danger" />
                  <span>Confirm Notice Deletion</span>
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
                  Are you sure you want to delete the notice <strong>{pendingDelete.title}</strong>?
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
                  <span>{deleting ? 'Deleting...' : 'Yes, Delete Notice'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
