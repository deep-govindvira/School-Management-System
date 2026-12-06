import { useState, type FormEvent } from 'react';
import { Badge } from '../../../components/common/Badge';
import { Button } from '../../../components/common/Button';
import { Card } from '../../../components/common/Card';
import { Input } from '../../../components/common/Input';
import { Loader } from '../../../components/common/Loader';
import { useWorkspace } from '../../../store/workspaceStore';
import { useAuth } from '../../auth';
import { useEvents } from '../hooks/useEvents';
import type { EventCategory, SchoolEventSummary } from '../types';

function categoryTone(category: EventCategory): 'red' | 'blue' | 'green' | 'amber' {
  if (category === 'HOLIDAY') return 'red';
  if (category === 'EXAM') return 'amber';
  if (category === 'PTM') return 'green';
  return 'blue';
}

export function CalendarPage() {
  const { hasRole } = useAuth();
  const { notifyError } = useWorkspace();
  const canManage = hasRole('SCHOOL_ADMIN') || hasRole('PRINCIPAL');

  const { events, loading, createEvent, deleteEvent } = useEvents();

  const [categoryFilter, setCategoryFilter] = useState<'ALL' | EventCategory>('ALL');
  const [showAddForm, setShowAddForm] = useState(false);

  // Add event form
  const [title, setTitle] = useState('');
  const [eventDate, setEventDate] = useState(new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10));
  const [category, setCategory] = useState<EventCategory>('EVENT');
  const [description, setDescription] = useState('');

  // Delete confirmation modal
  const [pendingDelete, setPendingDelete] = useState<SchoolEventSummary | null>(null);
  const [deleting, setDeleting] = useState(false);

  const today = new Date().toISOString().slice(0, 10);
  const filteredEvents = events.filter((ev) => categoryFilter === 'ALL' || ev.category === categoryFilter);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    try {
      await createEvent({
        title,
        eventDate,
        category,
        description: description.trim() || null,
      });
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
      await deleteEvent(pendingDelete.id, pendingDelete.title);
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
              <i className="bi bi-calendar-plus text-primary me-2" />
              Add Calendar Event / Holiday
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
              <div className="col-md-5">
                <Input
                  label="Event / Holiday Title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Republic Day Celebration / Holiday"
                  required
                />
              </div>
              <div className="col-md-4">
                <Input
                  label="Date"
                  type="date"
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  required
                />
              </div>
              <div className="col-md-3">
                <label className="form-label fw-semibold small mb-1">Category</label>
                <select
                  className="form-select"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as EventCategory)}
                >
                  <option value="EVENT">School Event</option>
                  <option value="HOLIDAY">Holiday</option>
                  <option value="EXAM">Examination</option>
                  <option value="PTM">PTM</option>
                </select>
              </div>
              <div className="col-12">
                <label className="form-label fw-semibold small mb-1">Notes (Optional)</label>
                <textarea
                  className="form-control"
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Timings, venue, or instructions for parents and students..."
                />
              </div>
            </div>
            <div className="mt-3">
              <Button type="submit" variant="primary">
                <i className="bi bi-check2-circle me-1" />
                Save Event
              </Button>
            </div>
          </form>
        </Card>
      )}

      {loading ? (
        <Loader message="Loading school calendar..." />
      ) : (
        <Card
          title={
            <>
              <i className="bi bi-calendar-event-fill text-primary me-2" />
              Academic Calendar &amp; Holidays ({filteredEvents.length})
            </>
          }
          actions={
            <div className="d-flex flex-wrap align-items-center gap-2">
              <select
                className="form-select form-select-sm w-auto"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value as 'ALL' | EventCategory)}
              >
                <option value="ALL">All Categories</option>
                <option value="HOLIDAY">Holidays</option>
                <option value="EXAM">Exams</option>
                <option value="PTM">PTMs</option>
                <option value="EVENT">School Events</option>
              </select>
              {canManage && !showAddForm && (
                <Button variant="primary" onClick={() => setShowAddForm(true)}>
                  <i className="bi bi-plus-lg me-1" />
                  Add Event
                </Button>
              )}
            </div>
          }
        >
          {filteredEvents.length === 0 ? (
            <p className="text-muted mb-0">No calendar events match the current filter.</p>
          ) : (
            <div className="row g-3">
              {filteredEvents.map((ev) => {
                const isPast = ev.eventDate < today;
                return (
                  <div className="col-md-6" key={ev.id}>
                    <div className="border rounded p-3 h-100 bg-light-subtle d-flex flex-column justify-content-between">
                      <div>
                        <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                          <div>
                            <h6 className="fw-semibold mb-1">{ev.title}</h6>
                            <div className="small fw-medium text-primary">
                              <i className="bi bi-calendar3 me-1" />
                              {ev.eventDate}
                            </div>
                          </div>
                          <div className="d-flex gap-1">
                            <Badge tone={categoryTone(ev.category)}>{ev.category}</Badge>
                            {isPast && <Badge tone="default">Past</Badge>}
                          </div>
                        </div>
                        {ev.description && (
                          <p className="small text-body-secondary mb-0 mt-2">{ev.description}</p>
                        )}
                      </div>
                      {canManage && (
                        <div className="d-flex justify-content-end pt-2 mt-2 border-top">
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-danger"
                            onClick={() => setPendingDelete(ev)}
                          >
                            <i className="bi bi-trash me-1" />
                            Delete
                          </button>
                        </div>
                      )}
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
                  Delete Calendar Event
                </h5>
                <button type="button" className="btn-close" onClick={() => setPendingDelete(null)} />
              </div>
              <div className="modal-body">
                <p className="mb-0">
                  Remove <strong>{pendingDelete.title}</strong> ({pendingDelete.eventDate}) from the school calendar?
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
                  {deleting ? 'Deleting...' : 'Delete Event'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
