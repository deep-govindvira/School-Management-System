import type { MeResponse } from '../../features/auth/types';
import type { AppTab } from '../../types/common';

interface SidebarProps {
  me: MeResponse;
  activeTab: AppTab;
  hasRole: (role: string) => boolean;
  onSelectTab: (tab: AppTab) => void;
  onEditProfile: () => void;
  onChangePassword: () => void;
  onLogout: () => void;
}

function SidebarContent({
  me,
  activeTab,
  hasRole,
  onSelectTab,
  onEditProfile,
  onChangePassword,
  onLogout,
  dismissOnClick,
}: SidebarProps & { dismissOnClick?: boolean }) {
  const dismissAttrs = dismissOnClick ? { 'data-bs-dismiss': 'offcanvas' as const } : {};

  const isAcademicMember =
    hasRole('SCHOOL_ADMIN') ||
    hasRole('PRINCIPAL') ||
    hasRole('TEACHER') ||
    hasRole('PARENT') ||
    hasRole('STUDENT');

  const navItems: { tab: AppTab; label: string; icon: string; show: boolean }[] = [
    { tab: 'dashboard', label: 'Home & Roles', icon: 'bi-house', show: true },
    { tab: 'platform', label: 'Schools & Admins', icon: 'bi-building-gear', show: hasRole('SUPER_ADMIN') },
    { tab: 'school_users', label: 'School Users', icon: 'bi-people-fill', show: hasRole('SCHOOL_ADMIN') },
    {
      tab: 'classes',
      label: 'Classes & Teachers',
      icon: 'bi-easel2-fill',
      show: hasRole('SCHOOL_ADMIN') || hasRole('PRINCIPAL') || hasRole('TEACHER'),
    },
    { tab: 'enrollments', label: 'Students & Parents', icon: 'bi-mortarboard-fill', show: isAcademicMember },
    { tab: 'timetable', label: 'Class Timetable', icon: 'bi-calendar-week-fill', show: isAcademicMember },
    { tab: 'attendance', label: 'Attendance', icon: 'bi-calendar2-check-fill', show: isAcademicMember },
    { tab: 'leaves', label: 'Leave Requests', icon: 'bi-envelope-paper-fill', show: isAcademicMember },
    { tab: 'exams', label: 'Marks & Report Cards', icon: 'bi-award-fill', show: isAcademicMember },
    { tab: 'papers', label: 'Question Papers', icon: 'bi-file-earmark-text-fill', show: isAcademicMember },
    { tab: 'assignments', label: 'Homework Board', icon: 'bi-journal-text', show: isAcademicMember },
    { tab: 'remarks', label: 'Student Remarks & PTM', icon: 'bi-chat-square-text-fill', show: isAcademicMember },
    {
      tab: 'fees',
      label: 'Fee Ledger',
      icon: 'bi-currency-rupee',
      show:
        hasRole('ACCOUNTANT') ||
        hasRole('SCHOOL_ADMIN') ||
        hasRole('PRINCIPAL') ||
        hasRole('PARENT') ||
        hasRole('STUDENT'),
    },
    { tab: 'library', label: 'School Library', icon: 'bi-book-fill', show: !hasRole('SUPER_ADMIN') },
    { tab: 'catalog', label: 'Subjects & Fee Heads', icon: 'bi-tags-fill', show: !hasRole('SUPER_ADMIN') },
    { tab: 'calendar', label: 'Academic Calendar', icon: 'bi-calendar-event-fill', show: !hasRole('SUPER_ADMIN') },
    { tab: 'notices', label: 'Notice Board', icon: 'bi-megaphone-fill', show: !hasRole('SUPER_ADMIN') },
    { tab: 'tickets', label: 'Helpdesk Tickets', icon: 'bi-life-preserver', show: !hasRole('SUPER_ADMIN') },
    { tab: 'assistant', label: 'AI Assistant', icon: 'bi-stars', show: !hasRole('SUPER_ADMIN') },
    {
      tab: 'audit',
      label: 'Activity Log',
      icon: 'bi-clock-history',
      show: hasRole('SUPER_ADMIN') || hasRole('SCHOOL_ADMIN') || hasRole('PRINCIPAL'),
    },
  ];

  return (
    <div className="d-flex flex-column h-100">
      <div className="d-flex align-items-center justify-content-between gap-2 pb-3 mb-3 border-bottom border-secondary">
        <div className="d-flex align-items-center gap-2 overflow-hidden">
          <span className="badge text-bg-primary p-2 rounded-3">
            <i className="bi bi-mortarboard-fill fs-6" />
          </span>
          <div className="overflow-hidden">
            <div className="fw-bold text-white text-truncate">{me.tenant.name}</div>
            <small className="text-white-50 d-block text-truncate">School Role Portal</small>
          </div>
        </div>
        {dismissOnClick && (
          <button type="button" className="btn-close btn-close-white d-lg-none" data-bs-dismiss="offcanvas" aria-label="Close" />
        )}
      </div>

      <nav className="nav nav-pills flex-column gap-1 flex-grow-1">
        {navItems
          .filter((item) => item.show)
          .map((item) => {
            const isActive = activeTab === item.tab;
            return (
              <button
                key={item.tab}
                type="button"
                className={`nav-link d-flex align-items-center gap-2 text-start ${isActive ? 'active' : 'text-light'}`}
                onClick={() => onSelectTab(item.tab)}
                {...dismissAttrs}
              >
                <i className={`bi ${item.icon}`} />
                <span className="text-truncate">{item.label}</span>
              </button>
            );
          })}
      </nav>

      <div className="pt-3 mt-3 border-top border-secondary">
        <div className="mb-2 px-1">
          <div className="fw-semibold small text-white text-truncate">
            <i className="bi bi-person-circle me-1" />
            {me.fullName}
          </div>
          <div className="small text-white-50 text-truncate">
            <i className="bi bi-shield-check me-1" />
            {me.roles.map((r) => r.replace('_', ' ')).join(', ')}
          </div>
        </div>
        <button
          type="button"
          className="nav-link text-light d-flex align-items-center gap-2 w-100 text-start mb-1"
          onClick={onEditProfile}
          {...dismissAttrs}
        >
          <i className="bi bi-person-lines-fill" />
          <span>Edit Profile</span>
        </button>
        <button
          type="button"
          className="nav-link text-light d-flex align-items-center gap-2 w-100 text-start mb-1"
          onClick={onChangePassword}
          {...dismissAttrs}
        >
          <i className="bi bi-key" />
          <span>Change Password</span>
        </button>
        <button
          type="button"
          className="nav-link text-light d-flex align-items-center gap-2 w-100 text-start"
          onClick={onLogout}
          {...dismissAttrs}
        >
          <i className="bi bi-box-arrow-right" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );
}

export function Sidebar(props: SidebarProps) {
  return (
    <>
      <aside className="col-lg-3 col-xl-2 d-none d-lg-flex flex-column bg-dark text-white p-3 sticky-top vh-100 overflow-y-auto">
        <SidebarContent {...props} />
      </aside>

      <div
        className="offcanvas offcanvas-start text-bg-dark d-lg-none"
        tabIndex={-1}
        id="mobileSidebar"
        aria-labelledby="mobileSidebarLabel"
      >
        <div className="offcanvas-body d-flex flex-column p-3">
          <SidebarContent {...props} dismissOnClick />
        </div>
      </div>
    </>
  );
}
