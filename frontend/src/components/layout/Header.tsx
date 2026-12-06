import { Badge } from '../common/Badge';
import type { AppTab } from '../../types/common';
import { ROLE_ICONS } from '../../utils/constants';

interface HeaderProps {
  activeTab: AppTab;
  tenantName: string;
  roles: string[];
}

const TAB_META: Record<AppTab, { title: string; icon: string }> = {
  dashboard: { title: 'Home & Roles', icon: 'bi-house-door-fill' },
  platform: { title: 'Schools & Admins', icon: 'bi-building-gear' },
  school_users: { title: 'School Users & Roles', icon: 'bi-people-fill' },
  classes: { title: 'Classes & Class Teachers', icon: 'bi-easel2-fill' },
  enrollments: { title: 'Students & Parent Links', icon: 'bi-mortarboard-fill' },
  timetable: { title: 'Class Timetable', icon: 'bi-calendar-week-fill' },
  attendance: { title: 'Attendance Tracking', icon: 'bi-calendar2-check-fill' },
  exams: { title: 'Exams, Marks & Report Cards', icon: 'bi-award-fill' },
  assignments: { title: 'Homework & Assignments', icon: 'bi-journal-text' },
  fees: { title: 'Fee Ledger (INR)', icon: 'bi-currency-rupee' },
  library: { title: 'Library Catalog & Loans', icon: 'bi-book-fill' },
  notices: { title: 'School Notice Board', icon: 'bi-megaphone-fill' },
  audit: { title: 'Activity & Audit Log', icon: 'bi-clock-history' },
};

export function Header({ activeTab, tenantName, roles }: HeaderProps) {
  const meta = TAB_META[activeTab];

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
        <div className="d-flex flex-wrap gap-2">
          {roles.map((r) => (
            <Badge key={r} tone="blue">
              <i className={`bi ${ROLE_ICONS[r] ?? 'bi-person-badge'} me-1`} />
              {r.replace('_', ' ')}
            </Badge>
          ))}
        </div>
      </div>
    </header>
  );
}
