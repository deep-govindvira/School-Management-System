import type { MeResponse } from '../../features/auth/types';
import type { AppTab } from '../../types/common';

interface SidebarProps {
  me: MeResponse;
  activeTab: AppTab;
  hasPerm: (perm: string) => boolean;
  onSelectTab: (tab: AppTab) => void;
  onLogout: () => void;
}

function SidebarContent({
  me,
  activeTab,
  hasPerm,
  onSelectTab,
  onLogout,
  dismissOnClick,
}: SidebarProps & { dismissOnClick?: boolean }) {
  const dismissAttrs = dismissOnClick ? { 'data-bs-dismiss': 'offcanvas' as const } : {};

  const navItems: { tab: AppTab; label: string; icon: string; show: boolean }[] = [
    { tab: 'dashboard', label: 'Home', icon: 'bi-house', show: true },
    { tab: 'platform', label: 'Schools & Plans', icon: 'bi-building', show: hasPerm('PLATFORM_ADMIN') },
    { tab: 'school_setup', label: 'School Settings', icon: 'bi-gear', show: hasPerm('SCHOOL_SETUP_MANAGE') },
    {
      tab: 'principal',
      label: 'Approvals & Reports',
      icon: 'bi-clipboard-check',
      show: hasPerm('APPROVALS_MANAGE') || hasPerm('SCHOOL_REPORTS_READ'),
    },
    { tab: 'directory', label: 'Students', icon: 'bi-people', show: hasPerm('STUDENT_READ') },
    {
      tab: 'timetable',
      label: 'Timetable & Homework',
      icon: 'bi-clock',
      show: hasPerm('TIMETABLE_READ') || hasPerm('HOMEWORK_READ'),
    },
    { tab: 'attendance', label: 'Attendance', icon: 'bi-calendar-check', show: hasPerm('ATTENDANCE_READ') },
    { tab: 'gradebook', label: 'Marks & Report Cards', icon: 'bi-book', show: hasPerm('GRADEBOOK_READ') },
    {
      tab: 'billing',
      label: 'Fees & Accounts',
      icon: 'bi-credit-card',
      show: hasPerm('BILLING_MANAGE') || hasPerm('BILLING_PAY') || hasPerm('FINANCIAL_REPORTS_READ'),
    },
    { tab: 'library', label: 'Library', icon: 'bi-journal-bookmark', show: hasPerm('LIBRARY_READ') },
    { tab: 'comms', label: 'Notices', icon: 'bi-bell', show: true },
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
            <small className="text-white-50 d-block text-truncate">
              Academic Portal
            </small>
          </div>
        </div>
        {dismissOnClick && (
          <button
            type="button"
            className="btn-close btn-close-white d-lg-none"
            data-bs-dismiss="offcanvas"
            aria-label="Close"
          />
        )}
      </div>

      <nav className="nav nav-pills flex-column gap-1 mb-auto">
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
          <div className="fw-semibold small text-white text-truncate">{me.fullName}</div>
          <div className="small text-white-50 text-truncate">
            {me.roles.map((r) => r.replace('_', ' ')).join(', ')}
          </div>
        </div>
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
