import { Badge } from '../common/Badge';
import type { AppTab } from '../../types/common';

interface HeaderProps {
  activeTab: AppTab;
  activeYearName?: string;
  enabledFeatures: string[];
}

export function Header({ activeTab, activeYearName, enabledFeatures }: HeaderProps) {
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
            <h2 className="h5 mb-0 fw-bold text-capitalize">
              {activeTab.replace('_', ' ')}
            </h2>
            <small className="text-body-secondary">
              Active Year: {activeYearName ?? 'N/A'}
            </small>
          </div>
        </div>
        <div className="d-flex flex-wrap gap-1 gap-sm-2">
          {enabledFeatures.map((f) => (
            <Badge key={f} tone="blue">{f}</Badge>
          ))}
        </div>
      </div>
    </header>
  );
}
