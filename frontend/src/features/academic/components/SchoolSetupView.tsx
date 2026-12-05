import { useState, type FormEvent } from 'react';
import { Badge } from '../../../components/common/Badge';
import { Button } from '../../../components/common/Button';
import { Card } from '../../../components/common/Card';
import { Input } from '../../../components/common/Input';
import { Loader } from '../../../components/common/Loader';
import { platformService } from '../../platform/services/platformService';
import { useAuth } from '../../auth';
import { useWorkspace } from '../../../store/workspaceStore';
import { SCHOOL_ROLES } from '../../../utils/constants';
import { useSchoolSetup } from '../hooks/useAcademicData';
import { academicService } from '../services/academicService';

type SetupTab = 'staff' | 'classes' | 'years' | 'info';

export function SchoolSetupView() {
  const { me } = useAuth();
  const { years, grades, sections, notify, notifyError, refreshCore } = useWorkspace();
  const { campuses, users, subjects, allocations, loading, reload } = useSchoolSetup();

  const [tab, setTab] = useState<SetupTab>('staff');
  const [showAddUser, setShowAddUser] = useState(false);

  const [schoolName, setSchoolName] = useState(me?.tenant.name ?? '');
  const [timezone, setTimezone] = useState(me?.tenant.timezone ?? '');
  const [currency, setCurrency] = useState(me?.tenant.currency ?? '');

  const [uEmail, setUEmail] = useState('');
  const [uName, setUName] = useState('');
  const [uRole, setURole] = useState('TEACHER');
  const [uPass, setUPass] = useState('Password123!');

  const [yrName, setYrName] = useState('2027-2028');
  const [secName, setSecName] = useState('');
  const [subCode, setSubCode] = useState('');
  const [subName, setSubName] = useState('');

  async function handleSaveSettings(e: FormEvent) {
    e.preventDefault();
    try {
      await platformService.updateSchoolSettings(schoolName, timezone, currency);
      notify('success', 'School info saved');
      await refreshCore();
    } catch (err) {
      notifyError(err);
    }
  }

  async function handleCreateUser(e: FormEvent) {
    e.preventDefault();
    if (!campuses[0]) return;
    try {
      await platformService.createUser({
        email: uEmail,
        fullName: uName,
        roleCode: uRole,
        campusId: campuses[0].id,
        temporaryPassword: uPass,
      });
      setUEmail('');
      setUName('');
      setShowAddUser(false);
      notify('success', `Added user (${uRole.replace('_', ' ')})`);
      await reload();
    } catch (err) {
      notifyError(err);
    }
  }

  return (
    <>
      <Loader loading={loading} message="Loading school settings..." />

      <ul className="nav nav-tabs mb-3">
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${tab === 'staff' ? 'active fw-semibold' : ''}`}
            onClick={() => setTab('staff')}
          >
            Staff &amp; Users ({users.length})
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${tab === 'classes' ? 'active fw-semibold' : ''}`}
            onClick={() => setTab('classes')}
          >
            Classes &amp; Subjects
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${tab === 'years' ? 'active fw-semibold' : ''}`}
            onClick={() => setTab('years')}
          >
            Academic Years ({years.length})
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${tab === 'info' ? 'active fw-semibold' : ''}`}
            onClick={() => setTab('info')}
          >
            School Info
          </button>
        </li>
      </ul>

      {tab === 'staff' && (
        <>
          <div className="d-flex justify-content-end mb-3">
            <Button
              variant={showAddUser ? 'default' : 'primary'}
              onClick={() => setShowAddUser((v) => !v)}
            >
              {showAddUser ? 'Hide Add User Form' : '+ Add Staff or User'}
            </Button>
          </div>

          {showAddUser && (
            <Card title="Add New User">
              <form onSubmit={handleCreateUser}>
                <div className="row g-3 mb-3">
                  <div className="col-12 col-sm-6 col-lg-3">
                    <Input type="email" placeholder="Email Address" value={uEmail} onChange={(e) => setUEmail(e.target.value)} required />
                  </div>
                  <div className="col-12 col-sm-6 col-lg-3">
                    <Input placeholder="Full Name" value={uName} onChange={(e) => setUName(e.target.value)} required />
                  </div>
                  <div className="col-12 col-sm-6 col-lg-3">
                    <select className="form-select" value={uRole} onChange={(e) => setURole(e.target.value)}>
                      {SCHOOL_ROLES.map((r) => (
                        <option key={r} value={r}>{r.replace('_', ' ')}</option>
                      ))}
                    </select>
                  </div>
                  <div className="col-12 col-sm-6 col-lg-3">
                    <Input type="password" placeholder="Temporary Password" value={uPass} onChange={(e) => setUPass(e.target.value)} required />
                  </div>
                </div>
                <Button variant="primary" type="submit">Save User</Button>
              </form>
            </Card>
          )}

          <Card title={`Staff & Users (${users.length})`}>
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Role</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td><strong>{u.fullName}</strong></td>
                      <td>{u.email}</td>
                      <td><Badge tone="blue">{u.roles}</Badge></td>
                      <td><Badge tone="green">{u.status}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}

      {tab === 'classes' && (
        <div className="row g-3">
          <div className="col-12 col-lg-6">
            <Card title={`Classes & Sections (${sections.length})`}>
              <form
                className="d-flex gap-2 mb-3"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!years[0] || !grades[0]) return;
                  await academicService.createSection(years[0].id, grades[0].id, secName, 35);
                  setSecName('');
                  notify('success', 'Class section added');
                  await refreshCore();
                }}
              >
                <Input placeholder="New Section (e.g. Class 10-B)" value={secName} onChange={(e) => setSecName(e.target.value)} required />
                <Button size="sm" variant="primary" type="submit">Add</Button>
              </form>
              <div className="d-flex flex-wrap gap-2">
                {sections.map((s) => (
                  <Badge key={s.id} tone="blue">{s.name}</Badge>
                ))}
              </div>
              <div className="mt-3 small text-body-secondary">
                Teacher class assignments: {allocations.length}
              </div>
            </Card>
          </div>

          <div className="col-12 col-lg-6">
            <Card title={`Subjects (${subjects.length})`}>
              <form
                className="row g-2 mb-3"
                onSubmit={async (e) => {
                  e.preventDefault();
                  await academicService.createSubject(subCode, subName);
                  setSubCode('');
                  setSubName('');
                  notify('success', 'Subject added');
                  await reload();
                }}
              >
                <div className="col-4">
                  <Input placeholder="Code (e.g. ENG10)" value={subCode} onChange={(e) => setSubCode(e.target.value)} required />
                </div>
                <div className="col-6">
                  <Input placeholder="Subject Name" value={subName} onChange={(e) => setSubName(e.target.value)} required />
                </div>
                <div className="col-2 d-grid">
                  <Button size="sm" variant="primary" type="submit">Add</Button>
                </div>
              </form>
              <div className="d-flex flex-wrap gap-2">
                {subjects.map((s) => (
                  <Badge key={s.id}>{s.code} &middot; {s.name}</Badge>
                ))}
              </div>
            </Card>
          </div>
        </div>
      )}

      {tab === 'years' && (
        <Card title="Academic Years">
          <form
            className="row g-2 align-items-center mb-3"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!campuses[0]) return;
              await academicService.createAcademicYear(campuses[0].id, yrName, '2027-08-15', '2028-06-15');
              notify('success', `Added Academic Year ${yrName}`);
              await refreshCore();
            }}
          >
            <div className="col-auto">
              <Input placeholder="Year (e.g. 2027-2028)" value={yrName} onChange={(e) => setYrName(e.target.value)} required />
            </div>
            <div className="col-auto">
              <Button size="sm" variant="primary" type="submit">+ Add Academic Year</Button>
            </div>
          </form>

          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th>Academic Year</th>
                  <th>Start &ndash; End</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {years.map((y) => (
                  <tr key={y.id}>
                    <td><strong>{y.name}</strong></td>
                    <td>{y.startDate} &rarr; {y.endDate}</td>
                    <td><Badge tone={y.status === 'ACTIVE' ? 'green' : 'default'}>{y.status}</Badge></td>
                    <td>
                      {y.status !== 'ACTIVE' && (
                        <Button
                          size="sm"
                          onClick={async () => {
                            await academicService.activateAcademicYear(y.id);
                            await refreshCore();
                          }}
                        >
                          Set as Active
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === 'info' && (
        <Card title="School Profile & Regional Settings">
          <form onSubmit={handleSaveSettings}>
            <div className="row g-3 mb-3">
              <div className="col-12 col-md-4">
                <label className="form-label small fw-semibold">School Name</label>
                <Input value={schoolName} onChange={(e) => setSchoolName(e.target.value)} placeholder="School Name" required />
              </div>
              <div className="col-12 col-md-4">
                <label className="form-label small fw-semibold">Timezone</label>
                <Input value={timezone} onChange={(e) => setTimezone(e.target.value)} placeholder="Asia/Kolkata" required />
              </div>
              <div className="col-12 col-md-4">
                <label className="form-label small fw-semibold">Currency</label>
                <Input value={currency} onChange={(e) => setCurrency(e.target.value)} placeholder="INR" required />
              </div>
            </div>
            <Button variant="primary" type="submit">Save Changes</Button>
          </form>
        </Card>
      )}
    </>
  );
}
