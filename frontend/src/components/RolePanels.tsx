import { useEffect, useState } from 'react';
import { api } from '../api/client';
import type {
  AcademicYearDto,
  AllocationDto,
  CampusDto,
  GradeLevelDto,
  HomeworkDto,
  LeaveRequestDto,
  MeResponse,
  PlatformConfigDto,
  SchoolSummaryReportDto,
  SectionDto,
  StudentPerformanceDto,
  SubjectDto,
  TenantSummary,
  TermDto,
  TimetableSlotDto,
  UserSummaryDto,
} from '../types';

interface PanelCallbacks {
  me: MeResponse;
  onNotify: (type: 'success' | 'error', text: string) => void;
  onRefreshCore: () => Promise<void>;
}

export function PlatformPanel({ onNotify }: PanelCallbacks) {
  const [tenants, setTenants] = useState<TenantSummary[]>([]);
  const [configs, setConfigs] = useState<PlatformConfigDto[]>([]);
  const [slug, setSlug] = useState('');
  const [name, setName] = useState('');
  const [adminTenantId, setAdminTenantId] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminName, setAdminName] = useState('');
  const [adminPass, setAdminPass] = useState('Password123!');
  const [cfgKey, setCfgKey] = useState('library_daily_fine_minor');
  const [cfgVal, setCfgVal] = useState('100');

  async function load() {
    const [t, c] = await Promise.all([api.listAllTenants(), api.listPlatformConfig()]);
    setTenants(t);
    setConfigs(c);
    if (t.length > 0 && !adminTenantId) setAdminTenantId(t[0].id);
  }

  useEffect(() => {
    void load().catch((e) => onNotify('error', e.message));
  }, []);

  return (
    <>
      <div className="card">
        <h3 style={{ marginTop: 0 }}>Create School Tenant</h3>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await api.createTenant(slug, name);
              setSlug('');
              setName('');
              onNotify('success', 'School tenant created');
              await load();
            } catch (err) {
              onNotify('error', err instanceof Error ? err.message : 'Failed');
            }
          }}
        >
          <div className="form-grid">
            <input placeholder="Slug (e.g. vidyamandir)" value={slug} onChange={(e) => setSlug(e.target.value)} required />
            <input placeholder="School Name" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <button className="btn btn-primary" type="submit">Create School</button>
        </form>
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Schools &amp; Subscriptions</h3>
        <table>
          <thead>
            <tr><th>Slug</th><th>School Name</th><th>Plan</th><th>Max Students</th><th>Subscription</th><th>Actions</th></tr>
          </thead>
          <tbody>
            {tenants.map((t) => (
              <tr key={t.id}>
                <td><strong>{t.slug}</strong></td>
                <td>{t.name}</td>
                <td><span className="badge badge-blue">{t.subscriptionPlan}</span></td>
                <td>{t.maxStudents}</td>
                <td><span className={`badge ${t.subscriptionStatus === 'ACTIVE' ? 'badge-green' : 'badge-red'}`}>{t.subscriptionStatus}</span></td>
                <td style={{ display: 'flex', gap: 6 }}>
                  <button
                    className="btn btn-sm"
                    onClick={async () => {
                      const nextPlan = t.subscriptionPlan === 'GROWTH' ? 'ENTERPRISE' : 'GROWTH';
                      const nextMax = nextPlan === 'ENTERPRISE' ? 5000 : 1000;
                      await api.updateSubscription(t.id, nextPlan, t.subscriptionStatus, nextMax);
                      onNotify('success', `Updated ${t.slug} to ${nextPlan}`);
                      await load();
                    }}
                  >
                    Switch Plan
                  </button>
                  <button
                    className="btn btn-sm"
                    onClick={async () => {
                      const nextStatus = t.subscriptionStatus === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
                      await api.updateSubscription(t.id, t.subscriptionPlan, nextStatus, t.maxStudents);
                      onNotify('success', `${t.slug} subscription ${nextStatus}`);
                      await load();
                    }}
                  >
                    {t.subscriptionStatus === 'ACTIVE' ? 'Suspend' : 'Activate'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Provision School Admin</h3>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await api.provisionSchoolAdmin(adminTenantId, adminEmail, adminName, adminPass);
              setAdminEmail('');
              setAdminName('');
              onNotify('success', 'School Admin provisioned');
            } catch (err) {
              onNotify('error', err instanceof Error ? err.message : 'Failed');
            }
          }}
        >
          <div className="form-grid">
            <select value={adminTenantId} onChange={(e) => setAdminTenantId(e.target.value)}>
              {tenants.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.slug})</option>)}
            </select>
            <input type="email" placeholder="Admin Email" value={adminEmail} onChange={(e) => setAdminEmail(e.target.value)} required />
            <input placeholder="Full Name" value={adminName} onChange={(e) => setAdminName(e.target.value)} required />
            <input type="password" placeholder="Password" value={adminPass} onChange={(e) => setAdminPass(e.target.value)} required />
          </div>
          <button className="btn btn-primary" type="submit">Create School Admin</button>
        </form>
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Platform Configuration</h3>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await api.updatePlatformConfig(cfgKey, cfgVal);
            onNotify('success', `Saved ${cfgKey}`);
            await load();
          }}
          style={{ marginBottom: 12 }}
        >
          <div className="form-grid">
            <input placeholder="Config Key" value={cfgKey} onChange={(e) => setCfgKey(e.target.value)} required />
            <input placeholder="Config Value" value={cfgVal} onChange={(e) => setCfgVal(e.target.value)} required />
          </div>
          <button className="btn btn-sm btn-primary" type="submit">Save Setting</button>
        </form>
        <table>
          <thead><tr><th>Key</th><th>Value</th></tr></thead>
          <tbody>
            {configs.map((c) => (
              <tr key={c.key}><td><strong>{c.key}</strong></td><td>{c.value}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export function SchoolSetupPanel({
  me,
  years,
  grades,
  sections,
  onNotify,
  onRefreshCore,
}: PanelCallbacks & { years: AcademicYearDto[]; grades: GradeLevelDto[]; sections: SectionDto[] }) {
  const [schoolName, setSchoolName] = useState(me.tenant.name);
  const [timezone, setTimezone] = useState(me.tenant.timezone);
  const [currency, setCurrency] = useState(me.tenant.currency);
  const [campuses, setCampuses] = useState<CampusDto[]>([]);
  const [users, setUsers] = useState<UserSummaryDto[]>([]);
  const [subjects, setSubjects] = useState<SubjectDto[]>([]);
  const [allocations, setAllocations] = useState<AllocationDto[]>([]);

  const [uEmail, setUEmail] = useState('');
  const [uName, setUName] = useState('');
  const [uRole, setURole] = useState('TEACHER');
  const [uPass, setUPass] = useState('Password123!');

  const [yrName, setYrName] = useState('2027-2028');
  const [secName, setSecName] = useState('');
  const [subCode, setSubCode] = useState('');
  const [subName, setSubName] = useState('');

  async function load() {
    const [c, u, sub, alloc] = await Promise.all([
      api.listCampuses(),
      api.listUsers(),
      api.listSubjects(),
      api.listAllocations(),
    ]);
    setCampuses(c);
    setUsers(u);
    setSubjects(sub);
    setAllocations(alloc);
  }

  useEffect(() => {
    void load().catch((e) => onNotify('error', e.message));
  }, []);

  return (
    <>
      <div className="card">
        <h3 style={{ marginTop: 0 }}>School Settings</h3>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await api.updateSchoolSettings(schoolName, timezone, currency);
              onNotify('success', 'School settings saved');
              await onRefreshCore();
            } catch (err) {
              onNotify('error', err instanceof Error ? err.message : 'Failed');
            }
          }}
        >
          <div className="form-grid">
            <input value={schoolName} onChange={(e) => setSchoolName(e.target.value)} placeholder="School Name" required />
            <input value={timezone} onChange={(e) => setTimezone(e.target.value)} placeholder="Timezone" required />
            <input value={currency} onChange={(e) => setCurrency(e.target.value)} placeholder="Currency" required />
          </div>
          <button className="btn btn-primary" type="submit">Update School Settings</button>
        </form>
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Users &amp; Roles ({users.length})</h3>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!campuses[0]) return;
            try {
              await api.createUser({
                email: uEmail,
                fullName: uName,
                roleCode: uRole,
                campusId: campuses[0].id,
                temporaryPassword: uPass,
              });
              setUEmail('');
              setUName('');
              onNotify('success', `Created user (${uRole})`);
              await load();
            } catch (err) {
              onNotify('error', err instanceof Error ? err.message : 'Failed');
            }
          }}
          style={{ marginBottom: 14 }}
        >
          <div className="form-grid">
            <input type="email" placeholder="Email" value={uEmail} onChange={(e) => setUEmail(e.target.value)} required />
            <input placeholder="Full Name" value={uName} onChange={(e) => setUName(e.target.value)} required />
            <select value={uRole} onChange={(e) => setURole(e.target.value)}>
              {['SCHOOL_ADMIN', 'PRINCIPAL', 'TEACHER', 'ACCOUNTANT', 'LIBRARIAN', 'PARENT', 'STUDENT'].map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
            <input type="password" placeholder="Password" value={uPass} onChange={(e) => setUPass(e.target.value)} required />
          </div>
          <button className="btn btn-primary" type="submit">Create User</button>
        </form>
        <table>
          <thead><tr><th>Name</th><th>Email</th><th>Role(s)</th><th>Status</th></tr></thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td><strong>{u.fullName}</strong></td>
                <td>{u.email}</td>
                <td><span className="badge badge-blue">{u.roles}</span></td>
                <td><span className="badge badge-green">{u.status}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Academic Years, Classes &amp; Subjects</h3>
        <div className="form-grid" style={{ marginBottom: 14 }}>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!campuses[0]) return;
              await api.createAcademicYear(campuses[0].id, yrName, '2027-08-15', '2028-06-15');
              onNotify('success', `Created Academic Year ${yrName}`);
              await onRefreshCore();
            }}
          >
            <input placeholder="Year Name" value={yrName} onChange={(e) => setYrName(e.target.value)} required style={{ marginBottom: 6 }} />
            <button className="btn btn-sm" type="submit">Add Academic Year</button>
          </form>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!years[0] || !grades[0]) return;
              await api.createSection(years[0].id, grades[0].id, secName, 35);
              setSecName('');
              onNotify('success', 'Class / Section created');
              await onRefreshCore();
            }}
          >
            <input placeholder="Class / Section (e.g. 10-B)" value={secName} onChange={(e) => setSecName(e.target.value)} required style={{ marginBottom: 6 }} />
            <button className="btn btn-sm" type="submit">Add Class Section</button>
          </form>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await api.createSubject(subCode, subName);
              setSubCode('');
              setSubName('');
              onNotify('success', 'Subject created');
              await load();
            }}
          >
            <input placeholder="Subject Code (e.g. ENG10)" value={subCode} onChange={(e) => setSubCode(e.target.value)} required style={{ marginBottom: 6 }} />
            <input placeholder="Subject Name" value={subName} onChange={(e) => setSubName(e.target.value)} required style={{ marginBottom: 6 }} />
            <button className="btn btn-sm" type="submit">Add Subject</button>
          </form>
        </div>

        <table>
          <thead><tr><th>Academic Year</th><th>Dates</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>
            {years.map((y) => (
              <tr key={y.id}>
                <td><strong>{y.name}</strong></td>
                <td>{y.startDate} → {y.endDate}</td>
                <td><span className={`badge ${y.status === 'ACTIVE' ? 'badge-green' : ''}`}>{y.status}</span></td>
                <td>
                  {y.status !== 'ACTIVE' && (
                    <button className="btn btn-sm" onClick={async () => { await api.activateAcademicYear(y.id); await onRefreshCore(); }}>
                      Activate
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div style={{ marginTop: 14, fontSize: '0.85rem', color: 'var(--muted)' }}>
          Classes: {sections.map((s) => s.name).join(', ')} · Subjects: {subjects.map((s) => `${s.code} (${s.name})`).join(', ')} · Teacher Allocations: {allocations.length}
        </div>
      </div>
    </>
  );
}

export function PrincipalReportsApprovalsPanel({
  terms,
  onNotify,
  onRefreshCore,
}: {
  terms: TermDto[];
  onNotify: (type: 'success' | 'error', text: string) => void;
  onRefreshCore: () => Promise<void>;
}) {
  const [summary, setSummary] = useState<SchoolSummaryReportDto | null>(null);
  const [leaves, setLeaves] = useState<LeaveRequestDto[]>([]);
  const [allocations, setAllocations] = useState<AllocationDto[]>([]);

  async function load() {
    const [sum, lv, al] = await Promise.all([
      api.getSchoolSummary(),
      api.listLeaveRequests(),
      api.listAllocations(),
    ]);
    setSummary(sum);
    setLeaves(lv);
    setAllocations(al);
  }

  useEffect(() => {
    void load().catch((e) => onNotify('error', e.message));
  }, []);

  return (
    <>
      {summary && (
        <div className="kpi-grid">
          <div className="kpi-card"><div className="kpi-label">Active Students</div><div className="kpi-value">{summary.totalStudents}</div></div>
          <div className="kpi-card"><div className="kpi-label">Teachers</div><div className="kpi-value">{summary.totalTeachers}</div></div>
          <div className="kpi-card"><div className="kpi-label">Overall Attendance</div><div className="kpi-value">{summary.overallAttendancePct}%</div></div>
          <div className="kpi-card"><div className="kpi-label">Average Assessment Score</div><div className="kpi-value">{summary.overallMarksPct}%</div></div>
        </div>
      )}

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Leave Approvals</h3>
        <table>
          <thead><tr><th>Student</th><th>Dates</th><th>Reason</th><th>Status</th><th>Decision</th></tr></thead>
          <tbody>
            {leaves.map((lv) => (
              <tr key={lv.id}>
                <td><strong>{lv.studentName}</strong></td>
                <td>{lv.startDate} → {lv.endDate}</td>
                <td>{lv.reason}</td>
                <td><span className={`badge ${lv.status === 'APPROVED' ? 'badge-green' : lv.status === 'REJECTED' ? 'badge-red' : 'badge-amber'}`}>{lv.status}</span></td>
                <td style={{ display: 'flex', gap: 6 }}>
                  {lv.status === 'PENDING' && (
                    <>
                      <button className="btn btn-sm btn-primary" onClick={async () => { await api.decideLeaveRequest(lv.id, 'APPROVED'); onNotify('success', 'Leave approved'); await load(); }}>Approve</button>
                      <button className="btn btn-sm" onClick={async () => { await api.decideLeaveRequest(lv.id, 'REJECTED'); onNotify('success', 'Leave rejected'); await load(); }}>Reject</button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Term Academic Lock &amp; Teacher Allocations</h3>
        <table style={{ marginBottom: 14 }}>
          <thead><tr><th>Term</th><th>Dates</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>
            {terms.map((t) => (
              <tr key={t.id}>
                <td><strong>{t.name}</strong></td>
                <td>{t.startDate} → {t.endDate}</td>
                <td><span className={`badge ${t.isLocked ? 'badge-red' : 'badge-green'}`}>{t.isLocked ? 'LOCKED' : 'OPEN'}</span></td>
                <td>
                  <button className="btn btn-sm" onClick={async () => { await api.toggleTermLock(t.id, !t.isLocked); onNotify('success', 'Term lock updated'); await onRefreshCore(); }}>
                    {t.isLocked ? 'Unlock Term' : 'Lock Term'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <table>
          <thead><tr><th>Section</th><th>Subject</th><th>Assigned Teacher</th></tr></thead>
          <tbody>
            {allocations.map((a) => (
              <tr key={a.id}><td>{a.sectionName}</td><td>{a.subjectName}</td><td><strong>{a.teacherName}</strong></td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export function TimetableHomeworkPanel({
  me,
  onNotify,
}: {
  me: MeResponse;
  onNotify: (type: 'success' | 'error', text: string) => void;
}) {
  const [slots, setSlots] = useState<TimetableSlotDto[]>([]);
  const [homeworks, setHomeworks] = useState<HomeworkDto[]>([]);
  const [allocations, setAllocations] = useState<AllocationDto[]>([]);
  const [performance, setPerformance] = useState<StudentPerformanceDto[]>([]);
  const [allocId, setAllocId] = useState('');
  const [hwTitle, setHwTitle] = useState('');
  const [hwDesc, setHwDesc] = useState('');
  const [hwDue, setHwDue] = useState('2026-12-20');

  const canWriteHw = me.permissions.includes('HOMEWORK_WRITE');
  const canPerf = me.permissions.includes('GRADEBOOK_WRITE') || me.permissions.includes('SCHOOL_REPORTS_READ');

  async function load() {
    const [tt, hw, al] = await Promise.all([
      me.permissions.includes('TIMETABLE_READ') ? api.listTimetable() : Promise.resolve([]),
      me.permissions.includes('HOMEWORK_READ') ? api.listHomework() : Promise.resolve([]),
      api.listAllocations(),
    ]);
    setSlots(tt);
    setHomeworks(hw);
    setAllocations(al);
    if (al.length > 0 && !allocId) setAllocId(al[0].id);
    if (canPerf) {
      setPerformance(await api.getStudentPerformance());
    }
  }

  useEffect(() => {
    void load().catch((e) => onNotify('error', e.message));
  }, []);

  return (
    <>
      <div className="card">
        <h3 style={{ marginTop: 0 }}>Class Timetable</h3>
        <table>
          <thead><tr><th>Day</th><th>Period</th><th>Time</th><th>Section</th><th>Subject</th><th>Teacher</th><th>Room</th></tr></thead>
          <tbody>
            {slots.map((s) => (
              <tr key={s.id}>
                <td><strong>{s.dayOfWeek}</strong></td>
                <td>#{s.periodNo}</td>
                <td>{s.startTime} – {s.endTime}</td>
                <td>{s.sectionName}</td>
                <td>{s.subjectName}</td>
                <td>{s.teacherName}</td>
                <td>{s.room ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {canWriteHw && allocations.length > 0 && (
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Assign Homework</h3>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await api.createHomework(allocId, hwTitle, hwDesc, hwDue);
                setHwTitle('');
                setHwDesc('');
                onNotify('success', 'Homework assigned');
                setHomeworks(await api.listHomework());
              } catch (err) {
                onNotify('error', err instanceof Error ? err.message : 'Failed');
              }
            }}
          >
            <div className="form-grid">
              <select value={allocId} onChange={(e) => setAllocId(e.target.value)}>
                {allocations.map((a) => <option key={a.id} value={a.id}>{a.sectionName} · {a.subjectName}</option>)}
              </select>
              <input placeholder="Homework Title" value={hwTitle} onChange={(e) => setHwTitle(e.target.value)} required />
              <input type="date" value={hwDue} onChange={(e) => setHwDue(e.target.value)} required />
            </div>
            <textarea rows={2} placeholder="Instructions..." value={hwDesc} onChange={(e) => setHwDesc(e.target.value)} required style={{ marginBottom: 10 }} />
            <button className="btn btn-primary" type="submit">Assign Homework</button>
          </form>
        </div>
      )}

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Homework Assignments</h3>
        <table>
          <thead><tr><th>Class</th><th>Subject</th><th>Title</th><th>Instructions</th><th>Due Date</th><th>Teacher</th></tr></thead>
          <tbody>
            {homeworks.map((h) => (
              <tr key={h.id}>
                <td>{h.sectionName}</td>
                <td>{h.subjectName}</td>
                <td><strong>{h.title}</strong></td>
                <td>{h.description}</td>
                <td>{h.dueDate}</td>
                <td>{h.assignedBy}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {canPerf && (
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Student Performance Summary</h3>
          <table>
            <thead><tr><th>Admission #</th><th>Student</th><th>Section</th><th>Attendance %</th><th>Avg Marks %</th></tr></thead>
            <tbody>
              {performance.map((p) => (
                <tr key={p.enrollmentId}>
                  <td>{p.admissionNo}</td>
                  <td><strong>{p.studentName}</strong></td>
                  <td>{p.sectionName}</td>
                  <td><span className="badge badge-blue">{p.attendancePct}%</span></td>
                  <td><span className="badge badge-green">{p.avgScorePct}%</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
