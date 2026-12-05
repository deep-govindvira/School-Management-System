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

export function SchoolSetupView() {
  const { me } = useAuth();
  const { years, grades, sections, notify, notifyError, refreshCore } = useWorkspace();
  const { campuses, users, subjects, allocations, loading, reload } = useSchoolSetup();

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
      notify('success', 'School settings saved');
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
      notify('success', `Created user (${uRole})`);
      await reload();
    } catch (err) {
      notifyError(err);
    }
  }

  return (
    <>
      <Loader loading={loading} message="Loading school setup..." />

      <Card title="School Settings">
        <form onSubmit={handleSaveSettings}>
          <div className="row g-3 mb-3">
            <div className="col-12 col-md-4">
              <Input value={schoolName} onChange={(e) => setSchoolName(e.target.value)} placeholder="School Name" required />
            </div>
            <div className="col-12 col-md-4">
              <Input value={timezone} onChange={(e) => setTimezone(e.target.value)} placeholder="Timezone" required />
            </div>
            <div className="col-12 col-md-4">
              <Input value={currency} onChange={(e) => setCurrency(e.target.value)} placeholder="Currency" required />
            </div>
          </div>
          <Button variant="primary" type="submit">Update School Settings</Button>
        </form>
      </Card>

      <Card title={`Users & Roles (${users.length})`}>
        <form onSubmit={handleCreateUser} className="mb-3">
          <div className="row g-3 mb-3">
            <div className="col-12 col-sm-6 col-lg-3">
              <Input type="email" placeholder="Email" value={uEmail} onChange={(e) => setUEmail(e.target.value)} required />
            </div>
            <div className="col-12 col-sm-6 col-lg-3">
              <Input placeholder="Full Name" value={uName} onChange={(e) => setUName(e.target.value)} required />
            </div>
            <div className="col-12 col-sm-6 col-lg-3">
              <select className="form-select" value={uRole} onChange={(e) => setURole(e.target.value)}>
                {SCHOOL_ROLES.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>
            <div className="col-12 col-sm-6 col-lg-3">
              <Input type="password" placeholder="Password" value={uPass} onChange={(e) => setUPass(e.target.value)} required />
            </div>
          </div>
          <Button variant="primary" type="submit">Create User</Button>
        </form>
        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role(s)</th>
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

      <Card title="Academic Years, Classes & Subjects">
        <div className="row g-3 mb-3">
          <div className="col-12 col-md-4">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!campuses[0]) return;
                await academicService.createAcademicYear(campuses[0].id, yrName, '2027-08-15', '2028-06-15');
                notify('success', `Created Academic Year ${yrName}`);
                await refreshCore();
              }}
            >
              <Input placeholder="Year Name" value={yrName} onChange={(e) => setYrName(e.target.value)} required className="mb-2" />
              <Button size="sm" type="submit">Add Academic Year</Button>
            </form>
          </div>

          <div className="col-12 col-md-4">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!years[0] || !grades[0]) return;
                await academicService.createSection(years[0].id, grades[0].id, secName, 35);
                setSecName('');
                notify('success', 'Class / Section created');
                await refreshCore();
              }}
            >
              <Input placeholder="Class / Section (e.g. 10-B)" value={secName} onChange={(e) => setSecName(e.target.value)} required className="mb-2" />
              <Button size="sm" type="submit">Add Class Section</Button>
            </form>
          </div>

          <div className="col-12 col-md-4">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await academicService.createSubject(subCode, subName);
                setSubCode('');
                setSubName('');
                notify('success', 'Subject created');
                await reload();
              }}
            >
              <Input placeholder="Subject Code (e.g. ENG10)" value={subCode} onChange={(e) => setSubCode(e.target.value)} required className="mb-2" />
              <Input placeholder="Subject Name" value={subName} onChange={(e) => setSubName(e.target.value)} required className="mb-2" />
              <Button size="sm" type="submit">Add Subject</Button>
            </form>
          </div>
        </div>

        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th>Academic Year</th>
                <th>Dates</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {years.map((y) => (
                <tr key={y.id}>
                  <td><strong>{y.name}</strong></td>
                  <td>{y.startDate} → {y.endDate}</td>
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
                        Activate
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-3 small text-body-secondary">
          Classes: {sections.map((s) => s.name).join(', ')} · Subjects: {subjects.map((s) => `${s.code} (${s.name})`).join(', ')} · Teacher Allocations: {allocations.length}
        </div>
      </Card>
    </>
  );
}
