import { useEffect, useState } from 'react';
import { httpRequest } from '../../services/api';
import type { AppTab } from '../../types/common';
import { ROLE_ICONS } from '../../utils/constants';
import { Badge } from '../common/Badge';

interface HeaderProps {
  activeTab: AppTab;
  tenantName: string;
  userId: string;
  roles: string[];
  hasRole: (role: string) => boolean;
  onSelectTab: (tab: AppTab) => void;
}

interface HeaderNotificationSummary {
  unlinkedStudentsCount: number;
  overdueFeeBillsCount: number;
  overdueLibraryLoansCount: number;
  lowAttendanceAlert: boolean;
  attendancePct: number | null;
  pendingLeaveRequestsCount: number;
  upcomingEventsCount: number;
}

const TAB_META: Record<AppTab, { title: string; icon: string }> = {
  dashboard: { title: 'Home & Roles', icon: 'bi-house-door-fill' },
  platform: { title: 'Schools & Admins', icon: 'bi-building-gear' },
  school_users: { title: 'School Users & Roles', icon: 'bi-people-fill' },
  classes: { title: 'Classes & Class Teachers', icon: 'bi-easel2-fill' },
  enrollments: { title: 'Students & Parent Links', icon: 'bi-mortarboard-fill' },
  timetable: { title: 'Class Timetable', icon: 'bi-calendar-week-fill' },
  attendance: { title: 'Attendance Tracking', icon: 'bi-calendar2-check-fill' },
  leaves: { title: 'Student Leave Requests', icon: 'bi-envelope-paper-fill' },
  exams: { title: 'Exams, Marks & Report Cards', icon: 'bi-award-fill' },
  papers: { title: 'Question Papers & Quizzes', icon: 'bi-file-earmark-text-fill' },
  assignments: { title: 'Homework & Assignments', icon: 'bi-journal-text' },
  remarks: { title: 'Parent–Teacher Student Remarks', icon: 'bi-chat-square-text-fill' },
  fees: { title: 'Fee Ledger (INR)', icon: 'bi-currency-rupee' },
  library: { title: 'Library Catalog & Loans', icon: 'bi-book-fill' },
  catalog: { title: 'Subjects & Fee Heads Catalog', icon: 'bi-tags-fill' },
  calendar: { title: 'Academic Calendar & Holidays', icon: 'bi-calendar-event-fill' },
  notices: { title: 'School Notice Board', icon: 'bi-megaphone-fill' },
  tickets: { title: 'School Helpdesk Tickets', icon: 'bi-life-preserver' },
  assistant: { title: 'VidyaSetu AI Assistant', icon: 'bi-stars' },
  audit: { title: 'Activity & Audit Log', icon: 'bi-clock-history' },
};

