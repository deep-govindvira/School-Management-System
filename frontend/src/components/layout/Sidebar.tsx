import type { MeResponse } from '../../features/auth/types';
import type { AppTab } from '../../types/common';

interface SidebarProps {
  me: MeResponse;
  activeTab: AppTab;
  hasPerm: (perm: string) => boolean;
  onSelectTab: (tab: AppTab) => void;
  onLogout: () => void;
}

export function Sidebar({ me, activeTab, hasPerm, onSelectTab, onLogout }: SidebarProps) {
  return (
    <aside className="app-sidebar">
      <div className="pb-3 mb-2 border-bottom border-secondary-subtle">
        <h5 className="mb-1 fw-bold text-white">{me.tenant.name}</h5>
        <small className="text-secondary">
          Tenant: {me.tenant.slug} · {me.tenant.currency}
        </small>
      </div>

      <nav className="nav flex-column gap-1">
        <button className={`nav-link ${activeTab === 'dashboard' ? 'active' : ''}`} onClick={() => onSelectTab('dashboard')}>
          <i className="bi bi-speedometer2" /> Dashboard
        </button>
        {hasPerm('PLATFORM_ADMIN') && (
          <button className={`nav-link ${activeTab === 'platform' ? 'active' : ''}`} onClick={() => onSelectTab('platform')}>
            <i className="bi bi-building" /> Platform Control
          </button>
        )}
        {hasPerm('SCHOOL_SETUP_MANAGE') && (
          <button className={`nav-link ${activeTab === 'school_setup' ? 'active' : ''}`} onClick={() => onSelectTab('school_setup')}>
            <i className="bi bi-gear" /> School Setup
          </button>
        )}
        {(hasPerm('APPROVALS_MANAGE') || hasPerm('SCHOOL_REPORTS_READ')) && (
          <button className={`nav-link ${activeTab === 'principal' ? 'active' : ''}`} onClick={() => onSelectTab('principal')}>
            <i className="bi bi-clipboard-check" /> Approvals &amp; Reports
          </button>
        )}
        {hasPerm('STUDENT_READ') && (
          <button className={`nav-link ${activeTab === 'directory' ? 'active' : ''}`} onClick={() => onSelectTab('directory')}>
            <i className="bi bi-people" /> Students &amp; Directory
          </button>
        )}
        {(hasPerm('TIMETABLE_READ') || hasPerm('HOMEWORK_READ')) && (
          <button className={`nav-link ${activeTab === 'timetable' ? 'active' : ''}`} onClick={() => onSelectTab('timetable')}>
            <i className="bi bi-clock" /> Timetable &amp; Homework
          </button>
        )}
        {hasPerm('ATTENDANCE_READ') && (
          <button className={`nav-link ${activeTab === 'attendance' ? 'active' : ''}`} onClick={() => onSelectTab('attendance')}>
            <i className="bi bi-calendar-check" /> Attendance
          </button>
        )}
        {hasPerm('GRADEBOOK_READ') && (
          <button className={`nav-link ${activeTab === 'gradebook' ? 'active' : ''}`} onClick={() => onSelectTab('gradebook')}>
            <i className="bi bi-book" /> Marks &amp; Reports
          </button>
        )}
        {(hasPerm('BILLING_MANAGE') || hasPerm('BILLING_PAY') || hasPerm('FINANCIAL_REPORTS_READ')) && (
          <button className={`nav-link ${activeTab === 'billing' ? 'active' : ''}`} onClick={() => onSelectTab('billing')}>
            <i className="bi bi-credit-card" /> Fees &amp; Finance
          </button>
        )}
        {hasPerm('LIBRARY_READ') && (
          <button className={`nav-link ${activeTab === 'library' ? 'active' : ''}`} onClick={() => onSelectTab('library')}>
            <i className="bi bi-journal-bookmark" /> Library
          </button>
        )}
        <button className={`nav-link ${activeTab === 'comms' ? 'active' : ''}`} onClick={() => onSelectTab('comms')}>
          <i className="bi bi-bell" /> Comms &amp; Audit
        </button>
      </nav>

      <div className="mt-auto pt-3 border-top border-secondary-subtle">
        <div className="mb-2">
          <div className="fw-semibold small text-white">{me.fullName}</div>
          <div className="text-secondary" style={{ fontSize: '0.75rem' }}>{me.roles.join(', ')}</div>
        </div>
        <button className="nav-link" onClick={onLogout}>
          <i className="bi bi-box-arrow-right" /> Sign Out
        </button>
      </div>
    </aside>
  );
}
