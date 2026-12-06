import { useState, type FormEvent } from 'react';
import { Badge } from '../../../components/common/Badge';
import { Button } from '../../../components/common/Button';
import { Card } from '../../../components/common/Card';
import { Input } from '../../../components/common/Input';
import { Loader } from '../../../components/common/Loader';
import { useWorkspace } from '../../../store/workspaceStore';
import { usePlatform } from '../hooks/usePlatform';

type PlatformTab = 'schools' | 'register' | 'add_admin';

type PendingAction =
  | { action: 'remove'; schoolId: string; schoolName: string; userId: string; fullName: string; email: string }
  | { action: 'suspend'; schoolId: string; schoolName: string; userId: string; fullName: string; email: string }
  | { action: 'delete_school'; schoolId: string; schoolName: string; schoolSlug: string; adminCount: number }
  | { action: 'suspend_school'; schoolId: string; schoolName: string; schoolSlug: string; adminCount: number };

export function PlatformPage() {
  const { notifyError } = useWorkspace();
  const {
    schools,
    selectedSchoolId,
    setSelectedSchoolId,
    loading,
    registerSchool,
    renameSchool,
    deleteSchool,
    setSchoolStatus,
    addSchoolAdmin,
    removeSchoolAdmin,
    setSchoolAdminStatus,
    resetSchoolAdminPassword,
  } = usePlatform();

  const [tab, setTab] = useState<PlatformTab>('schools');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'SUSPENDED'>('ALL');

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredSchools = schools.filter((school) => {
    const matchesStatus = statusFilter === 'ALL' || school.status === statusFilter;
    if (!matchesStatus) return false;
    if (!normalizedQuery) return true;
    return (
      school.name.toLowerCase().includes(normalizedQuery) ||
      school.slug.toLowerCase().includes(normalizedQuery) ||
      school.schoolAdmins.some(
        (admin) =>
          admin.fullName.toLowerCase().includes(normalizedQuery) ||
          admin.email.toLowerCase().includes(normalizedQuery)
      )
    );
  });

  // Register New School (+ mandatory first School Admin)
  const [slug, setSlug] = useState('');
  const [name, setName] = useState('');
  const [firstAdminName, setFirstAdminName] = useState('');
  const [firstAdminEmail, setFirstAdminEmail] = useState('');
  const [firstAdminPass, setFirstAdminPass] = useState('Password123!');

  // Add Additional School Admin to existing school
  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPass, setAdminPass] = useState('Password123!');

  // Confirmation modal state before deleting a school or suspending/removing a School Admin
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
  const [submittingAction, setSubmittingAction] = useState(false);

  // Edit school name modal state
  const [editingSchool, setEditingSchool] = useState<{ id: string; slug: string; name: string } | null>(null);
  const [savingSchoolName, setSavingSchoolName] = useState(false);

  async function handleSaveSchoolName(e: FormEvent) {
    e.preventDefault();
    if (!editingSchool) return;
    setSavingSchoolName(true);
    try {
      await renameSchool(editingSchool.id, editingSchool.name);
      setEditingSchool(null);
    } catch (err) {
      notifyError(err);
    } finally {
      setSavingSchoolName(false);
    }
  }

  // Reset School Admin password modal state
  const [resetTarget, setResetTarget] = useState<{
    schoolId: string;
    schoolName: string;
    userId: string;
    fullName: string;
    email: string;
  } | null>(null);
  const [resetPass, setResetPass] = useState('');
  const [resettingPass, setResettingPass] = useState(false);

  async function handleResetPassword(e: FormEvent) {
    e.preventDefault();
    if (!resetTarget) return;
    setResettingPass(true);
    try {
      await resetSchoolAdminPassword(resetTarget.schoolId, resetTarget.userId, resetTarget.email, resetPass);
      setResetTarget(null);
      setResetPass('');
    } catch (err) {
      notifyError(err);
    } finally {
      setResettingPass(false);
    }
  }

  async function handleConfirmAction() {
    if (!pendingAction) return;
    setSubmittingAction(true);
    try {
      if (pendingAction.action === 'delete_school') {
        await deleteSchool(pendingAction.schoolId, pendingAction.schoolName);
      } else if (pendingAction.action === 'suspend_school') {
        await setSchoolStatus(pendingAction.schoolId, pendingAction.schoolName, 'SUSPENDED');
      } else if (pendingAction.action === 'remove') {
        await removeSchoolAdmin(pendingAction.schoolId, pendingAction.userId, pendingAction.email);
      } else {
        await setSchoolAdminStatus(pendingAction.schoolId, pendingAction.userId, pendingAction.email, 'SUSPENDED');
      }
      setPendingAction(null);
    } catch (err) {
      notifyError(err);
    } finally {
      setSubmittingAction(false);
    }
  }

  async function handleRegisterSchool(e: FormEvent) {
    e.preventDefault();
    try {
      await registerSchool({
        slug,
        name,
        adminFullName: firstAdminName,
        adminEmail: firstAdminEmail,
        adminPassword: firstAdminPass,
      });
      setSlug('');
      setName('');
      setFirstAdminName('');
      setFirstAdminEmail('');
      setTab('schools');
    } catch (err) {
      notifyError(err);
    }
  }

  async function handleAddAdmin(e: FormEvent) {
    e.preventDefault();
    if (!selectedSchoolId) return;
    try {
      await addSchoolAdmin(selectedSchoolId, {
        fullName: adminName,
        email: adminEmail,
        password: adminPass,
      });
      setAdminName('');
      setAdminEmail('');
      setTab('schools');
    } catch (err) {
      notifyError(err);
    }
  }

  return (
    <>
      <Loader loading={loading} message="Loading schools..." />

      <ul className="nav nav-tabs mb-3">
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link d-inline-flex align-items-center gap-2 ${tab === 'schools' ? 'active fw-semibold' : ''}`}
            onClick={() => setTab('schools')}
          >
            <i className="bi bi-buildings" />
            <span>Registered Schools ({schools.length})</span>
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link d-inline-flex align-items-center gap-2 ${tab === 'register' ? 'active fw-semibold' : ''}`}
            onClick={() => setTab('register')}
          >
            <i className="bi bi-building-add" />
            <span>Register School</span>
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link d-inline-flex align-items-center gap-2 ${tab === 'add_admin' ? 'active fw-semibold' : ''}`}
            onClick={() => setTab('add_admin')}
          >
            <i className="bi bi-person-plus-fill" />
            <span>Add School Admin</span>
          </button>
        </li>
      </ul>

      {tab === 'schools' && (
        <Card
          title={
            <>
              <i className="bi bi-buildings me-2 text-primary" />
              Registered Schools ({filteredSchools.length}
              {filteredSchools.length !== schools.length ? ` of ${schools.length}` : ''})
            </>
          }
        >
          {schools.length === 0 ? (
            <p className="text-body-secondary mb-0">
              <i className="bi bi-info-circle me-1" /> No schools registered yet.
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
                      placeholder="Search by school name, short code, admin name, or email..."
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
                      aria-label="Filter by school status"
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

              {filteredSchools.length === 0 ? (
                <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 text-body-secondary py-2">
                  <span>
                    <i className="bi bi-search me-1" />
                    No schools or admins match your search.
                  </span>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-secondary d-inline-flex align-items-center gap-1"
                    onClick={() => {
                      setSearchQuery('');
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
                        <th><i className="bi bi-building me-1" />School</th>
                        <th><i className="bi bi-qr-code me-1" />Short Code</th>
                        <th><i className="bi bi-activity me-1" />Status</th>
                        <th><i className="bi bi-person-gear me-1" />School Admins</th>
                        <th><i className="bi bi-sliders me-1" />Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredSchools.map((school) => {
                    const isSchoolActive = school.status === 'ACTIVE';
                    return (
                    <tr key={school.id}>
                      <td><strong>{school.name}</strong></td>
                      <td><code>{school.slug}</code></td>
                      <td>
                        <Badge tone={isSchoolActive ? 'green' : 'amber'}>
                          <i className={`bi ${isSchoolActive ? 'bi-check-circle-fill' : 'bi-pause-circle-fill'} me-1`} />
                          {isSchoolActive ? 'Active' : 'Suspended'}
                        </Badge>
                      </td>
                      <td>
                        <div className="d-flex flex-column gap-1">
                          <div>
                            <Badge tone={school.schoolAdmins.length > 0 ? 'blue' : 'red'}>
                              <i className="bi bi-people-fill me-1" />
                              {school.schoolAdmins.length} Admin{school.schoolAdmins.length === 1 ? '' : 's'}
                            </Badge>
                          </div>
                          {(() => {
                            const activeAdminCount = school.schoolAdmins.filter((a) => a.status === 'ACTIVE').length;
                            return school.schoolAdmins.map((admin) => {
                              const isActive = admin.status === 'ACTIVE';
                              const isLastActiveAdmin = isActive && activeAdminCount <= 1;
                              return (
                                <div key={admin.userId} className="d-flex flex-wrap align-items-center justify-content-between gap-2">
                                  <small className="text-body-secondary d-inline-flex align-items-center gap-1 flex-wrap">
                                    <i className="bi bi-person-fill" />
                                    <strong>{admin.fullName}</strong>
                                    <span>&middot; {admin.email}</span>
                                    <Badge tone={isActive ? 'green' : 'amber'}>
                                      <i className={`bi ${isActive ? 'bi-check-circle-fill' : 'bi-pause-circle-fill'} me-1`} />
                                      {isActive ? 'Active' : 'Suspended'}
                                    </Badge>
                                  </small>
                                  <div className="d-inline-flex align-items-center gap-1">
                                    {isActive ? (
                                      <button
                                        type="button"
                                        className="btn btn-sm btn-outline-warning py-0 px-2 d-inline-flex align-items-center gap-1"
                                        disabled={isLastActiveAdmin}
                                        title={
                                          isLastActiveAdmin
                                            ? 'Every school must have at least one active School Admin'
                                            : `Suspend ${admin.fullName}`
                                        }
                                        onClick={() =>
                                          setPendingAction({
                                            action: 'suspend',
                                            schoolId: school.id,
                                            schoolName: school.name,
                                            userId: admin.userId,
                                            fullName: admin.fullName,
                                            email: admin.email,
                                          })
                                        }
                                      >
                                        <i className="bi bi-pause-circle" />
                                        <span>Suspend</span>
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        className="btn btn-sm btn-outline-success py-0 px-2 d-inline-flex align-items-center gap-1"
                                        title={`Activate ${admin.fullName}`}
                                        onClick={() =>
                                          void setSchoolAdminStatus(school.id, admin.userId, admin.email, 'ACTIVE').catch(notifyError)
                                        }
                                      >
                                        <i className="bi bi-play-circle" />
                                        <span>Activate</span>
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      className="btn btn-sm btn-outline-secondary py-0 px-2 d-inline-flex align-items-center gap-1"
                                      title={`Reset password for ${admin.fullName}`}
                                      onClick={() => {
                                        setResetTarget({
                                          schoolId: school.id,
                                          schoolName: school.name,
                                          userId: admin.userId,
                                          fullName: admin.fullName,
                                          email: admin.email,
                                        });
                                        setResetPass('');
                                      }}
                                    >
                                      <i className="bi bi-key" />
                                      <span>Reset Password</span>
                                    </button>
                                    <button
                                      type="button"
                                      className="btn btn-sm btn-outline-danger py-0 px-2 d-inline-flex align-items-center gap-1"
                                      disabled={isLastActiveAdmin}
                                      title={
                                        isLastActiveAdmin
                                          ? 'Every school must have at least one active School Admin'
                                          : `Remove ${admin.fullName}`
                                      }
                                      onClick={() =>
                                        setPendingAction({
                                          action: 'remove',
                                          schoolId: school.id,
                                          schoolName: school.name,
                                          userId: admin.userId,
                                          fullName: admin.fullName,
                                          email: admin.email,
                                        })
                                      }
                                    >
                                      <i className="bi bi-trash3" />
                                      <span>Remove</span>
                                    </button>
                                  </div>
                                </div>
                              );
                            });
                          })()}
                        </div>
                      </td>
                      <td>
                        <div className="d-flex flex-wrap gap-2">
                          <Button
                            size="sm"
                            variant="primary"
                            onClick={() => {
                              setSelectedSchoolId(school.id);
                              setTab('add_admin');
                            }}
                          >
                            <i className="bi bi-person-plus-fill" />
                            <span>Add Admin</span>
                          </Button>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-primary d-inline-flex align-items-center gap-1"
                            onClick={() => setEditingSchool({ id: school.id, slug: school.slug, name: school.name })}
                          >
                            <i className="bi bi-pencil-square" />
                            <span>Edit</span>
                          </button>
                          {isSchoolActive ? (
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-warning d-inline-flex align-items-center gap-1"
                              onClick={() =>
                                setPendingAction({
                                  action: 'suspend_school',
                                  schoolId: school.id,
                                  schoolName: school.name,
                                  schoolSlug: school.slug,
                                  adminCount: school.schoolAdmins.length,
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
                              onClick={() => void setSchoolStatus(school.id, school.name, 'ACTIVE').catch(notifyError)}
                            >
                              <i className="bi bi-play-circle" />
                              <span>Activate</span>
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-danger d-inline-flex align-items-center gap-1"
                            onClick={() =>
                              setPendingAction({
                                action: 'delete_school',
                                schoolId: school.id,
                                schoolName: school.name,
                                schoolSlug: school.slug,
                                adminCount: school.schoolAdmins.length,
                              })
                            }
                          >
                            <i className="bi bi-trash3" />
                            <span>Delete</span>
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

      {tab === 'register' && (
        <Card
          title={
            <>
              <i className="bi bi-building-add me-2 text-primary" />
              Register New School
            </>
          }
        >
          <p className="text-body-secondary small mb-3">
            <i className="bi bi-shield-exclamation me-1 text-primary" />
            Every registered school must have at least one School Admin. Enter the school details along with its first School Admin account below.
          </p>
          <form onSubmit={handleRegisterSchool}>
            <div className="row g-3 mb-4">
              <div className="col-12 col-md-4">
                <label className="form-label small fw-semibold">
                  <i className="bi bi-qr-code me-1" /> School Short Code
                </label>
                <Input
                  placeholder="e.g. vidyamandir"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  required
                />
              </div>
              <div className="col-12 col-md-8">
                <label className="form-label small fw-semibold">
                  <i className="bi bi-building me-1" /> School Full Name
                </label>
                <Input
                  placeholder="e.g. Vidya Mandir Public School, Jaipur"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
            </div>

            <h6 className="fw-semibold mb-3 d-flex align-items-center gap-2">
              <i className="bi bi-person-gear text-primary" />
              <span>Initial School Admin (Required)</span>
            </h6>
            <div className="row g-3 mb-3">
              <div className="col-12 col-md-4">
                <label className="form-label small fw-semibold">
                  <i className="bi bi-person me-1" /> Admin Full Name
                </label>
                <Input
                  placeholder="e.g. Suresh Kulkarni"
                  value={firstAdminName}
                  onChange={(e) => setFirstAdminName(e.target.value)}
                  required
                />
              </div>
              <div className="col-12 col-md-4">
                <label className="form-label small fw-semibold">
                  <i className="bi bi-envelope me-1" /> Admin Email Address
                </label>
                <Input
                  type="email"
                  placeholder="e.g. admin@vidyamandir.edu.in"
                  value={firstAdminEmail}
                  onChange={(e) => setFirstAdminEmail(e.target.value)}
                  required
                />
              </div>
              <div className="col-12 col-md-4">
                <label className="form-label small fw-semibold">
                  <i className="bi bi-lock me-1" /> Temporary Password
                </label>
                <Input
                  type="password"
                  value={firstAdminPass}
                  onChange={(e) => setFirstAdminPass(e.target.value)}
                  required
                />
              </div>
            </div>

            <Button variant="primary" type="submit">
              <i className="bi bi-check-lg" />
              <span>Register School &amp; School Admin</span>
            </Button>
          </form>
        </Card>
      )}

      {tab === 'add_admin' && (
        <Card
          title={
            <>
              <i className="bi bi-person-plus-fill me-2 text-primary" />
              Add School Admin to Existing School
            </>
          }
        >
          <form onSubmit={handleAddAdmin}>
            <div className="row g-3 mb-3">
              <div className="col-12 col-sm-6 col-lg-3">
                <label className="form-label small fw-semibold">
                  <i className="bi bi-building me-1" /> School
                </label>
                <select
                  className="form-select"
                  value={selectedSchoolId}
                  onChange={(e) => setSelectedSchoolId(e.target.value)}
                  required
                >
                  {schools.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.slug})
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-12 col-sm-6 col-lg-3">
                <label className="form-label small fw-semibold">
                  <i className="bi bi-person me-1" /> Admin Full Name
                </label>
                <Input
                  placeholder="Full Name"
                  value={adminName}
                  onChange={(e) => setAdminName(e.target.value)}
                  required
                />
              </div>
              <div className="col-12 col-sm-6 col-lg-3">
                <label className="form-label small fw-semibold">
                  <i className="bi bi-envelope me-1" /> Admin Email
                </label>
                <Input
                  type="email"
                  placeholder="admin@school.edu.in"
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                  required
                />
              </div>
              <div className="col-12 col-sm-6 col-lg-3">
                <label className="form-label small fw-semibold">
                  <i className="bi bi-lock me-1" /> Temporary Password
                </label>
                <Input
                  type="password"
                  value={adminPass}
                  onChange={(e) => setAdminPass(e.target.value)}
                  required
                />
              </div>
            </div>
            <Button variant="primary" type="submit" disabled={!selectedSchoolId}>
              <i className="bi bi-person-plus-fill" />
              <span>Add School Admin</span>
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
          aria-labelledby="confirmAdminActionTitle"
        >
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content shadow">
              <div className="modal-header">
                <h5 className="modal-title fw-bold d-flex align-items-center gap-2" id="confirmAdminActionTitle">
                  <i
                    className={`bi ${
                      pendingAction.action === 'suspend' || pendingAction.action === 'suspend_school'
                        ? 'bi-pause-circle-fill text-warning'
                        : 'bi-exclamation-triangle-fill text-danger'
                    }`}
                  />
                  <span>
                    {pendingAction.action === 'delete_school'
                      ? 'Confirm School Deletion'
                      : pendingAction.action === 'suspend_school'
                        ? 'Confirm School Suspension'
                        : pendingAction.action === 'remove'
                          ? 'Confirm School Admin Removal'
                          : 'Confirm School Admin Suspension'}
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
                {pendingAction.action === 'delete_school' || pendingAction.action === 'suspend_school' ? (
                  <>
                    <p className="mb-2">
                      Are you sure you want to {pendingAction.action === 'delete_school' ? 'delete' : 'suspend'}{' '}
                      <strong>{pendingAction.schoolName}</strong> (<code>{pendingAction.schoolSlug}</code>)?
                    </p>
                    <p className="text-body-secondary small mb-0">
                      <i className="bi bi-info-circle me-1" />
                      {pendingAction.action === 'delete_school'
                        ? `This will permanently remove the school, its roles, and all ${pendingAction.adminCount} School Admin account(s).`
                        : 'Users in this school will not be able to sign in while the school is suspended. You can reactivate it anytime.'}
                    </p>
                  </>
                ) : (
                  <>
                    <p className="mb-2">
                      Are you sure you want to {pendingAction.action} <strong>{pendingAction.fullName}</strong> (
                      <code>{pendingAction.email}</code>) as a School Admin for{' '}
                      <strong>{pendingAction.schoolName}</strong>?
                    </p>
                    <p className="text-body-secondary small mb-0">
                      <i className="bi bi-info-circle me-1" />
                      {pendingAction.action === 'remove'
                        ? 'They will be permanently removed from this school.'
                        : 'They will not be able to sign in while suspended. You can reactivate them anytime.'}
                    </p>
                  </>
                )}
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
                    pendingAction.action === 'suspend' || pendingAction.action === 'suspend_school'
                      ? 'btn-warning'
                      : 'btn-danger'
                  }`}
                  disabled={submittingAction}
                  onClick={() => void handleConfirmAction()}
                >
                  <i
                    className={`bi ${
                      pendingAction.action === 'suspend' || pendingAction.action === 'suspend_school'
                        ? 'bi-pause-circle-fill'
                        : 'bi-trash3-fill'
                    }`}
                  />
                  <span>
                    {submittingAction
                      ? pendingAction.action === 'suspend' || pendingAction.action === 'suspend_school'
                        ? 'Suspending...'
                        : 'Deleting...'
                      : pendingAction.action === 'delete_school'
                        ? 'Yes, Delete School'
                        : pendingAction.action === 'suspend_school'
                          ? 'Yes, Suspend School'
                          : pendingAction.action === 'remove'
                            ? 'Yes, Remove Admin'
                            : 'Yes, Suspend Admin'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {editingSchool && (
        <div
          className="modal d-block bg-dark bg-opacity-50"
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-labelledby="editSchoolModalTitle"
        >
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content shadow">
              <form onSubmit={handleSaveSchoolName}>
                <div className="modal-header">
                  <h5 className="modal-title fw-bold d-flex align-items-center gap-2" id="editSchoolModalTitle">
                    <i className="bi bi-pencil-square text-primary" />
                    <span>Edit School Name</span>
                  </h5>
                  <button
                    type="button"
                    className="btn-close"
                    aria-label="Close"
                    disabled={savingSchoolName}
                    onClick={() => setEditingSchool(null)}
                  />
                </div>
                <div className="modal-body">
                  <p className="text-body-secondary small mb-3">
                    <i className="bi bi-qr-code me-1" />
                    Short Code: <code>{editingSchool.slug}</code>
                  </p>
                  <label className="form-label small fw-semibold">
                    <i className="bi bi-building me-1" /> School Full Name
                  </label>
                  <Input
                    value={editingSchool.name}
                    onChange={(e) => setEditingSchool({ ...editingSchool, name: e.target.value })}
                    required
                  />
                </div>
                <div className="modal-footer">
                  <button
                    type="button"
                    className="btn btn-outline-secondary d-inline-flex align-items-center gap-1"
                    disabled={savingSchoolName}
                    onClick={() => setEditingSchool(null)}
                  >
                    <i className="bi bi-x-lg" />
                    <span>Cancel</span>
                  </button>
                  <button
                    type="submit"
                    className="btn btn-primary d-inline-flex align-items-center gap-1"
                    disabled={savingSchoolName}
                  >
                    <i className="bi bi-check-lg" />
                    <span>{savingSchoolName ? 'Saving...' : 'Save Name'}</span>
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
          aria-labelledby="resetAdminPassModalTitle"
        >
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content shadow">
              <form onSubmit={handleResetPassword}>
                <div className="modal-header">
                  <h5 className="modal-title fw-bold d-flex align-items-center gap-2" id="resetAdminPassModalTitle">
                    <i className="bi bi-key-fill text-primary" />
                    <span>Reset School Admin Password</span>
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
                    <code>{resetTarget.email}</code>) at <strong>{resetTarget.schoolName}</strong>.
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
