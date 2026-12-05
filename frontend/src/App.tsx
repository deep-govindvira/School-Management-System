import { useEffect, useState } from 'react';
import {
  Bell,
  BookMarked,
  BookOpen,
  Building2,
  CalendarCheck,
  ClipboardCheck,
  Clock,
  CreditCard,
  FileText,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Settings,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { api, loadSession, saveSession, type AuthSession } from './api/client';
import {
  PlatformPanel,
  PrincipalReportsApprovalsPanel,
  SchoolSetupPanel,
  TimetableHomeworkPanel,
} from './components/RolePanels';
import { LoginPage } from './pages/LoginPage';
import type {
  AcademicYearDto,
  AnnouncementDto,
  AssessmentDto,
  AttendanceRecordView,
  AuditLogDto,
  BookDto,
  ExpenseDto,
  FeeStructureDto,
  FinancialReportDto,
  GradeLevelDto,
  InvoiceDto,
  LedgerEntryDto,
  LoanDto,
  MeResponse,
  MyAttendanceDto,
  NotificationDeliveryDto,
  ReportCardDto,
  ScoreRowDto,
  SectionDto,
  StudentRowDto,
  StudentScoreDetailDto,
  TermDto,
} from './types';

type Tab =
  | 'dashboard'
  | 'platform'
  | 'school_setup'
  | 'principal'
  | 'directory'
  | 'timetable'
  | 'attendance'
  | 'gradebook'
  | 'billing'
  | 'library'
  | 'comms';

function formatDetailKey(key: string): string {
  return key
    .replace(/([A-Z])/g, ' $1')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();
}

function formatAuditDetails(raw: string | null): { label: string; value: string }[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return Object.entries(parsed as Record<string, unknown>)
        .filter(([, v]) => v !== null && v !== undefined && String(v) !== '')
        .map(([k, v]) => ({
          label: formatDetailKey(k),
          value: typeof v === 'boolean' ? (v ? 'Yes' : 'No') : String(v),
        }));
    }
    return [{ label: 'Info', value: String(parsed) }];
  } catch {
    return [{ label: 'Info', value: raw }];
  }
}

