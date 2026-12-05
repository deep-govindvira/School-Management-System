import { useState, type FormEvent } from 'react';
import { Badge } from '../../../components/common/Badge';
import { Button } from '../../../components/common/Button';
import { Card } from '../../../components/common/Card';
import { Input } from '../../../components/common/Input';
import { Loader } from '../../../components/common/Loader';
import { useWorkspace } from '../../../store/workspaceStore';
import { usePlatform } from '../hooks/usePlatform';

type PlatformTab = 'schools' | 'register' | 'add_admin';

interface PendingAdminRemoval {
  schoolId: string;
  schoolName: string;
  userId: string;
  fullName: string;
  email: string;
}

export function PlatformPage() {
  const { notifyError } = useWorkspace();
  const {
    schools,
    selectedSchoolId,
    setSelectedSchoolId,
    loading,
    registerSchool,
    addSchoolAdmin,
    removeSchoolAdmin,
  } = usePlatform();

  const [tab, setTab] = useState<PlatformTab>('schools');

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

  // Confirmation modal state before removing a School Admin
  const [pendingRemoval, setPendingRemoval] = useState<PendingAdminRemoval | null>(null);
  const [removing, setRemoving] = useState(false);

  async function handleConfirmRemoval() {
    if (!pendingRemoval) return;
    setRemoving(true);
    try {
      await removeSchoolAdmin(pendingRemoval.schoolId, pendingRemoval.userId, pendingRemoval.email);
      setPendingRemoval(null);
    } catch (err) {
      notifyError(err);
    } finally {
      setRemoving(false);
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
              Registered Schools ({schools.length})
            </>
          }
        >
          {schools.length === 0 ? (
            <p className="text-body-secondary mb-0">
              <i className="bi bi-info-circle me-1" /> No schools registered yet.
            </p>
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
                  {schools.map((school) => (
                    <tr key={school.id}>
                      <td><strong>{school.name}</strong></td>
                      <td><code>{school.slug}</code></td>
                      <td>
                        <Badge tone="green">
                          <i className="bi bi-check-circle-fill me-1" />
                          {school.status}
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
                          {school.schoolAdmins.map((admin) => {
                            const isLastAdmin = school.schoolAdmins.length <= 1;
                            return (
                              <div key={admin.userId} className="d-flex align-items-center justify-content-between gap-2">
                                <small className="text-body-secondary">
                                  <i className="bi bi-person-fill me-1" />
                                  <strong>{admin.fullName}</strong> &middot; {admin.email}
                                </small>
                                <button
                                  type="button"
                                  className="btn btn-sm btn-outline-danger py-0 px-2 d-inline-flex align-items-center gap-1"
                                  disabled={isLastAdmin}
                                  title={
                                    isLastAdmin
                                      ? 'Every school must have at least one School Admin'
                                      : `Remove ${admin.fullName}`
                                  }
                                  onClick={() =>
                                    setPendingRemoval({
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
                            );
                          })}
                        </div>
                      </td>
                      <td>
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
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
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

      {pendingRemoval && (
        <div
          className="modal d-block bg-dark bg-opacity-50"
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-labelledby="removeAdminModalTitle"
        >
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content shadow">
              <div className="modal-header">
                <h5 className="modal-title fw-bold d-flex align-items-center gap-2" id="removeAdminModalTitle">
                  <i className="bi bi-exclamation-triangle-fill text-danger" />
                  <span>Confirm School Admin Removal</span>
                </h5>
                <button
                  type="button"
                  className="btn-close"
                  aria-label="Close"
                  disabled={removing}
                  onClick={() => setPendingRemoval(null)}
                />
              </div>
              <div className="modal-body">
                <p className="mb-2">
                  Are you sure you want to remove <strong>{pendingRemoval.fullName}</strong> (<code>{pendingRemoval.email}</code>) as a School Admin for{' '}
                  <strong>{pendingRemoval.schoolName}</strong>?
                </p>
                <p className="text-body-secondary small mb-0">
                  <i className="bi bi-info-circle me-1" />
                  They will no longer be able to sign in as School Admin for this school.
                </p>
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-outline-secondary d-inline-flex align-items-center gap-1"
                  disabled={removing}
                  onClick={() => setPendingRemoval(null)}
                >
                  <i className="bi bi-x-lg" />
                  <span>Cancel</span>
                </button>
                <button
                  type="button"
                  className="btn btn-danger d-inline-flex align-items-center gap-1"
                  disabled={removing}
                  onClick={() => void handleConfirmRemoval()}
                >
                  <i className="bi bi-trash3-fill" />
                  <span>{removing ? 'Removing...' : 'Yes, Remove Admin'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
