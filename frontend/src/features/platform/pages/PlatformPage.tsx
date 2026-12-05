import { useState, type FormEvent } from 'react';
import { Badge } from '../../../components/common/Badge';
import { Button } from '../../../components/common/Button';
import { Card } from '../../../components/common/Card';
import { Input } from '../../../components/common/Input';
import { Loader } from '../../../components/common/Loader';
import { useWorkspace } from '../../../store/workspaceStore';
import { usePlatform } from '../hooks/usePlatform';

type PlatformTab = 'schools' | 'register' | 'add_admin';

export function PlatformPage() {
  const { notifyError } = useWorkspace();
  const {
    schools,
    selectedSchoolId,
    setSelectedSchoolId,
    loading,
    registerSchool,
    addSchoolAdmin,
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
            className={`nav-link ${tab === 'schools' ? 'active fw-semibold' : ''}`}
            onClick={() => setTab('schools')}
          >
            Registered Schools ({schools.length})
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${tab === 'register' ? 'active fw-semibold' : ''}`}
            onClick={() => setTab('register')}
          >
            + Register School
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${tab === 'add_admin' ? 'active fw-semibold' : ''}`}
            onClick={() => setTab('add_admin')}
          >
            + Add School Admin
          </button>
        </li>
      </ul>

      {tab === 'schools' && (
        <Card title={`Registered Schools (${schools.length})`}>
          {schools.length === 0 ? (
            <p className="text-body-secondary mb-0">No schools registered yet.</p>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th>School</th>
                    <th>Short Code</th>
                    <th>Status</th>
                    <th>School Admins</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {schools.map((school) => (
                    <tr key={school.id}>
                      <td><strong>{school.name}</strong></td>
                      <td><code>{school.slug}</code></td>
                      <td><Badge tone="green">{school.status}</Badge></td>
                      <td>
                        <div className="d-flex flex-column gap-1">
                          <div>
                            <Badge tone={school.schoolAdmins.length > 0 ? 'blue' : 'red'}>
                              {school.schoolAdmins.length} Admin{school.schoolAdmins.length === 1 ? '' : 's'}
                            </Badge>
                          </div>
                          {school.schoolAdmins.map((admin) => (
                            <small key={admin.userId} className="text-body-secondary">
                              <strong>{admin.fullName}</strong> &middot; {admin.email}
                            </small>
                          ))}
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
                          + Add Admin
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
        <Card title="Register New School">
          <p className="text-body-secondary small mb-3">
            Every registered school must have at least one School Admin. Enter the school details along with its first School Admin account below.
          </p>
          <form onSubmit={handleRegisterSchool}>
            <div className="row g-3 mb-4">
              <div className="col-12 col-md-4">
                <label className="form-label small fw-semibold">School Short Code</label>
                <Input
                  placeholder="e.g. vidyamandir"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  required
                />
              </div>
              <div className="col-12 col-md-8">
                <label className="form-label small fw-semibold">School Full Name</label>
                <Input
                  placeholder="e.g. Vidya Mandir Public School, Jaipur"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
            </div>

            <h6 className="fw-semibold mb-3">Initial School Admin (Required)</h6>
            <div className="row g-3 mb-3">
              <div className="col-12 col-md-4">
                <label className="form-label small fw-semibold">Admin Full Name</label>
                <Input
                  placeholder="e.g. Suresh Kulkarni"
                  value={firstAdminName}
                  onChange={(e) => setFirstAdminName(e.target.value)}
                  required
                />
              </div>
              <div className="col-12 col-md-4">
                <label className="form-label small fw-semibold">Admin Email Address</label>
                <Input
                  type="email"
                  placeholder="e.g. admin@vidyamandir.edu.in"
                  value={firstAdminEmail}
                  onChange={(e) => setFirstAdminEmail(e.target.value)}
                  required
                />
              </div>
              <div className="col-12 col-md-4">
                <label className="form-label small fw-semibold">Temporary Password</label>
                <Input
                  type="password"
                  value={firstAdminPass}
                  onChange={(e) => setFirstAdminPass(e.target.value)}
                  required
                />
              </div>
            </div>

            <Button variant="primary" type="submit">Register School &amp; School Admin</Button>
          </form>
        </Card>
      )}

      {tab === 'add_admin' && (
        <Card title="Add School Admin to Existing School">
          <form onSubmit={handleAddAdmin}>
            <div className="row g-3 mb-3">
              <div className="col-12 col-sm-6 col-lg-3">
                <label className="form-label small fw-semibold">School</label>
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
                <label className="form-label small fw-semibold">Admin Full Name</label>
                <Input
                  placeholder="Full Name"
                  value={adminName}
                  onChange={(e) => setAdminName(e.target.value)}
                  required
                />
              </div>
              <div className="col-12 col-sm-6 col-lg-3">
                <label className="form-label small fw-semibold">Admin Email</label>
                <Input
                  type="email"
                  placeholder="admin@school.edu.in"
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                  required
                />
              </div>
              <div className="col-12 col-sm-6 col-lg-3">
                <label className="form-label small fw-semibold">Temporary Password</label>
                <Input
                  type="password"
                  value={adminPass}
                  onChange={(e) => setAdminPass(e.target.value)}
                  required
                />
              </div>
            </div>
            <Button variant="primary" type="submit" disabled={!selectedSchoolId}>
              Add School Admin
            </Button>
          </form>
        </Card>
      )}
    </>
  );
}