export default function App() {
  const [session, setSession] = useState<AuthSession | null>(() => loadSession());
  const [me, setMe] = useState<MeResponse | null>(null);
  const [tab, setTab] = useState<Tab>('dashboard');
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [years, setYears] = useState<AcademicYearDto[]>([]);
  const [terms, setTerms] = useState<TermDto[]>([]);
  const [grades, setGrades] = useState<GradeLevelDto[]>([]);
  const [sections, setSections] = useState<SectionDto[]>([]);
  const [students, setStudents] = useState<StudentRowDto[]>([]);

  const [selectedSectionId, setSelectedSectionId] = useState('');
  const [attendanceDate, setAttendanceDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [attendanceRows, setAttendanceRows] = useState<AttendanceRecordView[]>([]);
  const [myAttendance, setMyAttendance] = useState<MyAttendanceDto[]>([]);

  const [assessments, setAssessments] = useState<AssessmentDto[]>([]);
  const [selectedAssessmentId, setSelectedAssessmentId] = useState('');
  const [scores, setScores] = useState<ScoreRowDto[]>([]);
  const [myScores, setMyScores] = useState<StudentScoreDetailDto[]>([]);
  const [reportCards, setReportCards] = useState<ReportCardDto[]>([]);

  const [feeStructures, setFeeStructures] = useState<FeeStructureDto[]>([]);
  const [invoices, setInvoices] = useState<InvoiceDto[]>([]);
  const [ledger, setLedger] = useState<LedgerEntryDto[]>([]);
  const [expenses, setExpenses] = useState<ExpenseDto[]>([]);
  const [financialReport, setFinancialReport] = useState<FinancialReportDto | null>(null);
  const [expCategory, setExpCategory] = useState('UTILITIES');
  const [expDesc, setExpDesc] = useState('');
  const [expAmountUsd, setExpAmountUsd] = useState('150');
  const [expDate, setExpDate] = useState(() => new Date().toISOString().slice(0, 10));

  const [announcements, setAnnouncements] = useState<AnnouncementDto[]>([]);
  const [deliveries, setDeliveries] = useState<NotificationDeliveryDto[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogDto[]>([]);
  const [books, setBooks] = useState<BookDto[]>([]);
  const [loans, setLoans] = useState<LoanDto[]>([]);

  // Library forms
  const [bookIsbn, setBookIsbn] = useState('');
  const [bookTitle, setBookTitle] = useState('');
  const [bookAuthor, setBookAuthor] = useState('');
  const [bookCopies, setBookCopies] = useState(3);
  const [issueBookId, setIssueBookId] = useState('');
  const [issueStudentId, setIssueStudentId] = useState('');

  // Enroll Student Form State
  const [newAdmNo, setNewAdmNo] = useState('');
  const [newFirst, setNewFirst] = useState('');
  const [newLast, setNewLast] = useState('');
  const [newDob, setNewDob] = useState('2011-05-15');
  const [newGuardianEmail, setNewGuardianEmail] = useState('');
  const [photoFile, setPhotoFile] = useState<File | null>(null);

  // Announcement Form State
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');

  const hasPerm = (perm: string) => me?.permissions.includes(perm) ?? false;

  async function loadCore() {
    try {
      const profile = await api.me();
      setMe(profile);
      const canReadStudents = profile.permissions.includes('STUDENT_READ');
      const [yrs, tms, grds, secs, studs] = await Promise.all([
        api.listAcademicYears(),
        api.listTerms(),
        api.listGrades(),
        api.listSections(),
        canReadStudents ? api.listStudents() : Promise.resolve([]),
      ]);
      setYears(yrs);
      setTerms(tms);
      setGrades(grds);
      setSections(secs);
      setStudents(studs);
      if (secs.length > 0 && !selectedSectionId) {
        setSelectedSectionId(secs[0].id);
      }
      if (studs.length > 0 && !issueStudentId) {
        setIssueStudentId(studs[0].id);
      }
    } catch (err) {
      setBanner({ type: 'error', text: err instanceof Error ? err.message : 'Failed to load profile' });
    }
  }

  useEffect(() => {
    if (session) {
      void loadCore();
    }
  }, [session]);

  useEffect(() => {
    if (!me) return;
    if (tab === 'attendance') {
      if (hasPerm('ATTENDANCE_MARK') && selectedSectionId) {
        void api.getAttendanceSession(selectedSectionId, attendanceDate).then(setAttendanceRows).catch(showErr);
      }
      if (me.roles.includes('STUDENT') || me.roles.includes('PARENT')) {
        void api.getMyAttendance().then(setMyAttendance).catch(showErr);
      }
    } else if (tab === 'gradebook' && hasPerm('GRADEBOOK_READ')) {
      if (hasPerm('GRADEBOOK_WRITE') || hasPerm('SCHOOL_REPORTS_READ')) {
        void api.listAssessments().then((list) => {
          setAssessments(list);
          if (list.length > 0 && !selectedAssessmentId) {
            setSelectedAssessmentId(list[0].id);
          }
        });
      }
      if (me.roles.includes('STUDENT') || me.roles.includes('PARENT')) {
        void api.getMyScores().then(setMyScores).catch(showErr);
      }
      void api.listReportCards().then(setReportCards);
    } else if (tab === 'billing' && (hasPerm('BILLING_MANAGE') || hasPerm('BILLING_PAY') || hasPerm('FINANCIAL_REPORTS_READ'))) {
      void api.listFeeStructures().then(setFeeStructures);
      void api.listInvoices().then(setInvoices);
      if (hasPerm('BILLING_MANAGE')) {
        void api.listLedger().then(setLedger);
      }
      if (hasPerm('FINANCIAL_REPORTS_READ') || hasPerm('EXPENSES_MANAGE')) {
        void api.listExpenses().then(setExpenses);
      }
      if (hasPerm('FINANCIAL_REPORTS_READ')) {
        void api.getFinancialReport().then(setFinancialReport);
      }
    } else if (tab === 'library' && hasPerm('LIBRARY_READ')) {
      void api.listBooks().then((b) => {
        setBooks(b);
        if (b.length > 0 && !issueBookId) setIssueBookId(b[0].id);
      });
      void api.listLoans().then(setLoans);
    } else if (tab === 'comms') {
      void api.listAnnouncements().then(setAnnouncements);
      void api.listNotifications().then(setDeliveries);
      if (hasPerm('AUDIT_READ')) {
        void api.listAuditLogs().then(setAuditLogs);
      }
    }
  }, [tab, me, selectedSectionId, attendanceDate]);

  useEffect(() => {
    if (tab === 'gradebook' && selectedAssessmentId) {
      void api.getAssessmentScores(selectedAssessmentId).then(setScores).catch(showErr);
    }
  }, [tab, selectedAssessmentId]);

  function showErr(err: unknown) {
    setBanner({ type: 'error', text: err instanceof Error ? err.message : 'Operation failed' });
  }

  function logout() {
    saveSession(null);
    setSession(null);
    setMe(null);
  }

  if (!session) {
    return <LoginPage onSuccess={(s) => setSession(s)} />;
  }

  if (!me) {
    return (
      <div className="login-shell">
        <div className="card">
          {banner?.type === 'error' ? (
            <>
              <div className="alert alert-error">{banner.text}</div>
              <button className="btn" onClick={logout}>Back to Login</button>
            </>
          ) : (
            'Loading tenant workspace...'
          )}
        </div>
      </div>
    );
  }

  async function handleEnrollStudent(e: React.FormEvent) {
    e.preventDefault();
    if (!years[0] || !selectedSectionId) return;
    try {
      let photoS3Key: string | undefined;
      if (photoFile) {
        const presigned = await api.presignUpload('students', photoFile.name, photoFile.type || 'application/octet-stream');
        await fetch(presigned.url, {
          method: 'PUT',
          headers: { 'Content-Type': photoFile.type || 'application/octet-stream' },
          body: photoFile,
        });
        photoS3Key = presigned.objectKey;
      }

      await api.enrollStudent({
        admissionNo: newAdmNo,
        firstName: newFirst,
        lastName: newLast,
        dateOfBirth: newDob,
        academicYearId: years[0].id,
        sectionId: selectedSectionId,
        guardianEmail: newGuardianEmail || undefined,
        photoS3Key,
      });

      setNewAdmNo('');
      setNewFirst('');
      setNewLast('');
      setNewGuardianEmail('');
      setPhotoFile(null);
      setBanner({ type: 'success', text: 'Student enrolled successfully' });
      setStudents(await api.listStudents());
    } catch (err) {
      showErr(err);
    }
  }

  async function handleSaveAttendance() {
    if (!selectedSectionId) return;
    try {
      const entries = attendanceRows.map((r) => ({
        enrollmentId: r.enrollmentId,
        status: r.status === 'UNMARKED' ? 'PRESENT' : r.status,
      }));
      const res = await api.markAttendance(selectedSectionId, attendanceDate, entries);
      setBanner({
        type: 'success',
        text: `Attendance saved (${res.presentCount} present, ${res.absentCount} absent — guardian alerts queued)`,
      });
    } catch (err) {
      showErr(err);
    }
  }

  async function handleSaveScores() {
    if (!selectedAssessmentId) return;
    try {
      const res = await api.saveScoresBulk(
        selectedAssessmentId,
        scores.map((s) => ({
          enrollmentId: s.enrollmentId,
          marksObtained: s.marksObtained,
          isAbsent: s.isAbsent,
          remarks: s.remarks ?? undefined,
        }))
      );
      setBanner({ type: 'success', text: `Saved ${res.savedCount} student scores` });
    } catch (err) {
      showErr(err);
    }
  }

  async function handleGenerateReportCards() {
    if (!terms[0]) return;
    try {
      const res = await api.generateReportCards(terms[0].id);
      setBanner({
        type: 'success',
        text: `Queued ${res.queuedCount} report card PDFs for generation. Refresh shortly to download.`,
      });
      setTimeout(() => void api.listReportCards().then(setReportCards), 2000);
    } catch (err) {
      showErr(err);
    }
  }

  async function handleBatchInvoices(feeStructureId: string) {
    if (!terms[0]) return;
    try {
      const res = await api.batchGenerateInvoices(feeStructureId, terms[0].id, '2026-12-31');
      setBanner({ type: 'success', text: `Generated ${res.generatedCount} invoices` });
      setInvoices(await api.listInvoices());
      if (hasPerm('BILLING_MANAGE')) setLedger(await api.listLedger());
    } catch (err) {
      showErr(err);
    }
  }

  async function handlePayInvoice(inv: InvoiceDto) {
    try {
      const res = await api.checkoutPayment(inv.id, inv.balanceMinor);
      setBanner({ type: 'success', text: `Payment succeeded (${res.gatewayTxId})` });
      setInvoices(await api.listInvoices());
      if (hasPerm('BILLING_MANAGE')) setLedger(await api.listLedger());
    } catch (err) {
      showErr(err);
    }
  }

  async function handlePublishAnnouncement(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api.publishAnnouncement(annTitle, annBody);
      setAnnTitle('');
      setAnnBody('');
      setBanner({ type: 'success', text: 'Announcement published and queued for email delivery' });
      setAnnouncements(await api.listAnnouncements());
      setTimeout(() => void api.listNotifications().then(setDeliveries), 1500);
    } catch (err) {
      showErr(err);
    }
  }

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="brand">
          <h2>{me.tenant.name}</h2>
          <small>Tenant: {me.tenant.slug} · {me.tenant.currency}</small>
        </div>

        <button className={`nav-btn ${tab === 'dashboard' ? 'active' : ''}`} onClick={() => setTab('dashboard')}>
          <LayoutDashboard size={17} /> Dashboard
        </button>
        {hasPerm('PLATFORM_ADMIN') && (
          <button className={`nav-btn ${tab === 'platform' ? 'active' : ''}`} onClick={() => setTab('platform')}>
            <Building2 size={17} /> Platform Control
          </button>
        )}
        {hasPerm('SCHOOL_SETUP_MANAGE') && (
          <button className={`nav-btn ${tab === 'school_setup' ? 'active' : ''}`} onClick={() => setTab('school_setup')}>
            <Settings size={17} /> School Setup
          </button>
        )}
        {(hasPerm('APPROVALS_MANAGE') || hasPerm('SCHOOL_REPORTS_READ')) && (
          <button className={`nav-btn ${tab === 'principal' ? 'active' : ''}`} onClick={() => setTab('principal')}>
            <ClipboardCheck size={17} /> Approvals &amp; Reports
          </button>
        )}
        {hasPerm('STUDENT_READ') && (
          <button className={`nav-btn ${tab === 'directory' ? 'active' : ''}`} onClick={() => setTab('directory')}>
            <Users size={17} /> Students &amp; Directory
          </button>
        )}
        {(hasPerm('TIMETABLE_READ') || hasPerm('HOMEWORK_READ')) && (
          <button className={`nav-btn ${tab === 'timetable' ? 'active' : ''}`} onClick={() => setTab('timetable')}>
            <Clock size={17} /> Timetable &amp; Homework
          </button>
        )}
        {hasPerm('ATTENDANCE_READ') && (
          <button className={`nav-btn ${tab === 'attendance' ? 'active' : ''}`} onClick={() => setTab('attendance')}>
            <CalendarCheck size={17} /> Attendance
          </button>
        )}
        {hasPerm('GRADEBOOK_READ') && (
          <button className={`nav-btn ${tab === 'gradebook' ? 'active' : ''}`} onClick={() => setTab('gradebook')}>
            <BookOpen size={17} /> Marks &amp; Reports
          </button>
        )}
        {(hasPerm('BILLING_MANAGE') || hasPerm('BILLING_PAY') || hasPerm('FINANCIAL_REPORTS_READ')) && (
          <button className={`nav-btn ${tab === 'billing' ? 'active' : ''}`} onClick={() => setTab('billing')}>
            <CreditCard size={17} /> Fees &amp; Finance
          </button>
        )}
        {hasPerm('LIBRARY_READ') && (
          <button className={`nav-btn ${tab === 'library' ? 'active' : ''}`} onClick={() => setTab('library')}>
            <BookMarked size={17} /> Library
          </button>
        )}
        <button className={`nav-btn ${tab === 'comms' ? 'active' : ''}`} onClick={() => setTab('comms')}>
          <Bell size={17} /> Comms &amp; Audit
        </button>

        <div style={{ marginTop: 'auto', paddingTop: 16, borderTop: '1px solid #1e293b' }}>
          <div style={{ fontSize: '0.82rem', marginBottom: 8 }}>
            <div style={{ fontWeight: 600 }}>{me.fullName}</div>
            <div style={{ color: '#94a3b8', fontSize: '0.75rem' }}>{me.roles.join(', ')}</div>
          </div>
          <button className="nav-btn" onClick={logout}>
            <LogOut size={16} /> Sign Out
          </button>
        </div>
      </aside>

      <main className="main">
        <div className="topbar">
          <div>
            <h1 style={{ margin: 0, fontSize: '1.35rem', textTransform: 'capitalize' }}>{tab}</h1>
            <small style={{ color: 'var(--muted)' }}>
              Active Year: {years[0]?.name ?? 'N/A'}
            </small>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            {me.enabledFeatures.map((f) => (
              <span key={f} className="badge badge-blue">{f}</span>
            ))}
          </div>
        </div>

        {banner && (
          <div className={`alert ${banner.type === 'error' ? 'alert-error' : 'alert-success'}`}>
            {banner.text}
          </div>
        )}

        {tab === 'dashboard' && (
          <>
            <div className="kpi-grid">
              <div className="kpi-card">
                <div className="kpi-label">Active Students</div>
                <div className="kpi-value">{me.stats.activeStudents}</div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">Sections</div>
                <div className="kpi-value">{me.stats.sections}</div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">Pending Fees</div>
                <div className="kpi-value">
                  ${(me.stats.pendingFeesMinor / 100).toFixed(2)}
                </div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">Today&apos;s Attendance Sessions</div>
                <div className="kpi-value">{me.stats.todayAttendanceSessions}</div>
              </div>
            </div>

            <div className="card">
              <h3 style={{ marginTop: 0 }}>Academic Sections & Terms</h3>
              <table>
                <thead>
                  <tr><th>Section</th><th>Grade</th><th>Homeroom Teacher</th><th>Capacity</th></tr>
                </thead>
                <tbody>
                  {sections.map((s) => (
                    <tr key={s.id}>
                      <td><strong>{s.name}</strong></td>
                      <td>{s.gradeName}</td>
                      <td>{s.homeroomTeacher ?? 'Unassigned'}</td>
                      <td>{s.capacity}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {tab === 'directory' && (
          <>
            {hasPerm('STUDENT_WRITE') && (
              <div className="card">
                <h3 style={{ marginTop: 0 }}><GraduationCap size={18} style={{ verticalAlign: 'middle' }} /> Enroll New Student</h3>
                <form onSubmit={handleEnrollStudent}>
                  <div className="form-grid">
                    <input placeholder="Admission No (e.g. GW-2026-099)" value={newAdmNo} onChange={(e) => setNewAdmNo(e.target.value)} required />
                    <input placeholder="First Name" value={newFirst} onChange={(e) => setNewFirst(e.target.value)} required />
                    <input placeholder="Last Name" value={newLast} onChange={(e) => setNewLast(e.target.value)} required />
                    <input type="date" value={newDob} onChange={(e) => setNewDob(e.target.value)} required />
                    <select value={selectedSectionId} onChange={(e) => setSelectedSectionId(e.target.value)}>
                      {sections.map((s) => <option key={s.id} value={s.id}>{s.gradeName} — {s.name}</option>)}
                    </select>
                    <input type="email" placeholder="Guardian Email (optional)" value={newGuardianEmail} onChange={(e) => setNewGuardianEmail(e.target.value)} />
                    <input type="file" onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)} title="Optional document upload" />
                  </div>
                  <button className="btn btn-primary" type="submit">Enroll Student</button>
                </form>
              </div>
            )}

            <div className="card">
              <h3 style={{ marginTop: 0 }}>Student Directory ({students.length})</h3>
              <table>
                <thead>
                  <tr><th>Admission #</th><th>Name</th><th>Section</th><th>Roll #</th><th>DOB</th><th>Document</th><th>Status</th></tr>
                </thead>
                <tbody>
                  {students.map((st) => (
                    <tr key={st.id}>
                      <td>{st.admissionNo}</td>
                      <td><strong>{st.firstName} {st.lastName}</strong></td>
                      <td>{st.sectionName ?? '—'}</td>
                      <td>{st.rollNumber ?? '—'}</td>
                      <td>{st.dateOfBirth}</td>
                      <td>
                        {st.photoS3Key ? (
                          <button
                            className="btn btn-sm"
                            onClick={async () => {
                              const d = await api.presignDownload(st.photoS3Key!);
                              window.open(d.url, '_blank');
                            }}
                          >
                            View File
                          </button>
                        ) : '—'}
                      </td>
                      <td><span className="badge badge-green">{st.status}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {tab === 'attendance' && (
          <>
            {hasPerm('ATTENDANCE_MARK') && (
              <div className="card">
                <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 16 }}>
                  <select style={{ maxWidth: 260 }} value={selectedSectionId} onChange={(e) => setSelectedSectionId(e.target.value)}>
                    {sections.map((s) => <option key={s.id} value={s.id}>{s.gradeName} — {s.name}</option>)}
                  </select>
                  <input style={{ maxWidth: 180 }} type="date" value={attendanceDate} onChange={(e) => setAttendanceDate(e.target.value)} />
                  <button className="btn btn-primary" onClick={handleSaveAttendance}>Save Attendance</button>
                </div>

                <table>
                  <thead>
                    <tr><th>Roll #</th><th>Admission #</th><th>Student</th><th>Status</th></tr>
                  </thead>
                  <tbody>
                    {attendanceRows.map((row, idx) => (
                      <tr key={row.enrollmentId}>
                        <td>{row.rollNumber ?? '—'}</td>
                        <td>{row.admissionNo}</td>
                        <td><strong>{row.studentName}</strong></td>
                        <td>
                          <div style={{ display: 'flex', gap: 6 }}>
                            {['PRESENT', 'ABSENT', 'LATE', 'EXCUSED'].map((st) => (
                              <button
                                key={st}
                                type="button"
                                className={`btn btn-sm ${row.status === st ? 'btn-primary' : ''}`}
                                onClick={() => {
                                  const next = [...attendanceRows];
                                  next[idx] = { ...row, status: st };
                                  setAttendanceRows(next);
                                }}
                              >
                                {st}
                              </button>
                            ))}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {(me.roles.includes('STUDENT') || me.roles.includes('PARENT')) && (
              <div className="card">
                <h3 style={{ marginTop: 0 }}>Attendance History</h3>
                <table>
                  <thead><tr><th>Date</th><th>Student</th><th>Section</th><th>Status</th><th>Remarks</th></tr></thead>
                  <tbody>
                    {myAttendance.map((a, idx) => (
                      <tr key={`${a.sessionDate}-${idx}`}>
                        <td>{a.sessionDate}</td>
                        <td><strong>{a.studentName}</strong></td>
                        <td>{a.sectionName}</td>
                        <td><span className={`badge ${a.status === 'ABSENT' ? 'badge-red' : 'badge-green'}`}>{a.status}</span></td>
                        <td>{a.remarks ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        {tab === 'gradebook' && (
          <>
            {(hasPerm('GRADEBOOK_WRITE') || hasPerm('SCHOOL_REPORTS_READ')) && (
              <div className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                  <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                    <select style={{ minWidth: 300 }} value={selectedAssessmentId} onChange={(e) => setSelectedAssessmentId(e.target.value)}>
                      {assessments.map((a) => (
                        <option key={a.id} value={a.id}>{a.sectionName} · {a.subjectName} — {a.title} (Max {a.maxMarks})</option>
                      ))}
                    </select>
                    {hasPerm('GRADEBOOK_WRITE') && (
                      <button className="btn btn-primary" onClick={handleSaveScores}>Save Marks</button>
                    )}
                  </div>
                  {hasPerm('GRADEBOOK_PUBLISH') && (
                    <button className="btn" onClick={handleGenerateReportCards}>
                      <FileText size={16} /> Generate Report Cards
                    </button>
                  )}
                </div>

                <table>
                  <thead>
                    <tr><th>Admission #</th><th>Student</th><th>Marks Obtained</th><th>Absent</th></tr>
                  </thead>
                  <tbody>
                    {scores.map((sc, idx) => (
                      <tr key={sc.enrollmentId}>
                        <td>{sc.admissionNo}</td>
                        <td><strong>{sc.studentName}</strong></td>
                        <td style={{ maxWidth: 140 }}>
                          <input
                            type="number"
                            step="0.5"
                            disabled={!hasPerm('GRADEBOOK_WRITE') || sc.isAbsent}
                            value={sc.marksObtained ?? ''}
                            onChange={(e) => {
                              const next = [...scores];
                              next[idx] = { ...sc, marksObtained: e.target.value === '' ? null : Number(e.target.value) };
                              setScores(next);
                            }}
                          />
                        </td>
                        <td>
                          <input
                            type="checkbox"
                            style={{ width: 'auto' }}
                            disabled={!hasPerm('GRADEBOOK_WRITE')}
                            checked={sc.isAbsent}
                            onChange={(e) => {
                              const next = [...scores];
                              next[idx] = { ...sc, isAbsent: e.target.checked };
                              setScores(next);
                            }}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {(me.roles.includes('STUDENT') || me.roles.includes('PARENT')) && (
              <div className="card">
                <h3 style={{ marginTop: 0 }}>Assessment Marks</h3>
                <table>
                  <thead><tr><th>Student</th><th>Subject</th><th>Assessment</th><th>Type</th><th>Score</th></tr></thead>
                  <tbody>
                    {myScores.map((ms, idx) => (
                      <tr key={idx}>
                        <td><strong>{ms.studentName}</strong></td>
                        <td>{ms.subjectName}</td>
                        <td>{ms.assessmentTitle}</td>
                        <td><span className="badge">{ms.assessmentType}</span></td>
                        <td>{ms.isAbsent ? 'ABSENT' : `${ms.marksObtained ?? '—'} / ${ms.maxMarks}`}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <h3 style={{ margin: 0 }}>Report Cards</h3>
                <button className="btn btn-sm" onClick={() => void api.listReportCards().then(setReportCards)}>Refresh</button>
              </div>
              <table>
                <thead>
                  <tr><th>Student</th><th>Term</th><th>Percentage</th><th>GPA</th><th>Grade</th><th>Status</th><th>PDF</th></tr>
                </thead>
                <tbody>
                  {reportCards.map((rc) => (
                    <tr key={rc.id}>
                      <td><strong>{rc.studentName}</strong></td>
                      <td>{rc.termName}</td>
                      <td>{rc.percentage ?? '—'}%</td>
                      <td>{rc.gpa ?? '—'}</td>
                      <td>{rc.letterGrade ?? '—'}</td>
                      <td><span className={`badge ${rc.status === 'READY' ? 'badge-green' : 'badge-amber'}`}>{rc.status}</span></td>
                      <td>
                        {rc.downloadUrl ? (
                          <a className="btn btn-sm" href={rc.downloadUrl} target="_blank" rel="noreferrer">Download PDF</a>
                        ) : 'Pending'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {tab === 'billing' && (
          <>
            {hasPerm('FINANCIAL_REPORTS_READ') && financialReport && (
              <div className="kpi-grid">
                <div className="kpi-card"><div className="kpi-label">Total Invoiced</div><div className="kpi-value">${(financialReport.totalInvoicedMinor / 100).toFixed(2)}</div></div>
                <div className="kpi-card"><div className="kpi-label">Fee Collected</div><div className="kpi-value">${(financialReport.totalCollectedMinor / 100).toFixed(2)}</div></div>
                <div className="kpi-card"><div className="kpi-label">Pending Receivables</div><div className="kpi-value">${(financialReport.totalPendingMinor / 100).toFixed(2)}</div></div>
                <div className="kpi-card"><div className="kpi-label">Total Expenses</div><div className="kpi-value">${(financialReport.totalExpensesMinor / 100).toFixed(2)}</div></div>
                <div className="kpi-card"><div className="kpi-label">Net Cash Flow</div><div className="kpi-value">${(financialReport.netCashFlowMinor / 100).toFixed(2)}</div></div>
              </div>
            )}

            {hasPerm('EXPENSES_MANAGE') && (
              <div className="card">
                <h3 style={{ marginTop: 0 }}>Record Expense</h3>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    try {
                      await api.createExpense(expCategory, expDesc, Math.round(Number(expAmountUsd) * 100), me.tenant.currency, expDate);
                      setExpDesc('');
                      setBanner({ type: 'success', text: 'Expense recorded' });
                      setExpenses(await api.listExpenses());
                      if (hasPerm('FINANCIAL_REPORTS_READ')) setFinancialReport(await api.getFinancialReport());
                    } catch (err) {
                      showErr(err);
                    }
                  }}
                >
                  <div className="form-grid">
                    <select value={expCategory} onChange={(e) => setExpCategory(e.target.value)}>
                      <option value="UTILITIES">UTILITIES</option>
                      <option value="LAB_SUPPLIES">LAB_SUPPLIES</option>
                      <option value="MAINTENANCE">MAINTENANCE</option>
                      <option value="PAYROLL">PAYROLL</option>
                    </select>
                    <input placeholder="Description" value={expDesc} onChange={(e) => setExpDesc(e.target.value)} required />
                    <input type="number" step="0.01" placeholder="Amount" value={expAmountUsd} onChange={(e) => setExpAmountUsd(e.target.value)} required />
                    <input type="date" value={expDate} onChange={(e) => setExpDate(e.target.value)} required />
                  </div>
                  <button className="btn btn-primary" type="submit">Add Expense</button>
                </form>
              </div>
            )}

            {hasPerm('FINANCIAL_REPORTS_READ') && expenses.length > 0 && (
              <div className="card">
                <h3 style={{ marginTop: 0 }}>School Expenses</h3>
                <table>
                  <thead><tr><th>Date</th><th>Category</th><th>Description</th><th>Amount</th><th>Recorded By</th></tr></thead>
                  <tbody>
                    {expenses.map((ex) => (
                      <tr key={ex.id}>
                        <td>{ex.expenseDate}</td>
                        <td><span className="badge">{ex.category}</span></td>
                        <td>{ex.description}</td>
                        <td>${(ex.amountMinor / 100).toFixed(2)} {ex.currency}</td>
                        <td>{ex.recordedByName}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {hasPerm('BILLING_MANAGE') && (
              <div className="card">
                <h3 style={{ marginTop: 0 }}>Fee Structures</h3>
                <table>
                  <thead>
                    <tr><th>Name</th><th>Grade</th><th>Amount</th><th>Frequency</th><th>Action</th></tr>
                  </thead>
                  <tbody>
                    {feeStructures.map((fs) => (
                      <tr key={fs.id}>
                        <td><strong>{fs.name}</strong></td>
                        <td>{fs.gradeName}</td>
                        <td>${(fs.amountMinor / 100).toFixed(2)} {fs.currency}</td>
                        <td>{fs.frequency}</td>
                        <td>
                          <button className="btn btn-sm btn-primary" onClick={() => void handleBatchInvoices(fs.id)}>
                            Batch Generate Invoices
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="card">
              <h3 style={{ marginTop: 0 }}>Invoices</h3>
              <table>
                <thead>
                  <tr><th>Invoice #</th><th>Student</th><th>Total</th><th>Paid</th><th>Balance</th><th>Due Date</th><th>Status</th><th>Action</th></tr>
                </thead>
                <tbody>
                  {invoices.map((inv) => (
                    <tr key={inv.id}>
                      <td>{inv.invoiceNo}</td>
                      <td><strong>{inv.studentName}</strong></td>
                      <td>${(inv.totalMinor / 100).toFixed(2)}</td>
                      <td>${(inv.paidMinor / 100).toFixed(2)}</td>
                      <td>${(inv.balanceMinor / 100).toFixed(2)}</td>
                      <td>{inv.dueDate}</td>
                      <td><span className={`badge ${inv.status === 'PAID' ? 'badge-green' : 'badge-amber'}`}>{inv.status}</span></td>
                      <td>
                        {inv.balanceMinor > 0 && (
                          <button className="btn btn-sm btn-primary" onClick={() => void handlePayInvoice(inv)}>
                            Pay ${(inv.balanceMinor / 100).toFixed(2)}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {hasPerm('BILLING_MANAGE') && (
              <div className="card">
                <h3 style={{ marginTop: 0 }}>Append-Only Financial Ledger</h3>
                <table>
                  <thead>
                    <tr><th>Invoice #</th><th>Entry Type</th><th>Amount</th><th>Reference</th><th>Posted At</th></tr>
                  </thead>
                  <tbody>
                    {ledger.map((le) => (
                      <tr key={le.id}>
                        <td>{le.invoiceNo}</td>
                        <td><span className="badge">{le.entryType}</span></td>
                        <td>${(le.amountMinor / 100).toFixed(2)}</td>
                        <td>{le.reference ?? '—'}</td>
                        <td>{new Date(le.postedAt).toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        {tab === 'comms' && (
          <>
            {hasPerm('ANNOUNCEMENT_WRITE') && (
              <div className="card">
                <h3 style={{ marginTop: 0 }}>Publish School Announcement</h3>
                <form onSubmit={handlePublishAnnouncement} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <input placeholder="Announcement Title" value={annTitle} onChange={(e) => setAnnTitle(e.target.value)} required />
                  <textarea rows={3} placeholder="Message body..." value={annBody} onChange={(e) => setAnnBody(e.target.value)} required />
                  <div>
                    <button className="btn btn-primary" type="submit">Publish &amp; Send Email Alerts</button>
                  </div>
                </form>
              </div>
            )}

            <div className="card">
              <h3 style={{ marginTop: 0 }}>Announcements</h3>
              {announcements.length === 0 ? (
                <p style={{ color: 'var(--muted)' }}>No announcements yet.</p>
              ) : (
                announcements.map((a) => (
                  <div key={a.id} style={{ padding: '10px 0', borderBottom: '1px solid var(--border)' }}>
                    <strong>{a.title}</strong> <span className="badge">{a.audienceScope}</span>
                    <div style={{ fontSize: '0.88rem', marginTop: 4 }}>{a.body}</div>
                    <small style={{ color: 'var(--muted)' }}>By {a.authorName} · {new Date(a.publishedAt).toLocaleString()}</small>
                  </div>
                ))
              )}
            </div>

            <div className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ marginTop: 0 }}>Email Delivery Log</h3>
                <button className="btn btn-sm" onClick={() => void api.listNotifications().then(setDeliveries)}>Refresh</button>
              </div>
              <table>
                <thead>
                  <tr><th>Recipient</th><th>Subject</th><th>Channel</th><th>Status</th><th>Delivery Ref</th></tr>
                </thead>
                <tbody>
                  {deliveries.map((d) => (
                    <tr key={d.id}>
                      <td>{d.recipientEmail}</td>
                      <td>{d.subject}</td>
                      <td>{d.channel}</td>
                      <td><span className={`badge ${d.status === 'SENT' ? 'badge-green' : 'badge-red'}`}>{d.status}</span></td>
                      <td><small>{d.providerMsgId ?? '—'}</small></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {hasPerm('AUDIT_READ') && (
              <div className="card">
                <h3 style={{ marginTop: 0 }}><ShieldCheck size={17} style={{ verticalAlign: 'middle' }} /> Tenant Audit Trail</h3>
                <table>
                  <thead>
                    <tr><th>Actor</th><th>Action</th><th>Entity</th><th>Details</th><th>Time</th></tr>
                  </thead>
                  <tbody>
                    {auditLogs.map((al) => (
                      <tr key={al.id}>
                        <td>{al.actorEmail}</td>
                        <td><span className="badge badge-blue">{al.action}</span></td>
                        <td>{al.entityType}</td>
                        <td>
                          {(() => {
                            const items = formatAuditDetails(al.detailsJson);
                            if (items.length === 0) return '—';
                            return (
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                                {items.map((item) => (
                                  <span key={item.label} className="badge" style={{ fontWeight: 500 }}>
                                    <strong>{item.label}:</strong> {item.value}
                                  </span>
                                ))}
                              </div>
                            );
                          })()}
                        </td>
                        <td>{new Date(al.createdAt).toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        {tab === 'library' && (
          <>
            {hasPerm('LIBRARY_MANAGE') && (
              <div className="card">
                <h3 style={{ marginTop: 0 }}>Add Book &amp; Issue Loan</h3>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    try {
                      await api.addBook(bookIsbn, bookTitle, bookAuthor, bookCopies);
                      setBookIsbn('');
                      setBookTitle('');
                      setBookAuthor('');
                      setBanner({ type: 'success', text: 'Book added to catalog' });
                      setBooks(await api.listBooks());
                    } catch (err) {
                      showErr(err);
                    }
                  }}
                  style={{ marginBottom: 16 }}
                >
                  <div className="form-grid">
                    <input placeholder="ISBN" value={bookIsbn} onChange={(e) => setBookIsbn(e.target.value)} required />
                    <input placeholder="Title" value={bookTitle} onChange={(e) => setBookTitle(e.target.value)} required />
                    <input placeholder="Author" value={bookAuthor} onChange={(e) => setBookAuthor(e.target.value)} required />
                    <input type="number" min={1} value={bookCopies} onChange={(e) => setBookCopies(Number(e.target.value))} required />
                  </div>
                  <button className="btn btn-primary" type="submit">Add Book</button>
                </form>

                {books.length > 0 && students.length > 0 && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      try {
                        await api.issueBook(issueBookId, issueStudentId, '2026-12-20');
                        setBanner({ type: 'success', text: 'Book issued to student' });
                        const [b, l] = await Promise.all([api.listBooks(), api.listLoans()]);
                        setBooks(b);
                        setLoans(l);
                      } catch (err) {
                        showErr(err);
                      }
                    }}
                  >
                    <div className="form-grid">
                      <select value={issueBookId} onChange={(e) => setIssueBookId(e.target.value)}>
                        {books.map((b) => (
                          <option key={b.id} value={b.id}>{b.title} ({b.availableCopies} avail)</option>
                        ))}
                      </select>
                      <select value={issueStudentId} onChange={(e) => setIssueStudentId(e.target.value)}>
                        {students.map((st) => (
                          <option key={st.id} value={st.id}>{st.firstName} {st.lastName} ({st.admissionNo})</option>
                        ))}
                      </select>
                    </div>
                    <button className="btn" type="submit">Issue Selected Book</button>
                  </form>
                )}
              </div>
            )}

            <div className="card">
              <h3 style={{ marginTop: 0 }}>Library Catalog</h3>
              <table>
                <thead>
                  <tr><th>ISBN</th><th>Title</th><th>Author</th><th>Total</th><th>Available</th></tr>
                </thead>
                <tbody>
                  {books.map((b) => (
                    <tr key={b.id}>
                      <td>{b.isbn}</td>
                      <td><strong>{b.title}</strong></td>
                      <td>{b.author}</td>
                      <td>{b.totalCopies}</td>
                      <td><span className={`badge ${b.availableCopies > 0 ? 'badge-green' : 'badge-red'}`}>{b.availableCopies}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="card">
              <h3 style={{ marginTop: 0 }}>Book Loans &amp; Fines</h3>
              <table>
                <thead>
                  <tr><th>Book</th><th>Student</th><th>Issued</th><th>Due</th><th>Status</th><th>Fine</th><th>Actions</th></tr>
                </thead>
                <tbody>
                  {loans.map((l) => (
                    <tr key={l.id}>
                      <td><strong>{l.bookTitle}</strong></td>
                      <td>{l.studentName}</td>
                      <td>{l.issuedAt}</td>
                      <td>{l.dueDate}</td>
                      <td><span className={`badge ${l.status === 'RETURNED' ? 'badge-green' : 'badge-amber'}`}>{l.status}</span></td>
                      <td>
                        {l.fineMinor > 0 ? (
                          <span className={`badge ${l.finePaid ? 'badge-green' : 'badge-red'}`}>
                            ${(l.fineMinor / 100).toFixed(2)} {l.finePaid ? '(Paid)' : '(Unpaid)'}
                          </span>
                        ) : '$0.00'}
                      </td>
                      <td style={{ display: 'flex', gap: 6 }}>
                        {hasPerm('LIBRARY_MANAGE') && l.status === 'ISSUED' && (
                          <button
                            className="btn btn-sm"
                            onClick={async () => {
                              await api.returnBook(l.id);
                              const [b, ls] = await Promise.all([api.listBooks(), api.listLoans()]);
                              setBooks(b);
                              setLoans(ls);
                            }}
                          >
                            Mark Returned
                          </button>
                        )}
                        {hasPerm('LIBRARY_MANAGE') && l.fineMinor === 0 && (
                          <button
                            className="btn btn-sm"
                            onClick={async () => {
                              await api.assessFine(l.id, 500);
                              setLoans(await api.listLoans());
                            }}
                          >
                            Assess $5 Fine
                          </button>
                        )}
                        {hasPerm('LIBRARY_MANAGE') && l.fineMinor > 0 && !l.finePaid && (
                          <button
                            className="btn btn-sm btn-primary"
                            onClick={async () => {
                              await api.payFine(l.id);
                              setLoans(await api.listLoans());
                            }}
                          >
                            Mark Fine Paid
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {tab === 'platform' && hasPerm('PLATFORM_ADMIN') && (
          <PlatformPanel
            me={me}
            onNotify={(type, text) => setBanner({ type, text })}
            onRefreshCore={loadCore}
          />
        )}

        {tab === 'school_setup' && hasPerm('SCHOOL_SETUP_MANAGE') && (
          <SchoolSetupPanel
            me={me}
            years={years}
            grades={grades}
            sections={sections}
            onNotify={(type, text) => setBanner({ type, text })}
            onRefreshCore={loadCore}
          />
        )}

        {tab === 'principal' && (hasPerm('APPROVALS_MANAGE') || hasPerm('SCHOOL_REPORTS_READ')) && (
          <PrincipalReportsApprovalsPanel
            terms={terms}
            onNotify={(type, text) => setBanner({ type, text })}
            onRefreshCore={loadCore}
          />
        )}

        {tab === 'timetable' && (hasPerm('TIMETABLE_READ') || hasPerm('HOMEWORK_READ')) && (
          <TimetableHomeworkPanel
            me={me}
            onNotify={(type, text) => setBanner({ type, text })}
          />
        )}
      </main>
    </div>
  );
}