export function Header({ activeTab, tenantName, userId, roles, hasRole, onSelectTab }: HeaderProps) {
  const meta = TAB_META[activeTab];
  const [theme, setTheme] = useState<'light' | 'dark'>(() =>
    document.documentElement.getAttribute('data-bs-theme') === 'dark' ? 'dark' : 'light',
  );
  const [summary, setSummary] = useState<HeaderNotificationSummary | null>(null);
  const [quickOpen, setQuickOpen] = useState(false);
  const [quickQuery, setQuickQuery] = useState('');

  const isSuperAdmin = hasRole('SUPER_ADMIN');
  const isAcademicMember =
    hasRole('SCHOOL_ADMIN') ||
    hasRole('PRINCIPAL') ||
    hasRole('TEACHER') ||
    hasRole('PARENT') ||
    hasRole('STUDENT');
  const isLeader = hasRole('SCHOOL_ADMIN') || hasRole('PRINCIPAL');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setQuickOpen((prev) => !prev);
        setQuickQuery('');
      } else if (e.key === 'Escape') {
        setQuickOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!userId || isSuperAdmin) {
      setSummary(null);
      return;
    }
    let active = true;
    httpRequest<HeaderNotificationSummary>('/api/v1/school/dashboard-summary')
      .then((data) => {
        if (active) setSummary(data);
      })
      .catch(() => {
        // Ignore silent bell polling failures
      });
    return () => {
      active = false;
    };
  }, [userId, isSuperAdmin, activeTab]);

  function toggleTheme() {
    const next = theme === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-bs-theme', next);
    localStorage.setItem('sms_theme', next);
    setTheme(next);
  }

  const permittedTabs: { tab: AppTab; title: string; icon: string }[] = (
    [
      { tab: 'dashboard', show: true },
      { tab: 'platform', show: isSuperAdmin },
      { tab: 'school_users', show: hasRole('SCHOOL_ADMIN') },
      { tab: 'classes', show: isLeader || hasRole('TEACHER') },
      { tab: 'enrollments', show: isAcademicMember },
      { tab: 'timetable', show: isAcademicMember },
      { tab: 'attendance', show: isAcademicMember },
      { tab: 'leaves', show: isAcademicMember },
      { tab: 'exams', show: isAcademicMember },
      { tab: 'papers', show: isAcademicMember },
      { tab: 'assignments', show: isAcademicMember },
      { tab: 'remarks', show: isAcademicMember },
      { tab: 'fees', show: hasRole('ACCOUNTANT') || isLeader || hasRole('PARENT') || hasRole('STUDENT') },
      { tab: 'library', show: !isSuperAdmin },
      { tab: 'catalog', show: !isSuperAdmin },
      { tab: 'calendar', show: !isSuperAdmin },
      { tab: 'notices', show: !isSuperAdmin },
      { tab: 'tickets', show: !isSuperAdmin },
      { tab: 'assistant', show: !isSuperAdmin },
      { tab: 'audit', show: isSuperAdmin || isLeader },
    ] as { tab: AppTab; show: boolean }[]
  )
    .filter((item) => item.show)
    .map((item) => ({ tab: item.tab, ...TAB_META[item.tab] }));

  const q = quickQuery.trim().toLowerCase();
  const matchingTabs = permittedTabs.filter(
    (item) => !q || item.title.toLowerCase().includes(q) || item.tab.toLowerCase().includes(q),
  );

  const notifications: { label: string; tab: AppTab; tone: string }[] = [];
  if (summary) {
    if (summary.overdueFeeBillsCount > 0) {
      notifications.push({
        label: `${summary.overdueFeeBillsCount} overdue fee bill(s)`,
        tab: 'fees',
        tone: 'text-danger',
      });
    }
    if (summary.overdueLibraryLoansCount > 0) {
      notifications.push({
        label: `${summary.overdueLibraryLoansCount} overdue library loan(s)`,
        tab: 'library',
        tone: 'text-danger',
      });
    }
    if (summary.pendingLeaveRequestsCount > 0) {
      notifications.push({
        label: `${summary.pendingLeaveRequestsCount} pending leave request(s)`,
        tab: 'leaves',
        tone: 'text-warning-emphasis',
      });
    }
    if (summary.lowAttendanceAlert && summary.attendancePct !== null) {
      notifications.push({
        label: `Low attendance warning (${summary.attendancePct}%)`,
        tab: 'attendance',
        tone: 'text-danger',
      });
    }
    if (isLeader && summary.unlinkedStudentsCount > 0) {
      notifications.push({
        label: `${summary.unlinkedStudentsCount} student(s) missing parent link`,
        tab: 'enrollments',
        tone: 'text-warning-emphasis',
      });
    }
    if (summary.upcomingEventsCount > 0) {
      notifications.push({
        label: `${summary.upcomingEventsCount} upcoming calendar event(s)`,
        tab: 'calendar',
        tone: 'text-primary',
      });
    }
  }

  return (
    <>
      <header className="bg-body border-bottom sticky-top px-3 px-md-4 py-3">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2">
          <div className="d-flex align-items-center gap-3">
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm d-lg-none"
              data-bs-toggle="offcanvas"
              data-bs-target="#mobileSidebar"
              aria-controls="mobileSidebar"
              aria-label="Open navigation menu"
            >
              <i className="bi bi-list fs-5" />
            </button>
            <div>
              <h2 className="h5 mb-0 fw-bold d-flex align-items-center gap-2">
                <i className={`bi ${meta.icon} text-primary`} />
                <span>{meta.title}</span>
              </h2>
              <small className="text-body-secondary">
                <i className="bi bi-building me-1" />
                {tenantName}
              </small>
            </div>
          </div>
          <div className="d-flex flex-wrap align-items-center gap-2">
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary d-inline-flex align-items-center gap-1"
              onClick={() => {
                setQuickQuery('');
                setQuickOpen(true);
              }}
              title="Quick Navigation (Ctrl+K / Cmd+K)"
            >
              <i className="bi bi-search" />
              <span className="d-none d-md-inline">Quick Jump (Ctrl+K)</span>
            </button>

            {!isSuperAdmin && (
              <div className="dropdown">
                <button
                  type="button"
                  className="btn btn-sm btn-outline-secondary dropdown-toggle d-inline-flex align-items-center gap-1"
                  data-bs-toggle="dropdown"
                  aria-expanded="false"
                  title="School Alerts & Reminders"
                >
                  <i className="bi bi-bell-fill" />
                  {notifications.length > 0 && (
                    <span className="badge rounded-pill text-bg-danger">{notifications.length}</span>
                  )}
                </button>
                <ul className="dropdown-menu dropdown-menu-end shadow-sm">
                  <li className="dropdown-header fw-semibold">Alerts &amp; Reminders</li>
                  {notifications.length === 0 ? (
                    <li>
                      <span className="dropdown-item-text text-muted small">All caught up! No urgent alerts.</span>
                    </li>
                  ) : (
                    notifications.map((note, idx) => (
                      <li key={idx}>
                        <button
                          type="button"
                          className={`dropdown-item small ${note.tone}`}
                          onClick={() => onSelectTab(note.tab)}
                        >
                          <i className="bi bi-arrow-right-short me-1" />
                          {note.label}
                        </button>
                      </li>
                    ))
                  )}
                </ul>
              </div>
            )}

            <button
              type="button"
              className="btn btn-sm btn-outline-secondary d-inline-flex align-items-center gap-1"
              onClick={toggleTheme}
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              <i className={`bi ${theme === 'dark' ? 'bi-sun-fill' : 'bi-moon-stars-fill'}`} />
              <span className="d-none d-sm-inline">{theme === 'dark' ? 'Light' : 'Dark'}</span>
            </button>

            {roles.map((r) => (
              <Badge key={r} tone="blue">
                <i className={`bi ${ROLE_ICONS[r] ?? 'bi-person-badge'} me-1`} />
                {r.replace('_', ' ')}
              </Badge>
            ))}
          </div>
        </div>
      </header>

      {quickOpen && (
        <div className="modal d-block bg-dark bg-opacity-50" tabIndex={-1} role="dialog" aria-modal="true">
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content shadow">
              <div className="modal-header">
                <h5 className="modal-title fw-semibold">
                  <i className="bi bi-lightning-charge-fill text-primary me-2" />
                  Quick Jump
                </h5>
                <button type="button" className="btn-close" onClick={() => setQuickOpen(false)} />
              </div>
              <div className="modal-body">
                <input
                  type="search"
                  className="form-control mb-3"
                  placeholder="Type a module name (e.g. Fees, Leave, Report Card)..."
                  value={quickQuery}
                  onChange={(e) => setQuickQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && matchingTabs.length > 0) {
                      onSelectTab(matchingTabs[0].tab);
                      setQuickOpen(false);
                    }
                  }}
                  autoFocus
                />
                {matchingTabs.length === 0 ? (
                  <p className="text-muted small mb-0">No permitted modules match &ldquo;{quickQuery}&rdquo;.</p>
                ) : (
                  <div className="list-group">
                    {matchingTabs.map((item) => (
                      <button
                        key={item.tab}
                        type="button"
                        className={`list-group-item list-group-item-action d-flex align-items-center justify-content-between ${
                          item.tab === activeTab ? 'active' : ''
                        }`}
                        onClick={() => {
                          onSelectTab(item.tab);
                          setQuickOpen(false);
                        }}
                      >
                        <span>
                          <i className={`bi ${item.icon} me-2`} />
                          {item.title}
                        </span>
                        <span className="small opacity-75">#{item.tab}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
