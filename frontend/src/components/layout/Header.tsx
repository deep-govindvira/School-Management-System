import { Badge } from '../common/Badge';
import type { AppTab } from '../../types/common';

interface HeaderProps {
  activeTab: AppTab;
  activeYearName?: string;
  enabledFeatures: string[];
}

export function Header({ activeTab, activeYearName, enabledFeatures }: HeaderProps) {
  return (
    <div className="d-flex justify-content-between align-items-center mb-4">
      <div>
        <h2 className="h4 mb-0 fw-bold text-capitalize">
          {activeTab.replace('_', ' ')}
        </h2>
        <small className="text-secondary">
          Active Year: {activeYearName ?? 'N/A'}
        </small>
      </div>
      <div className="d-flex flex-wrap gap-2">
        {enabledFeatures.map((f) => (
          <Badge key={f} tone="blue">{f}</Badge>
        ))}
      </div>
    </div>
  );
}
