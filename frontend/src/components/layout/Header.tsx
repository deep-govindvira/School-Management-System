import { Badge } from '../common/Badge';
import type { AppTab } from '../../types/common';

interface HeaderProps {
  activeTab: AppTab;
  activeYearName?: string;
  roles: string[];
}

const TAB_TITLES: Record<AppTab, string> = {
  dashboard: 'Home',
  platform: 'Schools & Plans',
  school_setup: 'School Settings',
  principal: 'Approvals & Reports',
  directory: 'Students',
  timetable: 'Timetable & Homework',
  attendance: 'Attendance',
  gradebook: 'Marks & Report Cards',
  billing: 'Fees & Accounts',
  library: 'Library',
  comms: 'Notices',
};

export function Header({ activeTab, activeYearName, roles }: HeaderProps) {
  return (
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
            <h2 className="h5 mb-0 fw-bold">{TAB_TITLES[activeTab]}</h2>
            <small className="text-body-secondary">
              Academic Year {activeYearName ?? '2026-2027'}
            </small>
          </div>
        </div>
        <div className="d-flex flex-wrap gap-2">
          {roles.map((r) => (
            <Badge key={r} tone="blue">{r.replace('_', ' ')}</Badge>
          ))}
        </div>
      </div>
    </header>
  );
}
