import { useState, type FormEvent } from 'react';
import { Badge } from '../../../components/common/Badge';
import { Button } from '../../../components/common/Button';
import { Card } from '../../../components/common/Card';
import { Input } from '../../../components/common/Input';
import { Loader } from '../../../components/common/Loader';
import { useWorkspace } from '../../../store/workspaceStore';
import { ROLE_ICONS, SCHOOL_ROLE_OPTIONS } from '../../../utils/constants';
import { useAuth } from '../../auth';
import { useSchoolUsers } from '../hooks/useSchoolUsers';

type SchoolUsersTab = 'list' | 'add';

type PendingUserAction =
  | { action: 'suspend'; userId: string; fullName: string; email: string; roleLabel: string }
  | { action: 'remove'; userId: string; fullName: string; email: string; roleLabel: string };

export function SchoolUsersPage() {
  const { me } = useAuth();
  const { notifyError } = useWorkspace();
  const { users, loading, createUser, updateUser, resetUserPassword, setUserStatus, removeUser } = useSchoolUsers();

  const [tab, setTab] = useState<SchoolUsersTab>('list');
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'SUSPENDED'>('ALL');

  // Add User form state
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [roleCode, setRoleCode] = useState('TEACHER');
  const [password, setPassword] = useState('Password123!');

  // Confirmation modal state
  const [pendingAction, setPendingAction] = useState<PendingUserAction | null>(null);
  const [submittingAction, setSubmittingAction] = useState(false);

  // Edit user modal state
  const [editingUser, setEditingUser] = useState<{
    id: string;
    email: string;
    fullName: string;
    phone: string;
    roleCode: string;
    isLastActiveAdmin: boolean;
  } | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  // Reset user password modal state
  const [resetTarget, setResetTarget] = useState<{
    id: string;
    fullName: string;
    email: string;
  } | null>(null);
  const [resetPass, setResetPass] = useState('');
  const [resettingPass, setResettingPass] = useState(false);

  async function handleSaveEdit(e: FormEvent) {
    e.preventDefault();
    if (!editingUser) return;
    setSavingEdit(true);
    try {
      await updateUser(editingUser.id, {
        fullName: editingUser.fullName,
        phone: editingUser.phone || undefined,
        roleCode: editingUser.roleCode,
      });
      setEditingUser(null);
    } catch (err) {
      notifyError(err);
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleResetPassword(e: FormEvent) {
    e.preventDefault();
    if (!resetTarget) return;
    setResettingPass(true);
    try {
      await resetUserPassword(resetTarget.id, resetTarget.email, resetPass);
      setResetTarget(null);
      setResetPass('');
    } catch (err) {
      notifyError(err);
    } finally {
      setResettingPass(false);
    }
  }

  const activeSchoolAdminCount = users.filter(
    (u) => u.status === 'ACTIVE' && u.roles.includes('SCHOOL_ADMIN')
  ).length;

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredUsers = users.filter((u) => {
    if (statusFilter !== 'ALL' && u.status !== statusFilter) return false;
    if (roleFilter !== 'ALL' && !u.roles.includes(roleFilter)) return false;
    if (!normalizedQuery) return true;
    return (
      u.fullName.toLowerCase().includes(normalizedQuery) ||
      u.email.toLowerCase().includes(normalizedQuery)
    );
  });

  async function handleCreateUser(e: FormEvent) {
    e.preventDefault();
    try {
      await createUser({
        fullName,
        email,
        phone: phone || undefined,
        roleCode,
        password,
      });
      setFullName('');
      setEmail('');
      setPhone('');
      setTab('list');
    } catch (err) {
      notifyError(err);
    }
  }

  async function handleConfirmAction() {
    if (!pendingAction) return;
    setSubmittingAction(true);
    try {
      if (pendingAction.action === 'remove') {
        await removeUser(pendingAction.userId, pendingAction.email);
      } else {
        await setUserStatus(pendingAction.userId, pendingAction.email, 'SUSPENDED');
      }
      setPendingAction(null);
    } catch (err) {
      notifyError(err);
    } finally {
      setSubmittingAction(false);
    }
  }

  return (
    <>
      <Loader loading={loading} message="Loading school users..." />

      <ul className="nav nav-tabs mb-3">
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link d-inline-flex align-items-center gap-2 ${tab === 'list' ? 'active fw-semibold' : ''}`}
            onClick={() => setTab('list')}
          >
            <i className="bi bi-people-fill" />
            <span>School Users ({users.length})</span>
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link d-inline-flex align-items-center gap-2 ${tab === 'add' ? 'active fw-semibold' : ''}`}
            onClick={() => setTab('add')}
          >
            <i className="bi bi-person-plus-fill" />
            <span>Add User</span>
          </button>
        </li>
      </ul>

      {tab === 'list' && (
        <Card
          title={
            <>
              <i className="bi bi-people-fill me-2 text-primary" />
              Users &amp; Roles in {me?.tenant.name ?? 'School'} ({filteredUsers.length}
              {filteredUsers.length !== users.length ? ` of ${users.length}` : ''})
            </>
          }
        >
          {users.length === 0 ? (
            <p className="text-body-secondary mb-0">
              <i className="bi bi-info-circle me-1" /> No users found in this school.
            </p>
          ) : (
            <>
              <div className="row g-2 mb-3 align-items-center">
                <div className="col-12 col-lg-6">
                  <div className="input-group">
                    <span className="input-group-text">
                      <i className="bi bi-search" />
                    </span>
                    <input
                      type="search"
                      className="form-control"
                      placeholder="Search by full name or email..."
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
                <div className="col-12 col-sm-6 col-lg-3">
                  <div className="input-group">
                    <span className="input-group-text">
                      <i className="bi bi-person-badge" />
                    </span>
                    <select
                      className="form-select"
                      aria-label="Filter by role"
                      value={roleFilter}
                      onChange={(e) => setRoleFilter(e.target.value)}
                    >
                      <option value="ALL">All Roles</option>
                      {SCHOOL_ROLE_OPTIONS.map((r) => (
                        <option key={r.code} value={r.code}>
                          {r.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="col-12 col-sm-6 col-lg-3">
                  <div className="input-group">
                    <span className="input-group-text">
                      <i className="bi bi-funnel" />
                    </span>
                    <select
                      className="form-select"
                      aria-label="Filter by status"
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'ACTIVE' | 'SUSPENDED')}
                    >
                      <option value="ALL">All Statuses</option>
                      <option value="ACTIVE">Active Only</option>
                      <option value="SUSPENDED">Suspended Only</option>
                    </select>
                  </div>
                </div>
              </div>

              {filteredUsers.length === 0 ? (
                <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 text-body-secondary py-2">
                  <span>
                    <i className="bi bi-search me-1" /> No users match your filters.
                  </span>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-secondary d-inline-flex align-items-center gap-1"
                    onClick={() => {
                      setSearchQuery('');
                      setRoleFilter('ALL');
                      setStatusFilter('ALL');
                    }}
                  >
                    <i className="bi bi-arrow-counterclockwise" />
                    <span>Reset Filters</span>
                  </button>
                </div>
              ) : (
                <div className="table-responsive">
                  <table className="table table-hover align-middle mb-0">
                    <thead className="table-light">
                      <tr>
                        <th><i className="bi bi-person me-1" />Name</th>
                        <th><i className="bi bi-envelope me-1" />Email</th>
                        <th><i className="bi bi-telephone me-1" />Phone</th>
                        <th><i className="bi bi-shield-check me-1" />Role</th>
                        <th><i className="bi bi-activity me-1" />Status</th>
                        <th><i className="bi bi-sliders me-1" />Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredUsers.map((u) => {
                        const isActive = u.status === 'ACTIVE';
                        const isSchoolAdmin = u.roles.includes('SCHOOL_ADMIN');
                        const isLastActiveAdmin = isActive && isSchoolAdmin && activeSchoolAdminCount <= 1;
                        const roleLabel = u.roles.map((r) => r.replace('_', ' ')).join(', ');
                        const isCurrentUser = u.id === me?.userId;

                        return (
                          <tr key={u.id}>
                            <td>
                              <div className="d-flex align-items-center gap-2">
                                <strong>{u.fullName}</strong>
                                {isCurrentUser && <Badge tone="blue">You</Badge>}
                              </div>
                            </td>
                            <td>{u.email}</td>
                            <td>{u.phone ?? <span className="text-body-secondary">&mdash;</span>}</td>
                            <td>
                              <div className="d-flex flex-wrap gap-1">
                                {u.roles.map((r) => (
                                  <Badge key={r} tone="blue">
                                    <i className={`bi ${ROLE_ICONS[r] ?? 'bi-person-badge'} me-1`} />
                                    {r.replace('_', ' ')}
                                  </Badge>
                                ))}
                              </div>
                            </td>
                            <td>
                              <Badge tone={isActive ? 'green' : 'amber'}>
                                <i className={`bi ${isActive ? 'bi-check-circle-fill' : 'bi-pause-circle-fill'} me-1`} />
                                {isActive ? 'Active' : 'Suspended'}
                              </Badge>
                            </td>
                            <td>
                              <div className="d-flex flex-wrap gap-1">
                                <button
                                  type="button"
                                  className="btn btn-sm btn-outline-primary d-inline-flex align-items-center gap-1"
                                  onClick={() =>
                                    setEditingUser({
                                      id: u.id,
                                      email: u.email,
                                      fullName: u.fullName,
                                      phone: u.phone ?? '',
                                      roleCode: u.roles[0] ?? 'TEACHER',
                                      isLastActiveAdmin,
                                    })
                                  }
                                >
                                  <i className="bi bi-pencil-square" />
                                  <span>Edit</span>
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-sm btn-outline-secondary d-inline-flex align-items-center gap-1"
                                  onClick={() => {
                                    setResetTarget({ id: u.id, fullName: u.fullName, email: u.email });
                                    setResetPass('');
                                  }}
                                >
                                  <i className="bi bi-key" />
                                  <span>Reset Password</span>
                                </button>
                                {isActive ? (
                                  <button
                                    type="button"
                                    className="btn btn-sm btn-outline-warning d-inline-flex align-items-center gap-1"
                                    disabled={isLastActiveAdmin}
                                    title={
                                      isLastActiveAdmin
                                        ? 'Every school must have at least one active School Admin'
                                        : `Suspend ${u.fullName}`
                                    }
                                    onClick={() =>
                                      setPendingAction({
                                        action: 'suspend',
                                        userId: u.id,
                                        fullName: u.fullName,
                                        email: u.email,
                                        roleLabel,
                                      })
                                    }
                                  >
                                    <i className="bi bi-pause-circle" />
                                    <span>Suspend</span>
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    className="btn btn-sm btn-outline-success d-inline-flex align-items-center gap-1"
                                    onClick={() => void setUserStatus(u.id, u.email, 'ACTIVE').catch(notifyError)}
                                  >
                                    <i className="bi bi-play-circle" />
                                    <span>Activate</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  className="btn btn-sm btn-outline-danger d-inline-flex align-items-center gap-1"
                                  disabled={isLastActiveAdmin}
                                  title={
                                    isLastActiveAdmin
                                      ? 'Every school must have at least one active School Admin'
                                      : `Remove ${u.fullName}`
                                  }
                                  onClick={() =>
                                    setPendingAction({
                                      action: 'remove',
                                      userId: u.id,
                                      fullName: u.fullName,
                                      email: u.email,
                                      roleLabel,
                                    })
                                  }
                                >
                                  <i className="bi bi-trash3" />
                                  <span>Remove</span>
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </Card>
      )}

      {tab === 'add' && (
        <Card
          title={
            <>
              <i className="bi bi-person-plus-fill me-2 text-primary" />
              Add User to {me?.tenant.name ?? 'School'}
            </>
          }
        >
          <p className="text-body-secondary small mb-3">
            <i className="bi bi-info-circle me-1 text-primary" />
            Create an account for a Principal, Teacher, Accountant, Librarian, Parent, Student, or another School Admin inside your school.
          </p>
          <form onSubmit={handleCreateUser}>
            <div className="row g-3 mb-3">
              <div className="col-12 col-md-4">
                <label className="form-label small fw-semibold">
                  <i className="bi bi-person me-1" /> Full Name
                </label>
                <Input
                  placeholder="e.g. Rajeshwari Nair"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />
              </div>
              <div className="col-12 col-md-4">
                <label className="form-label small fw-semibold">
                  <i className="bi bi-envelope me-1" /> Email Address
                </label>
                <Input
                  type="email"
                  placeholder="e.g. rajeshwari@school.edu.in"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <div className="col-12 col-md-4">
                <label className="form-label small fw-semibold">
                  <i className="bi bi-telephone me-1" /> Phone (Optional)
                </label>
                <Input
                  placeholder="e.g. +91-98450-12345"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
              <div className="col-12 col-md-6">
                <label className="form-label small fw-semibold">
                  <i className="bi bi-shield-check me-1" /> Role
                </label>
                <select
                  className="form-select"
                  value={roleCode}
                  onChange={(e) => setRoleCode(e.target.value)}
                  required
                >
                  {SCHOOL_ROLE_OPTIONS.map((r) => (
                    <option key={r.code} value={r.code}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-12 col-md-6">
                <label className="form-label small fw-semibold">
                  <i className="bi bi-lock me-1" /> Temporary Password
                </label>
                <Input
                  type="password"
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
            </div>
            <Button variant="primary" type="submit">
              <i className="bi bi-person-plus-fill" />
              <span>Add User</span>
            </Button>
          </form>
        </Card>
      )}

      {pendingAction && (
        <div
          className="modal d-block bg-dark bg-opacity-50"
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirmSchoolUserActionTitle"
        >
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content shadow">
              <div className="modal-header">
                <h5 className="modal-title fw-bold d-flex align-items-center gap-2" id="confirmSchoolUserActionTitle">
                  <i
                    className={`bi ${
                      pendingAction.action === 'suspend'
                        ? 'bi-pause-circle-fill text-warning'
                        : 'bi-exclamation-triangle-fill text-danger'
                    }`}
                  />
                  <span>
                    {pendingAction.action === 'remove' ? 'Confirm User Removal' : 'Confirm User Suspension'}
                  </span>
                </h5>
                <button
                  type="button"
                  className="btn-close"
                  aria-label="Close"
                  disabled={submittingAction}
                  onClick={() => setPendingAction(null)}
                />
              </div>
              <div className="modal-body">
                <p className="mb-2">
                  Are you sure you want to {pendingAction.action} <strong>{pendingAction.fullName}</strong> (
                  <code>{pendingAction.email}</code> &middot; {pendingAction.roleLabel})?
                </p>
                <p className="text-body-secondary small mb-0">
                  <i className="bi bi-info-circle me-1" />
                  {pendingAction.action === 'remove'
                    ? 'This will permanently remove their account from this school.'
                    : 'They will not be able to sign in while suspended. You can reactivate them anytime.'}
                </p>
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-outline-secondary d-inline-flex align-items-center gap-1"
                  disabled={submittingAction}
                  onClick={() => setPendingAction(null)}
                >
                  <i className="bi bi-x-lg" />
                  <span>Cancel</span>
                </button>
                <button
                  type="button"
                  className={`btn d-inline-flex align-items-center gap-1 ${
                    pendingAction.action === 'suspend' ? 'btn-warning' : 'btn-danger'
                  }`}
                  disabled={submittingAction}
                  onClick={() => void handleConfirmAction()}
                >
                  <i className={`bi ${pendingAction.action === 'suspend' ? 'bi-pause-circle-fill' : 'bi-trash3-fill'}`} />
                  <span>
                    {submittingAction
                      ? pendingAction.action === 'suspend'
                        ? 'Suspending...'
                        : 'Removing...'
                      : pendingAction.action === 'suspend'
                        ? 'Yes, Suspend User'
                        : 'Yes, Remove User'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {editingUser && (
        <div
          className="modal d-block bg-dark bg-opacity-50"
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-labelledby="editSchoolUserModalTitle"
        >
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content shadow">
              <form onSubmit={handleSaveEdit}>
                <div className="modal-header">
                  <h5 className="modal-title fw-bold d-flex align-items-center gap-2" id="editSchoolUserModalTitle">
                    <i className="bi bi-pencil-square text-primary" />
                    <span>Edit User &amp; Role</span>
                  </h5>
                  <button
                    type="button"
                    className="btn-close"
                    aria-label="Close"
                    disabled={savingEdit}
                    onClick={() => setEditingUser(null)}
                  />
                </div>
                <div className="modal-body d-flex flex-column gap-3">
                  <div className="small text-body-secondary">
                    <i className="bi bi-envelope me-1" />
                    <code>{editingUser.email}</code>
                  </div>
                  <div>
                    <label className="form-label small fw-semibold">
                      <i className="bi bi-person me-1" /> Full Name
                    </label>
                    <Input
                      value={editingUser.fullName}
                      onChange={(e) => setEditingUser({ ...editingUser, fullName: e.target.value })}
                      required
                    />
                  </div>
                  <div>
                    <label className="form-label small fw-semibold">
                      <i className="bi bi-telephone me-1" /> Phone
                    </label>
                    <Input
                      value={editingUser.phone}
                      onChange={(e) => setEditingUser({ ...editingUser, phone: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="form-label small fw-semibold">
                      <i className="bi bi-shield-check me-1" /> Role
                    </label>
                    <select
                      className="form-select"
                      value={editingUser.roleCode}
                      disabled={editingUser.isLastActiveAdmin}
                      onChange={(e) => setEditingUser({ ...editingUser, roleCode: e.target.value })}
                    >
                      {SCHOOL_ROLE_OPTIONS.map((r) => (
                        <option key={r.code} value={r.code}>
                          {r.name}
                        </option>
                      ))}
                    </select>
                    {editingUser.isLastActiveAdmin && (
                      <small className="text-body-secondary d-block mt-1">
                        <i className="bi bi-info-circle me-1" />
                        Role cannot be changed because this is the last active School Admin.
                      </small>
                    )}
                  </div>
                </div>
                <div className="modal-footer">
                  <button
                    type="button"
                    className="btn btn-outline-secondary d-inline-flex align-items-center gap-1"
                    disabled={savingEdit}
                    onClick={() => setEditingUser(null)}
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
                    <span>{savingEdit ? 'Saving...' : 'Save Changes'}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {resetTarget && (
        <div
          className="modal d-block bg-dark bg-opacity-50"
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-labelledby="resetSchoolUserPassModalTitle"
        >
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content shadow">
              <form onSubmit={handleResetPassword}>
                <div className="modal-header">
                  <h5 className="modal-title fw-bold d-flex align-items-center gap-2" id="resetSchoolUserPassModalTitle">
                    <i className="bi bi-key-fill text-primary" />
                    <span>Reset User Password</span>
                  </h5>
                  <button
                    type="button"
                    className="btn-close"
                    aria-label="Close"
                    disabled={resettingPass}
                    onClick={() => setResetTarget(null)}
                  />
                </div>
                <div className="modal-body">
                  <p className="mb-3">
                    Set a new temporary password for <strong>{resetTarget.fullName}</strong> (
                    <code>{resetTarget.email}</code>).
                  </p>
                  <label className="form-label small fw-semibold">
                    <i className="bi bi-lock me-1" /> New Temporary Password
                  </label>
                  <Input
                    type="password"
                    placeholder="Minimum 8 characters"
                    minLength={8}
                    value={resetPass}
                    onChange={(e) => setResetPass(e.target.value)}
                    required
                  />
                </div>
                <div className="modal-footer">
                  <button
                    type="button"
                    className="btn btn-outline-secondary d-inline-flex align-items-center gap-1"
                    disabled={resettingPass}
                    onClick={() => setResetTarget(null)}
                  >
                    <i className="bi bi-x-lg" />
                    <span>Cancel</span>
                  </button>
                  <button
                    type="submit"
                    className="btn btn-primary d-inline-flex align-items-center gap-1"
                    disabled={resettingPass}
                  >
                    <i className="bi bi-check-lg" />
                    <span>{resettingPass ? 'Updating...' : 'Update Password'}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
